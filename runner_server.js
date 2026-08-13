import http from 'http';
import fs from 'fs';
import path from 'path';
import { exec } from 'child_process';
import { chromium } from 'playwright';
import { runApiPytest } from './api_executor.mjs';

// Extract the body of `test("...", async ({ page }) => { ... })` from generated
// Playwright TypeScript test source, returning the statements inside the braces.
function extractPlaywrightTestBody(playwrightCode) {
  const source = playwrightCode || '';
  const marker = 'async ({ page }) =>';
  const markerIdx = source.indexOf(marker);
  if (markerIdx < 0) return null;
  const openIdx = source.indexOf('{', markerIdx + marker.length);
  if (openIdx < 0) return null;
  let depth = 0;
  let end = openIdx;
  for (; end < source.length; end++) {
    if (source[end] === '{') depth++;
    else if (source[end] === '}') { depth--; if (depth === 0) break; }
  }
  return source.slice(openIdx + 1, end);
}

// Minimal standalone Playwright-Test-alike `expect` covering the matchers used
// by this project's generated test cases (toMatch / toContain / toBe).
function makeExpect(page) {
  const matcher = (target) => {
    const s = () => String(target ?? '');
    const isLocator = target && typeof target === 'object' && typeof target.count === 'function';
    return {
      toBe(expected) { if (target !== expected) throw new Error(`expect(...).toBe(${JSON.stringify(expected)}) 失败: 实际为 ${JSON.stringify(target)}`); },
      toEqual(expected) { if (JSON.stringify(target) !== JSON.stringify(expected)) throw new Error(`expect(...).toEqual 失败`); },
      toContain(sub) { if (!s().includes(String(sub))) throw new Error(`expect(...).toContain("${sub}") 失败: 实际为 "${s()}"`); },
      toMatch(re) { if (!re.test(s())) throw new Error(`expect(...).toMatch(${re}) 失败: 实际为 "${s()}"`); },
      toBeTruthy() { if (!target) throw new Error('expect(...).toBeTruthy() 失败'); },
      async toContainText(sub, opts = {}) {
        if (!isLocator) throw new Error('.toContainText 需要传入 Locator');
        const loc = target.first();
        await loc.waitFor({ state: 'visible', timeout: opts.timeout || 5000 }).catch(() => {});
        const txt = await loc.textContent().catch(() => '');
        if (!(txt || '').includes(String(sub))) throw new Error(`expect(...).toContainText("${sub}") 失败: 实际包含 "${txt || ''}"`);
      },
      async toHaveText(txt, opts = {}) {
        if (!isLocator) throw new Error('.toHaveText 需要传入 Locator');
        const loc = target.first();
        await loc.waitFor({ state: 'visible', timeout: opts.timeout || 5000 }).catch(() => {});
        const cur = await loc.textContent().catch(() => '');
        if (String(cur) !== String(txt)) throw new Error(`expect(...).toHaveText("${txt}") 失败: 实际为 "${cur}"`);
      },
      toBeGreaterThan(expected) { if (!(target > expected)) throw new Error(`expect(...).toBeGreaterThan(${expected}) 失败: 实际为 ${target}`); },
      toBeGreaterThanOrEqual(expected) { if (!(target >= expected)) throw new Error(`expect(...).toBeGreaterThanOrEqual(${expected}) 失败: 实际为 ${target}`); },
      toBeLessThan(expected) { if (!(target < expected)) throw new Error(`expect(...).toBeLessThan(${expected}) 失败: 实际为 ${target}`); },
      toBeLessThanOrEqual(expected) { if (!(target <= expected)) throw new Error(`expect(...).toBeLessThanOrEqual(${expected}) 失败: 实际为 ${target}`); },
      async toBeVisible(opts = {}) {
        if (!isLocator) throw new Error('.toBeVisible 需要传入 Locator');
        await target.first().waitFor({ state: 'visible', timeout: opts.timeout || 5000 });
      },
      async toBeHidden(opts = {}) {
        if (!isLocator) throw new Error('.toBeHidden 需要传入 Locator');
        await target.first().waitFor({ state: 'hidden', timeout: opts.timeout || 5000 });
      },
      async toHaveURL(urlOrRe) {
        await page.waitForTimeout(300);
        const actual = page.url() ;
        if (urlOrRe instanceof RegExp) { if (!urlOrRe.test(actual)) throw new Error(`expect(page).toHaveURL(${urlOrRe}) 失败: 实际为 ${actual}`); }
        else if (String(actual) !== String(urlOrRe)) throw new Error(`expect(page).toHaveURL("${urlOrRe}") 失败: 实际为 ${actual}`);
      }
    };
  };
  return matcher;
}

const PORT = 8891;
const AUTH_TOKEN = process.env.RUNNER_TOKEN || 'test-platform-2026';

// GitLab session cache (holds the authenticated session cookie for issue submission)
let gitlabSession = { cookie: '', csrf: '', baseUrl: '', user: null, expiresAt: 0 };

// --- GitLab 会话辅助（手动 cookie-jar + 重定向跟随 + CSRF） ---
// Node 的 fetch(undici) 不会像浏览器/curl 那样自动管理 Cookie，
// 也不会在重定向间保持 Set-Cookie；且 GitLab 18 对 session 写操作强制要求
// X-CSRF-Token。因此这里手动维护 cookie-jar、跟随重定向、并提取 CSRF token。

function gitlabStoreCookie(setCookieStr) {
  const m = setCookieStr.match(/^\s*([^=]+)=([^;]*)/);
  if (m && /^\s*_gitlab_session=/.test(setCookieStr)) {
    gitlabSession.cookie = `${m[1]}=${m[2]}`;
  }
}

function gitlabCookieHeader() {
  return gitlabSession.cookie || '';
}

// 执行带 cookie-jar 与重定向跟随的请求（接收并累计 _gitlab_session cookie）
async function gitlabFetch(url, { method = 'GET', headers = {}, body, json } = {}) {
  let cur = url;
  let res = null;
  const maxHops = 6;
  for (let i = 0; i < maxHops; i++) {
    const h = { ...headers };
    const ck = gitlabCookieHeader();
    if (ck) h['Cookie'] = h['Cookie'] ? `${h['Cookie']}; ${ck}` : ck;
    if (json !== undefined) {
      h['Content-Type'] = 'application/json';
      body = JSON.stringify(json);
    }
    const init = { method, headers: new Headers(h), redirect: 'manual' };
    if (body) init.body = body;
    res = await fetch(cur, init);
    const raw = res.headers.getSetCookie ? res.headers.getSetCookie() : [];
    (raw.length ? raw : (res.headers.get('set-cookie') || '').split(/(?=[^;,]+=[^;,]+;)/))
      .forEach(gitlabStoreCookie);
    const loc = res.headers.get('location');
    if (loc && [301, 302, 303, 307, 308].includes(res.status)) {
      cur = new URL(loc, cur).toString();
      if (res.status === 303) { method = 'GET'; body = undefined; json = undefined; }
      continue;
    }
    return res;
  }
  return res;
}

// 从页面 HTML 提取 CSRF token（GitLab 18 写操作必需）
function extractCsrf(html) {
  const m = html.match(/name="csrf-token"\s+content="([^"]+)"/) || html.match(/content="([^"]+)"\s+name="csrf-token"/);
  return m ? m[1] : '';
}

let latestScreencastFrame = null;
let isBrowserActive = false;
let activeBrowser = null;

// LLM 配置（由前端通过 /api/llm/config 上报，供智能自愈使用）
const LLM_CONFIG_FILE = path.resolve(process.cwd(), '.llm_config.json');
function loadLlmConfig() {
  try { if (fs.existsSync(LLM_CONFIG_FILE)) return JSON.parse(fs.readFileSync(LLM_CONFIG_FILE, 'utf-8')); } catch {}
  return {};
}
function saveLlmConfig() {
  try { fs.writeFileSync(LLM_CONFIG_FILE, JSON.stringify(llmConfig, null, 2), 'utf-8'); } catch {}
}
let llmConfig = {
  endpoint: process.env.LLM_ENDPOINT || loadLlmConfig().endpoint || '',
  apiKey: process.env.LLM_API_KEY || loadLlmConfig().apiKey || '',
  model: process.env.LLM_MODEL || loadLlmConfig().model || ''
};

// 目标系统源码根目录（本机 ai-agent-os 即目标系统源码）
const TARGET_SRC_ROOT = path.resolve(process.cwd(), 'ai-agent-os');
const TARGET_BACKEND = path.join(TARGET_SRC_ROOT, 'backend', 'app');
const TARGET_FRONTEND = path.join(TARGET_SRC_ROOT, 'frontend', 'src');

// 根据用户意图关键词定位相关前后端源码，返回压缩摘要，用于喂给大模型
function loadRelevantSource(intentText) {
  const intent = intentText.toLowerCase();
  const kw = {
    user: ['user', '用户', '创建用户', '添加用户', '管理员', '新建用户', 'usermanagement'],
    auth: ['登录', 'login', 'auth', '认证', '登出'],
    model: ['模型', 'model', '扫描', '部署', 'create_model'],
    hardware: ['硬件', 'gpu', '监控', '显卡', 'cpu'],
    agent: ['agent', '智能体', '实例'],
    route: ['路由', 'route', '外部路由', 'router', '智能路由'],
    gpu_slice: ['切片', 'gpu-slices', 'slicing'],
    audit: ['审计', 'audit', '日志'],
    app: ['应用', 'app-type', '应用商店', 'apptypes'],
    desensitize: ['脱敏', 'desensitize'],
    system: ['系统', '安全', 'config', 'approvals', '审批'],
    external: ['外部路由', 'external-routes']
  };
  const hit = Object.entries(kw).filter(([k, words]) => words.some(w => intent.includes(w.toLowerCase()))).map(([k]) => k);
  const relevant = {};
  try {
    // 后端 API 文件（若命中关键词）
    const apiDir = TARGET_BACKEND.endsWith('app') ? path.join(TARGET_BACKEND, 'api') : path.join(TARGET_BACKEND, 'api');
    // 命中模块对应的后端文件（按文件名猜测）
    const candidates = [
      { key: 'user', file: 'users.py', schema: 'user.py', svc: 'user_service.py' },
      { key: 'auth', file: 'auth.py', schema: null, svc: null },
      { key: 'model', file: 'models.py', schema: null, svc: null },
      { key: 'hardware', file: 'hardware.py', schema: null, svc: null },
      { key: 'agent', file: 'agents.py', schema: null, svc: null },
      { key: 'route', file: 'external_routes.py', schema: null, svc: null },
      { key: 'gpu_slice', file: 'gpu_slices.py', schema: null, svc: null },
      { key: 'audit', file: 'audit.py', schema: null, svc: null },
      { key: 'app', file: 'app_types.py', schema: null, svc: null },
      { key: 'desensitize', file: 'desensitize.py', schema: null, svc: null },
      { key: 'system', file: 'system_config.py', schema: null, svc: null },
      { key: 'external', file: 'external_routes.py', schema: null, svc: null }
    ];
    for (const kwd of ['user', 'auth', 'model', 'hardware', 'agent', 'route', 'gpu_slice', 'audit', 'app', 'desensitize', 'system', 'external']) {
      if (hit.includes(kwd)) {
        const cand = candidates.find(c => c.key === kwd);
        if (!cand) continue;
        for (const f of [cand.file, cand.schema, cand.svc]) {
          if (!f) continue;
          const p = path.join(apiDir, f);
          if (fs.existsSync(p)) {
            const code = fs.readFileSync(p, 'utf-8').slice(0, 3500);
            relevant[`backend/${f}`] = code;
          }
        }
      }
    }
    // 前端用户管理组件
    if (hit.includes('user')) {
      const usersVue = path.join(TARGET_FRONTEND, 'views', 'System', 'Users.vue');
      if (fs.existsSync(usersVue)) {
        relevant['frontend/System/Users.vue'] = fs.readFileSync(usersVue, 'utf-8').slice(0, 5000);
      }
    }
    // 前端各模块管理组件（大模型生成用例必须看到真实前端按钮/表格结构）
    const frontendModuleMap = {
      model: ['Models/Index.vue', 'Models/DeployDialog.vue'],
      hardware: ['Hardware/Index.vue'],
      agent: ['Agents/Index.vue'],
      route: ['Routing/Index.vue'],
      app: ['Apps/Index.vue'],
      auth: ['ChooseMode.vue', 'Login.vue']
    };
    for (const kwd of ['model', 'hardware', 'agent', 'route', 'app', 'auth']) {
      if (hit.includes(kwd)) {
        for (const rel of (frontendModuleMap[kwd] || [])) {
          const p = path.join(TARGET_FRONTEND, 'views', rel);
          if (fs.existsSync(p)) {
            relevant[`frontend/views/${rel}`] = fs.readFileSync(p, 'utf-8').slice(0, 4500);
          }
        }
      }
    }
  } catch (e) {
    relevant['__error__'] = e.message;
  }
  return { hit, relevant };
}

// 统一调用 OpenAI 兼容大模型
async function callLLM(messages, maxTokens = 1200, temperature = 0.2) {
  if (!llmConfig.endpoint || !llmConfig.apiKey) return { error: 'LLM 未配置' };
  let endpoint = llmConfig.endpoint;
  if (!/\/chat\/completions$/.test(endpoint)) {
    endpoint = endpoint.replace(/\/+$/, '');
    endpoint = /\/v1$/.test(endpoint) ? endpoint + '/chat/completions' : endpoint + '/v1/chat/completions';
  }
  const r = await fetch(endpoint, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${llmConfig.apiKey}` },
    body: JSON.stringify({ model: llmConfig.model, messages, max_tokens: maxTokens, temperature })
  });
  const data = await r.json().catch(() => ({}));
  if (!data.choices || !data.choices[0]) return { error: (data.error?.message || 'LLM 无返回') };
  return { text: data.choices[0].message.content };
}

// 调用大模型分析当前页面 DOM，返回应该点击的 locator 文本列表
async function llmHealCurrentStep(page, intentText, domSample) {
  if (!llmConfig.endpoint || !llmConfig.apiKey) {
    return { used: false, reason: 'LLM 未配置' };
  }
  const sys = '你是前端自动化测试助手。用户点击某个元素失败，你会收到页面可交互DOM摘要和(可选)目标系统源码。请判断用户真正想操作的元素在页面上对应哪个按钮/元素文本(如"添加用户"),返回该元素完整文本。若都不靠谱返回 NONE。';
  const src = loadRelevantSource(intentText);
  const sourceBlock = Object.entries(src.relevant).map(([f, c]) => `### ${f}\n${c}`).join('\n\n');
  const user = `用户意图点击: "${intentText}"\n当前页面可点击按钮/元素:\n${domSample || '(无)'}\n\n【目标系统相关源码】\n${sourceBlock || '(无)'}\n\n请仅返回一个最合适的、页面中真实存在的元素完整文本(如按钮文案)，不要解释。若没有合适的返回 NONE。`;
  try {
    let endpoint = llmConfig.endpoint;
    // 兼容 baseUrl 各种写法（结尾 /v1 或 /chat/completions 等）
    if (!/\/chat\/completions$/.test(endpoint)) {
      endpoint = endpoint.replace(/\/+$/, '');
      endpoint = /\/v1$/.test(endpoint) ? endpoint + '/chat/completions' : endpoint + '/v1/chat/completions';
    }
    const r = await fetch(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${llmConfig.apiKey}` },
      body: JSON.stringify({
        model: llmConfig.model,
        messages: [
          { role: 'system', content: sys },
          { role: 'user', content: user }
        ],
        max_tokens: 50,
        temperature: 0
      })
    });
    const data = await r.json();
    const answer = (data?.choices?.[0]?.message?.content || '').trim();
    return { used: true, answer };
  } catch (e) {
    return { used: true, error: e.message, answer: '' };
  }
}

// Persistence: save test results to JSON files
const RESULTS_DIR = path.resolve(process.cwd(), 'outputs', 'results');
if (!fs.existsSync(RESULTS_DIR)) {
  fs.mkdirSync(RESULTS_DIR, { recursive: true });
}

function saveTestResult(data) {
  const filename = `test-run-${Date.now()}.json`;
  const filepath = path.join(RESULTS_DIR, filename);
  fs.writeFileSync(filepath, JSON.stringify(data, null, 2), 'utf-8');
  console.log(`[PERSIST] 测试结果已保存: ${filepath}`);
  return filename;
}

function getTestHistory(limit = 50) {
  try {
    if (!fs.existsSync(RESULTS_DIR)) return [];
    const files = fs.readdirSync(RESULTS_DIR)
      .filter(f => f.endsWith('.json'))
      .sort()
      .reverse()
      .slice(0, limit);
    return files.map(f => {
      try {
        return JSON.parse(fs.readFileSync(path.join(RESULTS_DIR, f), 'utf-8'));
      } catch { return null; }
    }).filter(Boolean);
  } catch { return []; }
}

// Auth
function checkAuth(req) {
  const authHeader = req.headers['authorization'];
  if (!authHeader) return false;
  return authHeader === `Bearer ${AUTH_TOKEN}`;
}

function requireAuth(req, res) {
  if (!checkAuth(req)) {
    res.writeHead(401, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ error: 'Unauthorized: missing valid Authorization Bearer Token' }));
    return false;
  }
  return true;
}

const server = http.createServer((req, res) => {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');

  if (req.method === 'OPTIONS') {
    res.writeHead(200);
    res.end();
    return;
  }

  if (req.url === '/api/health' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      status: 'ok',
      runner: 'Playwright Real GUI Driver',
      screencast: true,
      resultsCount: getTestHistory().length
    }));
    return;
  }

  if (req.url === '/api/test-history' && req.method === 'GET') {
    if (!requireAuth(req, res)) return;
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true, history: getTestHistory() }));
    return;
  }

  if (req.url === '/api/run-api-real' && req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', async () => {
      let payload = {};
      try {
        payload = JSON.parse(body || '{}');
      } catch (e) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: 'Invalid JSON body' }));
        return;
      }

      const pytestCode = payload.pytestCode || '';
      if (!pytestCode) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: '缺少 pytestCode（该用例无接口断言代码）' }));
        return;
      }

      // Resolve target origin from baseUrl (defaults to the known main control system)
      const rawBase = payload.targetBaseUrl || 'http://192.168.1.24/login';
      let origin = rawBase;
      try {
        const u = new URL(rawBase.startsWith('http') ? rawBase : `http://${rawBase}`);
        origin = u.origin;
      } catch { origin = 'http://192.168.1.24'; }

      const startTime = Date.now();
      console.log(`\n[API RUNNER] ${payload.testName || '接口用例'} -> ${pytestCode.length} 字节断言代码, 目标 ${origin}`);

      let result;
      try {
        result = await runApiPytest(pytestCode, origin, {
          username: payload.username,
          password: payload.password
        });
      } catch (e) {
        result = { success: false, status: 'FAILED', steps: [], logs: [`执行错误: ${e.message}`] };
      }

      let passed = 0;
      let failed = 0;
      (result.steps || []).forEach(s => { if (s.status === 'PASS') passed++; else failed++; });

      const final = {
        success: result.success,
        status: result.success ? 'PASSED' : 'FAILED',
        testId: payload.testId,
        testName: payload.testName,
        steps: result.steps || [],
        logs: result.logs || [],
        reason: result.reason || null,
        passed,
        failed,
        total: Math.max(passed + failed, 1),
        duration: `${((Date.now() - startTime) / 1000).toFixed(2)}s`,
        timestamp: new Date().toISOString()
      };

      saveTestResult(final);
      res.writeHead(final.success ? 200 : 500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(final));
    });
    return;
  }

  // GitLab 登录代理：在服务端登录 GitLab，缓存会话 Cookie，避免浏览器 CORS 限制
  if (req.url === '/api/gitlab/login' && req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', async () => {
      try {
        const { baseUrl, username, password, force } = JSON.parse(body || '{}');
        const base = (baseUrl || 'http://10.10.250.218').replace(/\/+$/, '');
        const now = Date.now();
        if (!force && gitlabSession.baseUrl === base && gitlabSession.cookie && gitlabSession.expiresAt > now) {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: true, cached: true, user: gitlabSession.user }));
          return;
        }

        // Step 1: GET sign_in -> extract authenticity_token + session cookie
        gitlabSession.cookie = '';
        gitlabSession.csrf = '';
        const r1 = await gitlabFetch(`${base}/users/sign_in`);
        const html = await r1.text();
        const authMatch = html.match(/name="authenticity_token"[^>]*value="([^"]+)"/);
        if (!authMatch) throw new Error('无法获取 GitLab CSRF Token');

        // Step 2: POST login（gitlabFetch 自动跟随重定向并累计最终 _gitlab_session）
        await gitlabFetch(`${base}/users/sign_in`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
          body: `authenticity_token=${encodeURIComponent(authMatch[1])}&user[login]=${encodeURIComponent(username)}&user[password]=${encodeURIComponent(password)}`
        });

        // Step 3: 取 CSRF token（GitLab 18 写操作必需）+ 验证登录
        const page = await gitlabFetch(base + '/');
        const csrf = extractCsrf(await page.text());
        const r3 = await gitlabFetch(`${base}/api/v4/user`);
        if (r3.status !== 200) throw new Error('GitLab 登录失败，请检查用户名密码');
        const user = await r3.json();

        gitlabSession.csrf = csrf;
        gitlabSession.baseUrl = base;
        gitlabSession.user = user;
        gitlabSession.expiresAt = now + 30 * 60 * 1000;
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, user }));
      } catch (e) {
        console.error('[GITLAB LOGIN]', e.message);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: e.message }));
      }
    });
    return;
  }

  // GitLab 创建 Issue 代理
  if (req.url === '/api/gitlab/issues' && req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', async () => {
      try {
        const { baseUrl, projectId, project, title, description, labels } = JSON.parse(body || '{}');
        const base = (baseUrl || gitlabSession.baseUrl || 'http://10.10.250.218').replace(/\/+$/, '');
        if (!gitlabSession.cookie || gitlabSession.baseUrl !== base) {
          throw new Error('尚未登录 GitLab，请先登录');
        }
        // Resolve project: either numeric id or path
        let projRef = projectId;
        if (!projRef && project) projRef = encodeURIComponent(project);
        const headers = { 'Content-Type': 'application/json', 'Cookie': gitlabSession.cookie };
        // GitLab 18 对 session 写操作强制要求 X-CSRF-Token
        if (gitlabSession.csrf) headers['X-CSRF-Token'] = gitlabSession.csrf;
        const r = await fetch(`${base}/api/v4/projects/${projRef}/issues`, {
          method: 'POST',
          headers,
          body: JSON.stringify({ title, description, labels })
        });
        const data = await r.json();
        if (r.status === 201 || r.status === 200) {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: true, iid: data.iid, web_url: data.web_url }));
        } else {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: (data.message || '创建 Issue 失败'), status: r.status }));
        }
      } catch (e) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: e.message }));
      }
    });
    return;
  }

  // ── 步骤执行引擎：逐步执行 + 每步观察 DOM + LLM 确认/优化 ──
  if (req.url === '/api/run-agent-steps' && req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', async () => {
      let payload = {};
      try { payload = JSON.parse(body || '{}'); } catch (e) { res.writeHead(400, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ success: false, error: 'Invalid JSON' })); return; }

      const { steps: inputSteps, testName, targetUrl, prompt: userPrompt } = payload;
      if (!inputSteps || !inputSteps.length) { res.writeHead(400, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ success: false, error: '缺少 steps' })); return; }

      const startTime = Date.now();
      const logs = [];
      const log = (msg, type = 'info') => { const t = new Date().toISOString().split('T')[1].slice(0, 12); logs.push({ time: t, text: msg, type }); console.log(`[${t}] ${msg}`); };
      const isHeadless = !process.env.DISPLAY;

      let browser, page, cdp;
      let steps = [...inputSteps];
      let stepIndex = 0;
      const MAX_OBSERVE = 30;
      let observeCount = 0;
      let passed = 0, failed = 0;

      try {
        isBrowserActive = true;
        latestScreencastFrame = null;
        browser = await chromium.launch({ headless: isHeadless, slowMo: 300, args: ['--start-maximized', '--no-sandbox'] });
        activeBrowser = browser;
        const context = await browser.newContext({ viewport: null });
        page = await context.newPage();
        page.on('console', m => { if (m.type() === 'error') log(`[console.error] ${m.text().slice(0, 100)}`, 'error'); });

        // CDP 图传
        try {
          if (!isHeadless) {
            cdp = await context.newCDPSession(page);
            await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 80, everyNthFrame: 1 });
            cdp.on('Page.screencastFrame', async (event) => { latestScreencastFrame = event.data; try { await cdp.send('Page.screencastFrameAck', { sessionId: event.sessionId }); } catch (e) {} });
            log('[CDP] 实时图传通道建立', 'exec');
          }
        } catch (e) {}

        log(`[STEP-ENGINE] 开始逐步执行 ${steps.length} 步`, 'exec');

        while (stepIndex < steps.length && observeCount < MAX_OBSERVE) {
          const step = steps[stepIndex];
          observeCount++;
          const stepDesc = `${step.action}${step.selector ? ' ' + step.selector : ''}${step.url ? ' ' + step.url : ''}${step.value ? ' = ' + step.value : ''}`;
          log(`[STEP ${stepIndex + 1}/${steps.length}] ${stepDesc}`, 'exec');

          // ── 执行当前步骤 ──
          try {
            await executeStep(page, step, targetUrl);
            log(`[STEP ${stepIndex + 1}] ✓ 执行成功`, 'success');
            passed++;
          } catch (err) {
            log(`[STEP ${stepIndex + 1}] ✗ 执行失败: ${err.message.split('\n')[0]}`, 'error');
            failed++;
            // 步骤失败 → 抓 DOM 让大模型修正当前步+后续步
            if (llmConfig.endpoint && llmConfig.apiKey) {
              log(`[OBSERVE] 大模型分析当前页面并优化步骤...`, 'exec');
              const domSample = await captureDom(page);
              const newSteps = await llmObserveAndOptimize(userPrompt, steps, stepIndex, err.message, domSample, targetUrl, page.url());
              if (newSteps && newSteps.length > 0) {
                const clean = newSteps.filter(s => s && s.action);
                if (clean.length) {
                  steps = [...steps.slice(0, stepIndex), ...clean];
                  log(`[OBSERVE] 大模型优化了 ${clean.length} 步，从第 ${stepIndex + 1} 步重试`, 'info');
                  continue;
                }
              }
            }
            stepIndex++;
            continue;
          }

          // ── 步骤成功后：观察当前页面，让大模型确认是否符合预期 ──
          if (llmConfig.endpoint && llmConfig.apiKey && stepIndex < steps.length - 1) {
            const domSample = await captureDom(page);
            const observation = await llmObserveConfirm(userPrompt, steps, stepIndex, domSample, targetUrl, page.url());
            if (observation && observation.needsAdjustment) {
              log(`[OBSERVE] 大模型发现页面偏离预期，调整后续步骤`, 'info');
              if (observation.adjustedSteps && observation.adjustedSteps.length > 0) {
                const clean = observation.adjustedSteps.filter(s => s && s.action);
                if (clean.length) {
                  steps = [...steps.slice(0, stepIndex + 1), ...clean];
                  log(`[OBSERVE] 已替换 ${clean.length} 步后续计划`, 'info');
                }
              }
            }
          }

          stepIndex++;
        }

        await page.waitForTimeout(500);
        await browser.close();
        activeBrowser = null;
        isBrowserActive = false;

        const success = failed === 0;
        logs.push({ time: '', text: success ? `[PASSED] 全部 ${steps.length} 步执行通过` : `[FAILED] ${failed} 步失败`, type: success ? 'success' : 'error' });

        const result = {
          success, status: success ? 'PASSED' : 'FAILED', testName,
          logs, steps: steps.map((s, i) => ({ name: `${s.action} ${s.selector || s.url || ''}`, status: i < stepIndex ? 'PASS' : 'SKIP', detail: '' })),
          passed, failed, total: steps.length,
          duration: `${((Date.now() - startTime) / 1000).toFixed(2)}s`,
          timestamp: new Date().toISOString()
        };
        saveTestResult(result);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(result));
      } catch (e) {
        if (browser) await browser.close().catch(() => {});
        activeBrowser = null; isBrowserActive = false;
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: e.message, logs }));
      }
    });
    return;
  }

  // ── 步骤执行引擎的辅助函数 ──

  async function executeStep(page, step, targetUrl) {
    const timeout = 8000;
    switch (step.action) {
      case 'goto':
        await page.goto(step.url || targetUrl, { waitUntil: 'networkidle', timeout: 15000 });
        await page.waitForTimeout(800);
        break;
      case 'fill': {
        const sel = step.selector;
        const loc = step.nth !== undefined ? page.locator(sel).nth(step.nth) : page.locator(sel).first();
        await loc.waitFor({ state: 'visible', timeout }).catch(() => {});
        await loc.fill(step.value || '', { timeout });
        break;
      }
      case 'click': {
        const sel = step.selector;
        const loc = step.nth !== undefined ? page.locator(sel).nth(step.nth) : page.locator(sel).first();
        await loc.waitFor({ state: 'visible', timeout }).catch(() => {});
        await loc.click({ timeout });
        await page.waitForTimeout(600);
        break;
      }
      case 'waitFor':
        await page.locator(step.selector).first().waitFor({ state: step.state || 'visible', timeout: step.timeout || 5000 });
        break;
      case 'assert':
        if (step.type === 'visible') {
          await page.locator(step.selector).first().waitFor({ state: 'visible', timeout: step.timeout || 5000 });
        } else if (step.type === 'text') {
          const el = page.locator(step.selector).first();
          await el.waitFor({ state: 'visible', timeout: step.timeout || 5000 });
          const txt = await el.textContent().catch(() => '');
          if (!txt.includes(step.value || '')) throw new Error(`断言失败: 期望包含"${step.value}", 实际为"${txt}"`);
        }
        break;
      case 'select': {
        const loc2 = page.locator(step.selector).first();
        await loc2.waitFor({ state: 'visible', timeout }).catch(() => {});
        await loc2.selectOption(step.value, { timeout });
        break;
      }
      default:
        throw new Error(`未知 action: ${step.action}`);
    }
  }

  async function captureDom(page) {
    try {
      return await page.evaluate(() => {
        const els = Array.from(document.querySelectorAll('a, button, input, textarea, select, [class*=btn], .mode-card, .el-menu-item, [role=button], [class*=el-dialog], [class*=el-form]'));
        return els.slice(0, 80).map(e => {
          const tag = e.tagName.toLowerCase();
          const ph = e.getAttribute && (e.getAttribute('placeholder') || '') || '';
          const typ = e.getAttribute && e.getAttribute('type') || '';
          const txt = (e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 30);
          if (tag === 'input') return `input type=${typ} placeholder="${ph}"`;
          if (tag === 'button' || tag === 'a') return `${tag}|${txt}`;
          return `${tag}|${txt || ph}`;
        });
      }).catch(() => []);
    } catch (e) { return []; }
  }

  async function llmObserveAndOptimize(userPrompt, steps, failIndex, errorMsg, domSample, targetUrl, currentUrl) {
    try {
      const src = loadRelevantSource(userPrompt || '');
      const sourceBlock = Object.entries(src.relevant).map(([f, c]) => `### ${f}\n${c}`).join('\n\n');
      const remaining = steps.slice(failIndex);
      const sys = `你是 Playwright 自动化修复专家。用例的某一步执行失败，你需要根据当前页面真实 DOM、失败原因、用户原始意图，输出修正后的步骤（从失败步骤开始，替换剩余全部步骤）。
规则：
1) 所有 goto 必须用绝对完整 URL（登录页 "${targetUrl}"）。
2) 用 DOM 里真实存在的 placeholder 和按钮文本。
3) 输出纯 JSON 数组，不要代码或解释。
4) 每步格式: {"action":"goto|fill|click|waitFor|assert|select", ...}`;
      const user = `【用户意图】${userPrompt}\n【当前页面URL】${currentUrl}\n【失败步骤】${JSON.stringify(remaining[0])}\n【失败原因】${errorMsg}\n【当前页面DOM】\n${(Array.isArray(domSample) ? domSample.join('\n') : domSample) || '(无)'}\n【目标系统源码】\n${sourceBlock || '(无)'}\n\n请输出修正后的步骤 JSON 数组（从失败步骤开始替换全部剩余步骤）：`;
      const r = await callLLM([{ role: 'system', content: sys }, { role: 'user', content: user }], 1200, 0.2);
      const jsonMatch = (r.text || '').match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        try { return JSON.parse(jsonMatch[0]); } catch (e) { console.error('[OBSERVE-FIX] JSON解析失败:', e.message); return null; }
      }
      return null;
    } catch (e) { console.error('[OBSERVE-FIX] 异常:', e.message); return null; }
  }

  async function llmObserveConfirm(userPrompt, steps, doneIndex, domSample, targetUrl, currentUrl) {
    try {
      const nextSteps = steps.slice(doneIndex + 1, doneIndex + 4).map(s => `${s.action} ${s.selector || s.url || ''}`).join('; ');
      const sys = `你是 Playwright 自动化观察专家。你收到用户意图、已完成的步骤、当前页面 DOM 和接下来的计划步骤。
请判断：当前页面是否符合预期？下一步计划是否需要调整（如选择器变了、出现弹窗、需额外步骤）？
若需调整，输出 adjustedSteps（替换剩余步骤的 JSON 数组）。若无需调整，输出 {"needsAdjustment":false}。
规则：
1) 所有 goto 用绝对完整 URL。
2) 用 DOM 里真实存在的 placeholder/按钮文本。
3) 输出严格 JSON。`;
      const user = `【用户意图】${userPrompt}\n【已完成步骤】${doneIndex + 1} 步\n【当前页面URL】${currentUrl}\n【当前页面DOM】\n${(Array.isArray(domSample) ? domSample.join('\n') : domSample) || '(无)'}\n【接下来的计划】${nextSteps}\n\n请判断是否需调整：`;
      const r = await callLLM([{ role: 'system', content: sys }, { role: 'user', content: user }], 600, 0.1);
      const jsonMatch = (r.text || '').match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        try { return JSON.parse(jsonMatch[0]); } catch (e) { return { needsAdjustment: false }; }
      }
      return { needsAdjustment: false };
    } catch (e) { return { needsAdjustment: false }; }
  }

  // 智能用例生成：源码分析 + 后端接口 + 用户意图 -> LLM 生成 Playwright/Pytest 用例
  if (req.url === '/api/agent/plan' && req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', async () => {
      try {
        const { prompt, baseUrl, targetUrl } = JSON.parse(body || '{}');
        if (!prompt) { res.writeHead(400, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ success: false, error: '缺少 prompt' })); return; }
        if (!llmConfig.endpoint || !llmConfig.apiKey) { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ success: false, error: 'LLM 未配置，请先在 Header 配置模型接口' })); return; }

        // 1. 加载相关源码
        const { hit, relevant } = loadRelevantSource(prompt);
        const sourceBlock = Object.entries(relevant)
          .map(([f, code]) => `===== 文件: ${f} =====\n${code}`).join('\n\n');

        // 2. 构造大模型提示词（让它看源码+意图+完整目标地址，同时产出 steps JSON + Playwright 代码）
        const sys = `你是 AI-Agent-OS 平台的资深 QA 自动化专家。你会收到目标系统的【真实后端/前端源码】和【用户意图】以及【完整目标平台地址】。
你的任务：理解用户意图，结合源码确认真实的按钮文案、表单字段、接口路径，生成两部分输出。

【输出格式】必须严格按以下两段输出，每段用对应标记包围：

\`\`\`steps
[JSON 步骤数组，每步格式如下]
- goto: { "action":"goto", "url":"完整绝对URL" }
- fill: { "action":"fill", "selector":"CSS选择器", "value":"填入值" }
- click: { "action":"click", "selector":"CSS选择器", "nth":0(可选,第几个匹配) }
- waitFor: { "action":"waitFor", "selector":"CSS选择器", "state":"visible" }
- assert:  { "action":"assert", "type":"visible"|"text", "selector":"CSS选择器", "value":"期望文本"(type=text时) }
- select: { "action":"select", "selector":"CSS选择器", "value":"选项值" }
\`\`\`

\`\`\`typescript
// 完整可执行的 Playwright TS 用例代码（含 import { test, expect }）
\`\`\`

规则：
- steps 和 Playwright 代码内容必须一致（steps 是结构化版，Playwright 是代码版）。
- 必须使用【完整目标平台地址】写绝对URL，禁止相对路径。
- 严格使用源码里出现的真实元素/按钮/字段文本与选择器。
- 登录固定: fill admin/aoni301189, 按钮用页面真实文本(如"登 录")。
- 登录页输入框选择器必须用 input[placeholder="用户名"] 和 input[placeholder="密码"]，不要用 input[type=text]。
- 登录后先到 choose-mode 页面，必须点击 .mode-card 第2个(nth:1)选专家模式，第1个(nth:0)是新手模式没有侧边栏菜单。
- 侧边栏菜单点击用 text=菜单名（如 text=用户管理、text=模型管理）。
 - 模式选择: 若出现 choose-mode, 必须点 .mode-card 第2个(nth:1)选专家模式，第1个(nth:0)是新手模式没有侧边栏菜单。
- 添加用户表单 placeholder 是"请输入用户名"、"请输入姓名"、"请输入邮箱"、"请输入密码"（不是"用户名"）。

【平台完整模块与功能地图】
登录页: input[placeholder="用户名"] + input[placeholder="密码"] + button:has-text("登 录")
模式选择页(/choose-mode): .mode-card nth:0=新手模式(跳转/simple/index，无侧边栏), nth:1=专家模式(跳转/dashboard，有完整侧边栏)
专家模式侧边栏菜单(全部用 text=菜单名 点击):
  1. 仪表盘(/dashboard) — GPU温度、显存使用、CPU/内存指标
  2. 硬件监控(/hardware) — GPU利用率、显存、温度、sGPU管理、button:has-text("刷新数据")
  3. 模型管理(/models) — 模型列表、button:has-text("扫描")、部署/停止/详情/对话、模型市场下载
  4. 应用管理(/apps) — 已部署应用列表、button:has-text("更多")打开云端商店、云端应用部署弹窗
  5. Agent 镜像(/agents) — 两个Tab: 实例列表(启动/停止/配置/详情/删除) + 镜像列表(搜索/同步/上传/启动/编辑/删除)、button:has-text("创建 Agent 实例")打开创建弹窗(实例名称+选择镜像+端口映射+环境变量)
  6. 智能路由(/routing) — 三个Tab: 外部路由列表(添加/测试/编辑/删除/恢复) + Token统计 + 路由列表。添加外部路由弹窗: 提供商(DeepSeek/Kimi/智谱AI/通义千问/文心一言/自定义/vLLM/TRT)、路由名称、API Key、Base URL、模型标识、最大输入Token、模型等级(0基础/1标准/2高级/3旗舰)
  7. 审计日志(/system/audit-logs) — 两个Tab: 操作日志(筛选:动作/用户名/日期范围、搜索、导出) + 告警日志(导出、刷新)
  8. 安全设置(/system/settings) — 防火墙开关(.el-switch)、Nemoclaw沙箱配置(CPU限制1-32、内存限制128-32768、网络访问开关、文件系统访问开关、保存配置)、申请列表(通过/拒绝)
  9. 用户管理(/system/users) — 用户列表(搜索用户名/姓名)、button:has-text("添加用户")、编辑/重置密码/禁用/启用/删除。添加用户表单: username(3-64位必填)、display_name(最大128必填)、email(邮箱格式)、password(6-16位必填)、role(管理员/审计员/普通用户)、is_active(编辑时可见)

表单校验规则:
  用户名: required, min:3, max:64
  姓名: required, max:128
  邮箱: type:email
  密码(新建): required, min:6, max:16
  重置密码: required, min:6, max:16, 两次密码必须一致
  角色选择: el-radio(label="admin"=管理员, label="auditor"=审计员, label="user"=普通用户)

安全模式(S1自由/S2管控/S3堡垒): header右侧.el-tag显示当前模式，S3堡垒模式下模型市场下载按钮禁用`;

        const userMsg = `【目标平台完整地址】${targetUrl || '(未提供，需自行推断 http://192.168.1.24/login)'}\n【用户意图】\n${prompt}\n\n【目标系统真实源码】\n${sourceBlock || '(本次意图未命中已标记源码关键字，请结合通用 AI-Agent-OS 规范)'}\n\n请生成 steps JSON 和 Playwright 代码，使用绝对完整 URL 的 goto，并遵循源码中的真实元素。`;

        console.log(`[AGENT/PLAN] prompt="${(prompt||'').slice(0,60)}" sourceFiles=[${(Object.keys(relevant)||[]).join(',')}] llm=${llmConfig.endpoint||'NOT-CONFIGURED'} ${llmConfig.apiKey?'':'NO-KEY'}`);
        let r;
        const llmMessages = [
          { role: 'system', content: sys },
          { role: 'user', content: userMsg }
        ];
        try {
          r = await callLLM(llmMessages, 2500, 0.2);
          // LLM 偶发返回空 — 重试最多2次，确保不会因偶发空输出就放弃源码分析
          if (!r.error && !(r.text || '').trim()) {
            console.log('[AGENT/PLAN] LLM 返回空，重试第1次...');
            r = await callLLM(llmMessages, 2500, 0.3);
          }
          if (!r.error && !(r.text || '').trim()) {
            console.log('[AGENT/PLAN] LLM 再次返回空，重试第2次...');
            r = await callLLM(llmMessages, 2500, 0.4);
          }
        } catch (err) {
          console.error('[AGENT/PLAN] LLM 调用异常:', err.message);
          r = { error: err.message };
        }
        console.log(`[AGENT/PLAN] llm.error=${r.error || 'none'} rawLen=${(r.text||'').length} rawHead=${JSON.stringify((r.text||'').slice(0,60))}`);

        // 提取 steps JSON + Playwright 代码
        let code = '';
        let steps = [];
        const rawText = r.text || '';
        if (rawText) {
          // 1) 提取 steps JSON 块: ```steps ... ```
          const stepsMatch = rawText.match(/```steps\s*([\s\S]*?)```/);
          if (stepsMatch) {
            try {
              const parsed = JSON.parse(stepsMatch[1].trim());
              if (Array.isArray(parsed)) steps = parsed;
            } catch (e) {
              console.error('[AGENT/PLAN] steps JSON 解析失败:', e.message);
            }
          }
          // 2) 提取 Playwright 代码块: ```typescript ... ``` 或 ```ts ... ```
          const codeMatch = rawText.match(/```(?:ts|typescript|js|javascript)\s*([\s\S]*?)```/);
          if (codeMatch) {
            code = codeMatch[1].trim();
          } else {
            // fallback: 去掉 steps 块后，剩余内容作为代码（去语言标识前缀）
            code = rawText.replace(/```steps[\s\S]*?```/g, '').replace(/```(?:ts|typescript|js|javascript)?\s*/g, '').replace(/```/g, '').replace(/^(typescript|javascript|js)\s*\n?/i, '').trim();
          }
        }
        if (!code && steps.length === 0) {
          console.error('[AGENT/PLAN] LLM 返回为空或非代码，前端将回退模板');
        }
        console.log(`[AGENT/PLAN] steps=${steps.length}条 code=${code.length}字符`);

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: !!(code && !r.error), code, steps, error: r.error || (code ? null : 'LLM 返回为空'), hitKeywords: hit, sourceFiles: Object.keys(relevant) }));
      } catch (e) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: e.message }));
      }
    });
    return;
  }

  // 上报 LLM 配置（由 Header 的 LLM 配置面板写入，供智能自愈使用）
  if (req.url === '/api/llm/config' && (req.method === 'POST' || req.method === 'GET')) {
    if (req.method === 'GET') {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ configured: !!(llmConfig.endpoint && llmConfig.apiKey), model: llmConfig.model }));
      return;
    }
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', async () => {
      try {
        const { endpoint, apiKey, model } = JSON.parse(body || '{}');
        if (endpoint) llmConfig.endpoint = endpoint;
        if (apiKey) llmConfig.apiKey = apiKey;
        if (model) llmConfig.model = model;
        saveLlmConfig();
        console.log(`[LLM CONFIG] endpoint=${llmConfig.endpoint} model=${llmConfig.model} configured=${!!(llmConfig.endpoint && llmConfig.apiKey)}`);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, configured: !!(llmConfig.endpoint && llmConfig.apiKey), model: llmConfig.model }));
      } catch (e) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: e.message }));
      }
    });
    return;
  }

  if (req.url === '/api/llm-proxy' && req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', async () => {
      try {
        const { endpoint, apiKey, payload } = JSON.parse(body || '{}');
        if (!endpoint) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ error: { message: 'Missing endpoint' } }));
          return;
        }
        const proxyRes = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`
          },
          body: JSON.stringify(payload)
        });
        const data = await proxyRes.json().catch(() => ({}));
        res.writeHead(proxyRes.status, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(data));
      } catch (err) {
        console.error('[llm-proxy] request failed:', err.message);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ error: { message: err.message || 'LLM Proxy Error' } }));
      }
    });
    return;
  }

  if (req.url === '/api/screencast-frame' && req.method === 'GET') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({
      active: isBrowserActive,
      frame: latestScreencastFrame ? `data:image/jpeg;base64,${latestScreencastFrame}` : null
    }));
    return;
  }

  if (req.url === '/api/run-playwright-real' && req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', async () => {
      let payload = {};
      try {
        payload = JSON.parse(body || '{}');
      } catch (e) {
        console.error('[run-playwright] JSON parse error:', e.message);
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: 'Invalid JSON body' }));
        return;
      }

      const targetUrl = payload.targetUrl || 'http://192.168.1.24/login';
      const username = payload.username || 'admin';
      const password = payload.password || 'aoni301189';
      const userPrompt = payload.prompt || '';

      const startTime = Date.now();

      console.log(`\n==================================================`);
      console.log(`[PLAYWRIGHT ENGINE] TARGET: ${targetUrl}`);
      console.log(`[CREDENTIALS] ${username} / ${password}`);
      console.log(`[PROMPT] ${userPrompt}`);
      console.log(`==================================================\n`);

      const logs = [];
      let passedCount = 0;
      let failedCount = 0;

      const log = (msg, type = 'info') => {
        const time = new Date().toISOString().split('T')[1].slice(0, 12);
        console.log(`[${time}] ${msg}`);
        logs.push({ time, text: msg, type });
        if (msg.includes('✓') || msg.includes('断言通过') || msg.includes('通过')) passedCount++;
        else if (msg.includes('❌') || msg.includes('ASSERTION FAILED')) failedCount++;
      };

      // Determine headless mode based on DISPLAY availability
      const isHeadless = !process.env.DISPLAY;

      let browser;
      try {
        isBrowserActive = true;
        latestScreencastFrame = null;
        log(`1. 调起 Chromium (${isHeadless ? 'headless 无头模式' : 'headed 有头模式'}, slowMo: 800ms)...`);

        browser = await chromium.launch({
          headless: isHeadless,
          slowMo: 800,
          args: ['--start-maximized', '--no-sandbox']
        });
        activeBrowser = browser;

        const context = await browser.newContext({ viewport: null });
        const page = await context.newPage();

        try {
          const cdp = await context.newCDPSession(page);
          await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 80, everyNthFrame: 1 });
          cdp.on('Page.screencastFrame', async (event) => {
            latestScreencastFrame = event.data;
            try {
              await cdp.send('Page.screencastFrameAck', { sessionId: event.sessionId });
            } catch (e) {
              console.error('[CDP] ScreencastFrameAck failed:', e.message);
            }
          });
          log('[CDP] 实时图传通道建立');
        } catch (cdpErr) {
          console.warn('[CDP] 图传启动失败（不影响测试）:', cdpErr.message);
        }

        // Login
        log('导航并登录...');
        await page.goto(targetUrl, { waitUntil: 'networkidle' });
        await page.fill('input[placeholder="用户名"]', username);
        await page.fill('input[placeholder="密码"]', password);

        const loginResPromise = page.waitForResponse(
          (r) => r.url().includes('/api/auth/login') && r.status() === 200,
          { timeout: 5000 }
        ).catch(() => null);
        await page.click('button.login-btn');
        const loginRes = await loginResPromise;
        if (loginRes && loginRes.status() === 200) {
          log('✓ POST /api/auth/login 返回 HTTP 200');
        }
        await page.waitForTimeout(2000);

        const clickWithStrictAssertion = async (locators, actionName, stepIdx) => {
          log(`[Step ${stepIdx}] 检索 DOM: 【${actionName}】`);
          let clicked = false;

          for (const loc of locators) {
            try {
              const count = await loc.count();
              if (count > 0) {
                await loc.first().click({ timeout: 3500, force: true });
                clicked = true;
                log(`✓ [Step ${stepIdx}] 点击【${actionName}】成功`);
                break;
              }
            } catch (e) {
              console.error(`[Step ${stepIdx}] Locator failed [${actionName}]:`, e.message);
            }
          }

          if (!clicked) {
            log(`[LLM SELF-HEALING] 尝试自愈...`);

            // 1. 先尝试现有启发式（删关键词 + 弹窗关闭按钮）
            try {
              const fuzzyTarget = actionName.replace(/模式|管理|按钮|按键|点击|详情|模型/g, '').trim();
              const healedLoc = page.locator(`text="${actionName}"`)
                .or(page.locator(`text="${fuzzyTarget}"`))
                .or(page.locator('.el-dialog__headerbtn'))
                .or(page.locator('.el-dialog__close'));
              if (await healedLoc.count() > 0) {
                await healedLoc.first().click({ timeout: 3000, force: true });
                clicked = true;
                log(`[SELF-HEALED] 启发式重构 Selector: 【${fuzzyTarget || actionName}】`);
              }
            } catch (healErr) {
              console.error('[SELF-HEALING] failed:', healErr.message);
            }

            // 2. 启发式未命中 → 调用大模型分析页面 DOM，推断应点击的元素，再重新点击
            if (!clicked) {
              try {
                const domSample = await page.$$eval(
                  'button, a, input, [class*=btn], [class*=menu], [class*=tab], .mode-card, .el-menu-item',
                  els => els.slice(0, 60).map(e =>
                    `${e.tagName.toLowerCase()}|${(e.getAttribute('placeholder') || (e.textContent || '')).trim().slice(0, 40)}`
                  ).filter(t => t.length > 2 && !t.endsWith('|'))
                ).catch(() => []);
                const llmRes = await llmHealCurrentStep(page, actionName, domSample.join('\n'));
                if (llmRes.used && llmRes.answer && llmRes.answer !== 'NONE') {
                  const corrected = llmRes.answer.replace(/^['"]|['"]$/g, '').trim();
                  log(`[LLM-HEALED] 大模型建议点击: 【${corrected}】`);
                  const llmLoc = page.locator(`text="${corrected}"`)
                    .or(page.locator(`button:has-text("${corrected}")`))
                    .or(page.locator('button').filter({ hasText: corrected }))
                    .or(page.locator('a').filter({ hasText: corrected }));
                  if (await llmLoc.count() > 0) {
                    await llmLoc.first().click({ timeout: 3500, force: true });
                    clicked = true;
                    log(`[LLM-HEALED] 点击成功: 【${corrected}】`);
                  } else {
                    log(`[LLM-HEALED] 建议元素未在页面找到: 【${corrected}】`);
                  }
                } else if (llmRes.used && llmRes.error) {
                  log(`[LLM-HEALED] 大模型调用出错: ${llmRes.error}`);
                } else {
                  log(`[LLM-HEALED] 大模型未给出匹配元素(未配置或返回NONE)`);
                }
              } catch (healErr) {
                console.error('[LLM-HEALING] LLM 分析失败:', healErr.message);
              }
            }
          }

          if (!clicked) {
            const errMsg = `[FAILED] Step ${stepIdx} 未找到【${actionName}】`;
            log(errMsg);
            throw new Error(errMsg);
          }
        };

        // 登录后可能停留在 choose-mode（新手/专家模式选择）页面，
        // 必须先选择模式进入 dashboard，后续才有菜单可点击
        await page.waitForTimeout(500);
        if (page.url().includes('choose-mode')) {
          log('检测到模式选择页(choose-mode)，选择 专家模式...');
          await clickWithStrictAssertion([
            page.locator('.mode-card').filter({ hasText: '专家模式' }),
            page.locator('h2.mode-name:has-text("专家模式")'),
            page.locator('text="专家模式"')
          ], '专家模式', 1);
          await page.waitForURL('**/dashboard', { timeout: 15000 }).catch(() => {});
          await page.waitForTimeout(1500);
        }

        const clauses = userPrompt.split(/[,，、\s]+|然后|再点击|接着|再/);
        let currentStepNum = 2;

        for (const clause of clauses) {
          const text = clause.trim();
          if (!text || text === '登录') continue;
          const cleanText = text.replace(/^(点击|按|触发|选择|打开|切到|跳转|运行|查看)/, '').trim();
          if (!cleanText || cleanText === '{' || cleanText === '}') continue;

          if (text.includes('专家')) {
            await clickWithStrictAssertion([
              page.locator('.mode-card').filter({ hasText: '专家模式' }),
              page.locator('h2.mode-name:has-text("专家模式")'),
              page.locator('text="专家模式"')
            ], '专家模式', currentStepNum++);
            await page.waitForTimeout(1500);
          } else if (text.includes('新手') || text.includes('简单')) {
            await clickWithStrictAssertion([
              page.locator('.mode-card').filter({ hasText: '新手模式' }),
              page.locator('h2.mode-name:has-text("新手模式")'),
              page.locator('text="新手模式"')
            ], '新手模式', currentStepNum++);
            await page.waitForTimeout(1500);
          } else if (text.includes('模型管理') || (text.includes('模型') && !text.includes('详情') && !text.includes('Qwen') && !text.includes('0.8B') && !text.includes('8B'))) {
            await clickWithStrictAssertion([
              page.locator('.el-menu-item, .nav-item, a, button').filter({ hasText: '模型' }),
              page.locator('text="模型"')
            ], '模型管理', currentStepNum++);
            await page.waitForTimeout(1500);
          } else if (text.includes('扫描') || text.includes('scan')) {
            await clickWithStrictAssertion([
              page.locator('.el-button, button, .btn, a').filter({ hasText: '扫描' }),
              page.locator('text="扫描"')
            ], '扫描', currentStepNum++);
            await page.waitForTimeout(1500);
          } else if (text.includes('X') || text.includes('x') || text.includes('关闭') || text.includes('取消') || text.includes('退出弹窗')) {
            log(`[Step ${currentStepNum}] 关闭弹窗`);
            await clickWithStrictAssertion([
              page.locator('.el-dialog__headerbtn'),
              page.locator('.el-dialog__close'),
              page.locator('button[aria-label="Close"]'),
              page.locator('.el-icon-close'),
              page.locator('button').filter({ hasText: '关闭' }),
              page.locator('button').filter({ hasText: '取消' }),
              page.locator('text="×"'),
              page.locator('text="X"')
            ], '弹窗关闭', currentStepNum++);
            await page.waitForTimeout(1200);
            await page.locator('.el-overlay').waitFor({ state: 'hidden', timeout: 3000 }).catch(() => null);
          } else if (text.includes('Qwen') || text.includes('0.8B') || text.includes('8B') || text.includes('详情') || text.includes('模型详情')) {
            let targetModel = 'Qwen3.5-0.8B';
            if (text.includes('VL') || text.includes('Qwen3-VL')) {
              targetModel = 'Qwen3-VL-8B-Instruct';
            }
            log(`[Step ${currentStepNum}] 消歧: [${targetModel}]`);
            await clickWithStrictAssertion([
              page.locator('.el-table__row, tr, .el-card').filter({ hasText: targetModel }).locator('button, .el-button, a').filter({ hasText: '详情' }),
              page.locator(`tr:has-text("${targetModel}") button:has-text("详情")`)
            ], `${targetModel} 详情`, currentStepNum++);
            await page.waitForTimeout(1500);
          } else if (text.includes('硬件') || text.includes('监控')) {
            await clickWithStrictAssertion([
              page.locator('.el-menu-item, .nav-item, a, button').filter({ hasText: '硬件监控' }),
              page.locator('text="硬件监控"')
            ], '硬件监控', currentStepNum++);
            await page.waitForTimeout(1500);
          } else if (text.includes('Agent') || text.includes('智能体')) {
            await clickWithStrictAssertion([
              page.locator('.el-menu-item, .nav-item, a, button').filter({ hasText: 'Agent' }),
              page.locator('text="Agent"')
            ], 'Agent管理', currentStepNum++);
            await page.waitForTimeout(1500);
          } else if (cleanText.length >= 1 && cleanText.length <= 15) {
            await clickWithStrictAssertion([
              page.locator('.el-button, button, a, .mode-card').filter({ hasText: cleanText }),
              page.locator(`text="${cleanText}"`)
            ], cleanText, currentStepNum++);
            await page.waitForTimeout(1500);
          }
        }

        log('所有步骤完成！留屏 3 秒...');
        await page.waitForTimeout(3000);
        log('[PASSED] 测试全量通过！');
        await browser.close();
        activeBrowser = null;
        isBrowserActive = false;

        const result = {
          success: true,
          logs,
          passedSteps: passedCount,
          failedSteps: failedCount,
          totalSteps: passedCount + failedCount,
          duration: `${((Date.now() - startTime) / 1000).toFixed(1)}s`,
          timestamp: new Date().toISOString()
        };
        saveTestResult(result);

        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(result));
      } catch (err) {
        log(`[FAILED] ${err.message}`, 'error');
        if (browser) await browser.close().catch(e => console.error('[CLOSE] close failed:', e.message));
        activeBrowser = null;
        isBrowserActive = false;

        const result = {
          success: false,
          logs,
          passedSteps: passedCount,
          failedSteps: failedCount + 1,
          totalSteps: passedCount + failedCount + 1,
          error: err.message,
          duration: `${((Date.now() - startTime) / 1000).toFixed(1)}s`,
          timestamp: new Date().toISOString()
        };
        saveTestResult(result);

        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(result));
      }
    });
    return;
  }

  if (req.url === '/api/run-playwright-code' && req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', async () => {
      let payload = {};
      try { payload = JSON.parse(body || '{}'); }
      catch (e) { res.writeHead(400, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ success: false, error: 'Invalid JSON body' })); return; }

      const playwrightCode = payload.playwrightCode || '';
      const targetUrl = payload.targetUrl || 'http://192.168.1.24/login';

      const startTime = Date.now();
      const logs = [];
      const isHeadless = !process.env.DISPLAY;

      // 智能修复：执行失败 -> 抓取页面DOM + 源码 -> 大模型修复代码 -> 重试（最多 3 次）
      let attempt = 0;
      const MAX_ATTEMPTS = 3;
      let currentCode = playwrightCode;
      let lastResult = null;

      while (attempt < MAX_ATTEMPTS) {
        attempt++;
        let browser;
        let domSnapshot = [];
        const attemptLogs = [...logs];
        attemptLogs.push({ time: '', text: `[PLAYWRIGHT-CODE] 第 ${attempt}/${MAX_ATTEMPTS} 次执行 ${payload.testName || ''}` });
        try {
          isBrowserActive = true;
          latestScreencastFrame = null;
          browser = await chromium.launch({ headless: isHeadless, slowMo: 200, args: ['--start-maximized', '--no-sandbox'] });
          activeBrowser = browser;
          const context = await browser.newContext({ viewport: null });
          const page = await context.newPage();
          page.on('console', (m) => { if (m.type() === 'error') attemptLogs.push({ time: '', text: `[console.error] ${m.text()}` }); });
          page.on('pageerror', (e) => attemptLogs.push({ time: '', text: `[pageerror] ${e.message}` }));

          // CDP 实时图传（宿主机 GUI 画板）：非 headless 时建立 screencast 通道
          try {
            if (!isHeadless) {
              const cdp = await context.newCDPSession(page);
              await cdp.send('Page.startScreencast', { format: 'jpeg', quality: 80, everyNthFrame: 1 });
              cdp.on('Page.screencastFrame', async (event) => {
                latestScreencastFrame = event.data;
                try { await cdp.send('Page.screencastFrameAck', { sessionId: event.sessionId }); }
                catch (e) { /* ignore */ }
              });
              attemptLogs.push({ time: '', text: '[CDP] 实时图传通道建立' });
            }
          } catch (cdpErr) {
            console.warn('[CDP] 图传启动失败（不影响测试）:', cdpErr.message);
          }

          const bodyJs = extractPlaywrightTestBody(currentCode) || '';
          if (!bodyJs) throw new Error('无法解析 playwrightCode 测试体');
          // 相对 URL 归一化
          const origin = (() => { try { return new URL(targetUrl).origin; } catch { return 'http://192.168.1.24'; } })();
          // 归一化相对 URL：goto('/login') -> goto("http://host/login")；裸 '/' -> targetUrl(登录页)
          let normBody = bodyJs
            // 优先把 goto('/') 和 goto("/") 指向完整 targetUrl（真实登录页）
            .replace(/page\.goto\(\s*["']\/["']\s*,?[^)]*\)/g, `page.goto("${targetUrl}", { waitUntil: 'networkidle' })`)
            // 其他相对路径补全 origin（含单/双引号）；不补括号，保留原 goto(...) 结尾的 )
            .replace(/page\.goto\(\s*["']\/([^"']*)["']/g, (mm, p) => `page.goto("${origin}/${p}", { waitUntil: 'networkidle' }`);
          // 只在 body 最开头注入一行安全等待（不触碰任何代码结构，避免正则破坏语法）
          normBody = `await page.waitForTimeout(1500);\n${normBody}`;

          const runFn = new Function('page', 'expect', 'test', `return (async () => { ${normBody} })();`);

          // 整体超时看门狗：防止用例"卡住不抛异常"时大模型无法介入。
          // 一旦整体执行超过 RUN_TIMEOUT_MS 仍未结束，视为卡死/死循环，
          // 强行抛错 -> 进入大模型修复分支。
          const RUN_TIMEOUT_MS = 60000;
          let watchdogTimer = null;
          const watchdog = new Promise((_, rej) => {
            watchdogTimer = setTimeout(
              () => rej(new Error(`用例整体执行超时(${RUN_TIMEOUT_MS / 1000})秒或浏览器卡死，大模型介入分析...`)),
              RUN_TIMEOUT_MS
            );
          });
          try {
            await Promise.race([
              runFn(page, makeExpect(page), { waitForTimeout: (ms) => page.waitForTimeout(ms) }),
              watchdog
            ]);
            clearTimeout(watchdogTimer);
          } catch (e) {
            clearTimeout(watchdogTimer);
            throw e;
          }

          await page.waitForTimeout(500);
          await browser.close();
          activeBrowser = null;
          isBrowserActive = false;

          lastResult = {
            success: true,
            status: 'PASSED',
            testName: payload.testName,
            repaired: attempt > 1,
            logs: [...attemptLogs, { time: '', text: `[PASSED] 第 ${attempt} 次 Playwright 用例执行通过${attempt > 1 ? '（经大模型自动修复）' : ''}` }],
            steps: [{ name: `执行用例 ${payload.testName || 'Playwright'}`, status: 'PASS', time: `${((Date.now() - startTime) / 1000).toFixed(2)}s`, detail: '断言全部通过' }],
            passed: 1, failed: 0, total: 1
          };
          break;
        } catch (err) {
          // 抓取当前页面 DOM 快照（若浏览器仍打开）供大模型分析
          try {
            if (browser && activeBrowser) {
              const pages = browser.contexts().flatMap(c => c.pages());
              if (pages.length) {
                const p = pages[pages.length - 1];
                domSnapshot = await p.evaluate(() => {
                  const els = Array.from(document.querySelectorAll('a, button, input, textarea, select, [class*=btn], [class*=menu], [role=button], .mode-card, .el-menu-item, [class*=el-form], [class*=el-dialog]'));
                  return els.slice(0, 120).map(e => {
                    const tag = e.tagName.toLowerCase();
                    const txt = (e.textContent || ' ').trim().replace(/\s+/g, ' ').slice(0, 25);
                    const ph = e.getAttribute && (e.getAttribute('placeholder') || '') || '';
                    const typ = e.getAttribute && e.getAttribute('type') || '';
                    const cls = (e.className && e.className.toString()).slice(0, 28);
                    if (tag === 'input') return `input type=${typ} placeholder="${ph}"`;
                    return `${tag}|${txt || ph || cls}`;
                  }).filter(t => t.length > 2);
                }).catch(() => []);
              }
            }
          } catch (domErr) {}
          if (browser) await browser.close().catch(() => {});
          activeBrowser = null;
          isBrowserActive = false;

          attemptLogs.push({ time: '', text: `[FAILED] 第 ${attempt} 次: ${err.message}` });
          logs.push(...attemptLogs);

          // 未到上限 && 配置了 LLM => 让大模型修复代码
          if (attempt < MAX_ATTEMPTS && llmConfig.endpoint && llmConfig.apiKey) {
            const src = loadRelevantSource(payload.testName || '');
            const sourceBlock = Object.entries(src.relevant).map(([f, c]) => `### ${f}\n${c}`).join('\n\n');
            const fixSys = `你是 Playwright 自动化修复专家。用例执行失败时，会收到原始代码、报错、当前页面可交互DOM、目标系统源码。请分析失败原因，输出【完整修正后的 Playwright 用例代码】(含 import {test, expect})。
规则：
1) 所有 page.goto 必须使用【绝对完整URL】（登录页用 "${targetUrl}"，登录后子页面用 "${(targetUrl||'').replace(/\/login$/,'')}/system/users" 等），禁止写 goto("/") 或 goto("/login") 相对路径，否则会跳错页面。
2) 表单控件必须用 placeholder 精确选择，如 input[placeholder="请输入用户名"]，禁止用 input.nth(N) 盲填。若 DOM 里能看到最近一次填的 placeholder，那才是真实字段。
3) 用真实按钮/元素文本（如"登 录"、"添加用户"）。
4) 若页面未加载则先 page.goto 完整URL并等待。
5) 绝对不要省略 goto 的完整地址；逐条保留所有真实操作步骤。
只输出代码。`;
            const fixUser = `【目标平台完整地址】${targetUrl || '(登录页，需自行推断 http://192.168.1.56/login)'}\n【原始用例代码】\n${currentCode}\n\n【执行报错】\n${err.message}\n\n【当前页面可交互DOM】\n${(Array.isArray(domSnapshot) ? domSnapshot.join('\n') : domSnapshot || '') || '(无，可能页面未加载)'}\n\n【目标系统源码】\n${sourceBlock || '(无)'}\n\n请输出修正后的完整 Playwright 用例代码（goto 必须用绝对完整URL）。`;
            console.log(`[FIX] attempt=${attempt} 失败: ${err.message.split('\n')[0]}`);
            console.log(`[FIX] DOM样本(${Array.isArray(domSnapshot)?domSnapshot.length:0}条):`, (Array.isArray(domSnapshot)?domSnapshot.slice(0,15):domSnapshot||'').join(' | ').slice(0,400));
            const fixRes = await callLLM([
              { role: 'system', content: fixSys },
              { role: 'user', content: fixUser }
            ], 1800, 0.2);
            const codeMatch = (fixRes.text || '').match(/```(?:ts|js|javascript)?\s*([\s\S]*?)```/);
            const fixed = codeMatch ? codeMatch[1].trim() : (fixRes.text || '').trim();
            console.log(`[FIX] LLM修复后代码(${(fixed||'').length}字符): ${(fixed||'').slice(0,300).replace(/\n/g,' ')}`);
            if (fixed && fixed !== currentCode) {
              currentCode = fixed;
              logs.push({ time: '', text: `[LLM-FIX] 大模型已修复代码 (第 ${attempt}->${attempt + 1} 次)` });
            }
          }
        }
      }

      if (!lastResult) {
        const finalFail = {
          success: false, status: 'FAILED', testName: payload.testName,
          logs: [...logs, { time: '', text: '[FAILED] 多次尝试后被放弃（含大模型自动修复）' }],
          error: '多次执行失败，大模型未能修复',
          steps: [{ name: `执行用例 ${payload.testName || 'Playwright'}`, status: 'FAIL', detail: '多次执行失败' }],
          passed: 0, failed: 1, total: 1,
          duration: `${((Date.now() - startTime) / 1000).toFixed(2)}s`,
          timestamp: new Date().toISOString()
        };
        saveTestResult(finalFail);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(finalFail));
        return;
      }

      lastResult.duration = `${((Date.now() - startTime) / 1000).toFixed(2)}s`;
      lastResult.timestamp = new Date().toISOString();
      saveTestResult(lastResult);
      res.writeHead(lastResult.success ? 200 : 500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(lastResult));
    });
    return;
  }

  res.writeHead(404, { 'Content-Type': 'application/json' });
  res.end(JSON.stringify({ error: 'Not Found' }));
});

function cleanup() {
  console.log('\n[SHUTDOWN] Cleaning up browser processes...');
  if (activeBrowser) {
    activeBrowser.close().catch(() => {});
    activeBrowser = null;
  }
  isBrowserActive = false;
  exec('pkill -f "chromium.*--no-sandbox" 2>/dev/null || true', () => {});
  process.exit(0);
}
process.on('SIGINT', cleanup);
process.on('SIGTERM', cleanup);

server.listen(PORT, '0.0.0.0', () => {
  console.log(`\n==================================================`);
  console.log(`[PLAYWRIGHT RUNNER SERVER] 启动成功`);
  console.log(`[PORT] ${PORT}`);
  console.log(`[AUTH] Bearer ${AUTH_TOKEN.slice(0, 8)}...`);
  console.log(`[RESULTS] ${RESULTS_DIR}`);
  console.log(`==================================================\n`);
});
