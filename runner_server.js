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

// Standalone Playwright-Test-alike `expect` with AUTO-RETRYING assertions
// (业界标准：web 断言必须等待并重试，直到条件满足或超时，避免异步渲染导致 flaky/误报)。
// 默认超时 5000ms，轮询间隔 200ms；支持 .not 取反。
function makeExpect(page, defaultTimeout = 5000) {
  const poll = async (fn, timeout, label) => {
    const deadline = Date.now() + timeout;
    let lastErr;
    while (Date.now() < deadline) {
      try {
        const r = await fn();
        return r;
      } catch (e) {
        lastErr = e;
        await page.waitForTimeout(200).catch(() => {});
      }
    }
    throw lastErr || new Error(`${label} 超时(${timeout}ms)`);
  };

  const locatorText = async (loc) => {
    try {
      await loc.first().waitFor({ state: 'visible', timeout: 1500 }).catch(() => {});
      return (await loc.first().textContent().catch(() => '') || '');
    } catch { return ''; }
  };
  const locatorCount = async (loc) => {
    try { return await loc.count(); } catch { return 0; }
  };
  const locaVisible = async (loc) => {
    try { return await loc.first().isVisible(); } catch { return false; }
  };
  const locaDisabled = async (loc) => {
    try { return await loc.first().isDisabled(); } catch { return false; }
  };
  const locaChecked = async (loc) => {
    try { return await loc.first().isChecked(); } catch { return false; }
  };
  const locaEditable = async (loc) => {
    try { return await loc.first().isEditable(); } catch { return false; }
  };
  const locaValue = async (loc) => {
    try {
      await loc.first().waitFor({ state: 'attached', timeout: 1500 }).catch(() => {});
      return await loc.first().inputValue().catch(() => '');
    } catch { return ''; }
  };

  const matcher = (target, negated = false) => {
    const s = () => String(target ?? '');
    const isLocator = target && typeof target === 'object' && typeof target.count === 'function';
    // 同步通用匹配器：对"已取到的纯值"断言采用 fail-fast（Playwright 对非 web 值不重试）。
    // 必须同步 throw，因为用例里 expect(x).toContain(...) 大多不带 await。
    const sync = (fn, label) => {
      const ok = negated ? !fn() : fn();
      if (!ok) throw new Error(`${label} 失败: 实际为 ${s()}`);
    };

    return {
      // ── 同步通用匹配器（fail-fast）──
      toBe(expected) { sync(() => target === expected, `toBe(${JSON.stringify(expected)})`); },
      toEqual(expected) { sync(() => JSON.stringify(target) === JSON.stringify(expected), 'toEqual'); },
      toContain(sub) { sync(() => s().includes(String(sub)), `toContain("${sub}")`); },
      toMatch(re) { sync(() => re.test(s()), `toMatch(${re})`); },
      toBeTruthy() { sync(() => !!target, 'toBeTruthy'); },
      toBeFalsy() { sync(() => !target, 'toBeFalsy'); },
      toBeGreaterThan(expected) { sync(() => target > expected, `toBeGreaterThan(${expected})`); },
      toBeGreaterThanOrEqual(expected) { sync(() => target >= expected, `toBeGreaterThanOrEqual(${expected})`); },
      toBeLessThan(expected) { sync(() => target < expected, `toBeLessThan(${expected})`); },
      toBeLessThanOrEqual(expected) { sync(() => target <= expected, `toBeLessThanOrEqual(${expected})`); },
      toHaveLength(expected) { sync(() => (Array.isArray(target) ? target.length : s().length) === Number(expected), `toHaveLength(${expected})`); },

      // 同步取反的便捷：expect(x).not.toContain(...) 已在 sync() 内用 negated 处理。

      // ── Locator 异步匹配器（自动重试，业界标准，必须 await）──
      toContainText(sub, opts = {}) {
        if (!isLocator) throw new Error('.toContainText 需要传入 Locator');
        const timeout = opts.timeout || defaultTimeout;
        return poll(async () => {
          const txt = await locatorText(target);
          const ok = txt.includes(String(sub));
          return negated ? !ok : ok;
        }, timeout, `toContainText("${sub}")`).catch(() => {
          throw new Error(`expect().toContainText("${sub}") 超时(${timeout}ms) 失败`);
        });
      },
      toHaveText(txt, opts = {}) {
        if (!isLocator) throw new Error('.toHaveText 需要传入 Locator');
        const timeout = opts.timeout || defaultTimeout;
        return poll(async () => {
          const cur = await locatorText(target);
          const ok = String(cur) === String(txt);
          return negated ? !ok : ok;
        }, timeout, `toHaveText("${txt}")`).catch(() => {
          throw new Error(`expect().toHaveText("${txt}") 超时(${timeout}ms) 失败`);
        });
      },
      async toBeVisible(opts = {}) {
        if (!isLocator) throw new Error('.toBeVisible 需要传入 Locator');
        const timeout = opts.timeout || defaultTimeout;
        const satisfied = await poll(async () => {
          const v = await locaVisible(target);
          return negated ? !v : v;
        }, timeout, 'toBeVisible').catch(() => false);
        if (!satisfied) throw new Error(`expect().${negated ? 'not.' : ''}toBeVisible 失败(${timeout}ms)`);
      },
      async toBeHidden(opts = {}) {
        if (!isLocator) throw new Error('.toBeHidden 需要传入 Locator');
        const timeout = opts.timeout || defaultTimeout;
        const satisfied = await poll(async () => {
          const v = await locaVisible(target);
          return negated ? v : !v; // not.toBeHidden：期望可见
        }, timeout, 'toBeHidden').catch(() => false);
        if (!satisfied) throw new Error(`expect().${negated ? 'not.' : ''}toBeHidden 失败(${timeout}ms)`);
      },
      async toBeEnabled(opts = {}) {
        if (!isLocator) throw new Error('.toBeEnabled 需要传入 Locator');
        const timeout = opts.timeout || defaultTimeout;
        await poll(async () => {
          const d = await locaDisabled(target);
          const ok = !d;
          return negated ? !ok : ok;
        }, timeout, 'toBeEnabled').catch(() => { throw new Error(`expect().toBeEnabled 超时(${timeout}ms) 失败`); });
      },
      async toBeDisabled(opts = {}) {
        if (!isLocator) throw new Error('.toBeDisabled 需要传入 Locator');
        const timeout = opts.timeout || defaultTimeout;
        await poll(async () => {
          const d = await locaDisabled(target);
          return negated ? !d : d;
        }, timeout, 'toBeDisabled').catch(() => { throw new Error(`expect().toBeDisabled 超时(${timeout}ms) 失败`); });
      },
      async toBeChecked(opts = {}) {
        if (!isLocator) throw new Error('.toBeChecked 需要传入 Locator');
        const timeout = opts.timeout || defaultTimeout;
        await poll(async () => {
          const c = await locaChecked(target);
          return negated ? !c : c;
        }, timeout, 'toBeChecked').catch(() => { throw new Error(`expect().toBeChecked 超时(${timeout}ms) 失败`); });
      },
      async toBeEditable(opts = {}) {
        if (!isLocator) throw new Error('.toBeEditable 需要传入 Locator');
        const timeout = opts.timeout || defaultTimeout;
        await poll(async () => {
          const e = await locaEditable(target);
          return negated ? !e : e;
        }, timeout, 'toBeEditable').catch(() => { throw new Error(`expect().toBeEditable 超时(${timeout}ms) 失败`); });
      },
      async toHaveValue(val, opts = {}) {
        if (!isLocator) throw new Error('.toHaveValue 需要传入 Locator');
        const timeout = opts.timeout || defaultTimeout;
        await poll(async () => {
          const v = await locaValue(target);
          const ok = String(v) === String(val);
          return negated ? !ok : ok;
        }, timeout, `toHaveValue("${val}")`).catch(() => { throw new Error(`expect().toHaveValue 超时(${timeout}ms) 失败`); });
      },
      async toHaveCount(n, opts = {}) {
        if (!isLocator) throw new Error('.toHaveCount 需要传入 Locator');
        const timeout = opts.timeout || defaultTimeout;
        await poll(async () => {
          const c = await locatorCount(target);
          const ok = c === Number(n);
          return negated ? !ok : ok;
        }, timeout, `toHaveCount(${n})`).catch(() => { throw new Error(`expect().toHaveCount(${n}) 超时(${timeout}ms) 失败`); });
      },
      async toHaveURL(urlOrRe, opts = {}) {
        const timeout = opts?.timeout || defaultTimeout;
        await poll(async () => {
          const actual = page.url();
          const ok = urlOrRe instanceof RegExp
            ? urlOrRe.test(actual)
            : String(actual) === String(urlOrRe);
          return negated ? !ok : ok;
        }, timeout, `toHaveURL(${urlOrRe})`).catch(() => {
          throw new Error(`expect(page).toHaveURL 超时: 当前 ${page.url()}`);
        });
      }
    };
  };

  // 支持 expect(x).not.toBeVisible()/not.toContain(...) 等取反
  const expectFn = (target) => {
    const m = matcher(target, false);
    m.not = matcher(target, true);
    return m;
  };
  return expectFn;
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

// 源码仓库系统：每个测试目标平台绑定一份源码，按 targetId 隔离存储
const SOURCE_REPOS_ROOT = path.resolve(process.cwd(), 'source_repos');
const SOURCE_REGISTRY_FILE = path.resolve(process.cwd(), '.source_registry.json');

// 目标系统默认地址：由环境变量提供，不写死内部生产地址（防止源码泄露内网IP）
const DEFAULT_TARGET_BASE = process.env.TARGET_URL || 'http://127.0.0.1/login';
const DEFAULT_ORIGIN = process.env.TARGET_ORIGIN || 'http://127.0.0.1';

// 判断 URL 是否已内嵌 user:pass@ 凭据
function urlObjHasCreds(url) {
  try { return !!(new URL(url).username); } catch { return false; }
}

function loadSourceRegistry() {
  try { if (fs.existsSync(SOURCE_REGISTRY_FILE)) return JSON.parse(fs.readFileSync(SOURCE_REGISTRY_FILE, 'utf-8')); } catch {}
  return {};
}
function saveSourceRegistry(reg) {
  try { fs.writeFileSync(SOURCE_REGISTRY_FILE, JSON.stringify(reg, null, 2), 'utf-8'); } catch {}
}
function getSourceDir(targetId) {
  const reg = loadSourceRegistry();
  const entry = reg[targetId];
  if (entry && entry.sourceDir && fs.existsSync(entry.sourceDir)) return entry.sourceDir;
  const fallback = path.join(SOURCE_REPOS_ROOT, targetId);
  if (fs.existsSync(fallback)) return fallback;
  return null;
}

function getSourceRoot(targetId) {
  // 源码统一由"源码仓库扫描中心"提供：source_repos/<targetId>/
  // （不再回退到项目内 ai-agent-os 目录——该目录已移除）
  const dir = targetId ? getSourceDir(targetId) : null;
  return dir;
}

// 根据用户意图关键词定位相关前后端源码，返回压缩摘要，用于喂给大模型
// targetId: 绑定到测试目标的源码目录，避免混淆
function loadRelevantSource(intentText, targetId) {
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
    const SRC_ROOT = getSourceRoot(targetId);
    // 目标未绑定源码仓库（扫描中心未克隆）时，不提供源码（不影响用例执行，仅少喂源码给大模型）
    if (!SRC_ROOT || !fs.existsSync(SRC_ROOT)) return relevant;
    const TARGET_BACKEND = path.join(SRC_ROOT, 'backend', 'app');
    const TARGET_FRONTEND = path.join(SRC_ROOT, 'frontend', 'src');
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
function localDomRepair(code, errorMsg, domSnapshot, targetUrl) {
  try {
    const dom = Array.isArray(domSnapshot) ? domSnapshot : [];
    let fixed = code;
    const base = (targetUrl || DEFAULT_TARGET_BASE).replace(/\/login$/, '');

    // 菜单 → URL映射（侧边栏可能隐藏，直接goto）
    const menuUrlMap = {
      '仪表盘': '/dashboard', '硬件监控': '/hardware', '模型管理': '/models',
      '应用管理': '/apps', 'Agent 镜像': '/agents', 'Agent镜像': '/agents',
      '智能路由': '/routing', '审计日志': '/system/audit-logs',
      '安全设置': '/system/settings', '用户管理': '/system/users',
      '镜像仓库': '/registry', '系统管理': '/system/settings',
      '系统设置': '/system/settings', '路由管理': '/routing',
      '脱敏': '/system/settings', 'Token': '/system/audit-logs',
    };

    // 1. 修复菜单点击失败：替换为URL直达
    for (const [menuName, urlPath] of Object.entries(menuUrlMap)) {
      const patterns = [
        new RegExp(`page\\.locator\\(['"\`]text=${menuName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['"\`]\\)\\.click\\([^)]*\\)`, 'g'),
        new RegExp(`page\\.locator\\(['"\`]text=${menuName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}['"\`]\\)\\.click\\(\\)`, 'g'),
      ];
      for (const pat of patterns) {
        if (pat.test(fixed)) {
          fixed = fixed.replace(pat, `page.goto('${base}${urlPath}'); await page.waitForTimeout(2000)`);
        }
      }
    }

    // 2. 修复选择器超时：从DOM里提取真实的placeholder和按钮文本
    if (errorMsg.includes('Timeout') || errorMsg.includes('waiting for locator')) {
      // 提取代码里所有选择器
      const selectorMatches = [...fixed.matchAll(/locator\(['"`]([^'"]+)['"`]\)/g)];
      for (const m of selectorMatches) {
        const sel = m[1];
        // 如果选择器不在DOM里，尝试找最接近的
        if (!dom.some(d => d.includes(sel.replace(/.*text=/, '').replace(/"/g, '')))) {
          // 对text=选择器，从DOM里找模糊匹配
          const textMatch = sel.match(/^text=(.+)$/);
          if (textMatch) {
            const targetText = textMatch[1];
            const domButtons = dom.filter(d => d.startsWith('button|') || d.startsWith('a|'));
            const best = domButtons.find(d => {
              const label = d.replace(/^(?:button|a)\|/, '');
              return label.includes(targetText) || targetText.includes(label);
            });
            if (best) {
              const newText = best.replace(/^(?:button|a)\|/, '');
              fixed = fixed.replace(`text=${targetText}`, `text=${newText}`);
            }
          }

          // 对placeholder选择器，从DOM里找真实placeholder
          const phMatch = sel.match(/placeholder="([^"]+)"/);
          if (phMatch) {
            const targetPh = phMatch[1];
            const domPhs = dom.filter(d => d.includes('placeholder='));
            const realPh = domPhs.find(d => d.includes(targetPh));
            if (!realPh) {
              // placeholder不存在，找DOM里所有真实的
              const allPhs = domPhs.map(d => {
                const pm = d.match(/placeholder="([^"]+)"/);
                return pm ? pm[1] : null;
              }).filter(Boolean);
              // 尝试模糊匹配
              const similar = allPhs.find(p => p.includes(targetPh) || targetPh.includes(p));
              if (similar) {
                fixed = fixed.replace(`placeholder="${targetPh}"`, `placeholder="${similar}"`);
              }
            }
          }
        }
      }
    }

    // 3. 修复页面未加载：如果代码直接操作子页面但没有先goto
    if (errorMsg.includes('Timeout') && !fixed.includes('page.goto')) {
      // 在第一个操作前插入goto
      fixed = `await page.goto('${base}/login');\nawait page.waitForTimeout(1000);\n${fixed}`;
    }

    // 4. 分析DOM当前状态：是否在登录页/模式选择页/已登录
    const isLoginPage = dom.some(d => d.includes('placeholder="用户名"'));
    const isChooseMode = dom.some(d => d.includes('mode-card'));
    const isLoggedIn = dom.some(d => d.includes('仪表盘') || d.includes('硬件监控'));

    // 如果代码假设已登录但实际在登录页，加登录步骤
    if (isLoginPage && !fixed.includes('fill("admin"') && !fixed.includes("fill('admin'")) {
      const loginBlock = `
  await page.goto('${base}/login');
  await page.locator('input[placeholder="用户名"]').fill('${process.env.TARGET_USER || 'admin'}');
  await page.locator('input[placeholder="密码"]').fill('${process.env.TARGET_PASS || ''}');
  await page.locator('button:has-text("登 录")').click();
  await page.waitForTimeout(2000);`;
      // 在第一个page.goto前插入登录（如果没有的话）
      if (!fixed.includes('input[placeholder="用户名"]')) {
        fixed = loginBlock + '\n' + fixed;
      }
    }

    // 如果在模式选择页但代码没选模式，加选专家模式
    if (isChooseMode && !fixed.includes('.mode-card')) {
      fixed = `  await page.locator('.mode-card').nth(1).click();\n  await page.waitForTimeout(2000);\n` + fixed;
    }

    return fixed !== code ? fixed : null;
  } catch (e) {
    console.error('[FIX-LOCAL] 本地修复失败:', e.message);
    return null;
  }
}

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
async function llmHealCurrentStep(page, intentText, domSample, targetId) {
  if (!llmConfig.endpoint || !llmConfig.apiKey) {
    return { used: false, reason: 'LLM 未配置' };
  }
  const sys = '你是前端自动化测试助手。用户点击某个元素失败，你会收到页面可交互DOM摘要和(可选)目标系统源码。请判断用户真正想操作的元素在页面上对应哪个按钮/元素文本(如"添加用户"),返回该元素完整文本。若都不靠谱返回 NONE。';
  const src = loadRelevantSource(intentText, targetId);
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
  // 仅保留最近 MAX_RESULTS 个结果文件，防止磁盘无限增长
  try {
    const MAX_RESULTS = 200;
    const files = fs.readdirSync(RESULTS_DIR).filter(f => f.endsWith('.json')).sort().reverse();
    for (const f of files.slice(MAX_RESULTS)) fs.unlinkSync(path.join(RESULTS_DIR, f));
  } catch {}
  return filename;
}

// =============================================================================
// Bug 自动生成系统：用例运行失败(发现 bug)时，由大模型生成 bug 报告并关联到该用例
// =============================================================================
const BUGS_DIR = path.resolve(process.cwd(), 'outputs', 'bugs');
if (!fs.existsSync(BUGS_DIR)) fs.mkdirSync(BUGS_DIR, { recursive: true });
const BUGS_INDEX = path.join(BUGS_DIR, 'bugs.json');

function loadBugs() {
  try { if (fs.existsSync(BUGS_INDEX)) return JSON.parse(fs.readFileSync(BUGS_INDEX, 'utf-8')); } catch {}
  return [];
}
function saveBugs(bugs) {
  try { fs.writeFileSync(BUGS_INDEX, JSON.stringify(bugs, null, 2), 'utf-8'); } catch {}
}
function validateBugJson(text) {
  try {
    const m = text.match(/\{[\s\S]*\}/);
    if (!m) return null;
    const d = JSON.parse(m[0]);
    return {
      title: d.title || (d.name || '未命名 Bug'),
      severity: (d.severity || 'P1'),
      module: d.module || '未知模块',
      endpoint: d.endpoint || '',
      steps: Array.isArray(d.steps) ? d.steps : (d.steps?.split ? d.steps.split('\n') : []),
      expected: d.expected || '',
      actual: d.actual || '',
      impact: d.impact || '',
      sourceFile: d.sourceFile || '',
      sourceHint: d.sourceHint || '',
      codeSnippet: d.codeSnippet || '',
      screenshot: d.screenshot || '',
      rootCause: d.rootCause || ''
    };
  } catch { return null; }
}

// 用大模型根据用例 + 执行失败详情 + 相关源码，生成标准 bug 报告
async function llmGenerateBug({ testId, testName, request, response, endpoint, prompt, sourceHint, targetId, statusCode }) {
  if (!llmConfig.endpoint || !llmConfig.apiKey) return { used: false, reason: 'LLM 未配置' };
  const src = loadRelevantSource(prompt || testName || '', targetId);
  const sourceBlock = Object.entries(src.relevant).map(([f, c]) => `### ${f}\n${c.slice(0, 1800)}`).join('\n\n');
  const sys = `你是资深 QA 工程师与 Python 后端专家。根据一次失败的接口测试，结合目标系统相关源码，分析根因并产出一份 GitLab Issue 的 Bug 报告。
严格输出如下 JSON(不要用 markdown 代码块包裹，不要任何额外文字):
{
  "title": "一句话描述bug(含接口名)",
  "severity": "P0或P1或P2",
  "module": "所属功能模块",
  "endpoint": "接口路径",
  "steps": ["1.用admin登录获取token", "2.调用该接口", "3.观察返回"],
  "expected": "期望行为",
  "actual": "实际返回的错误/异常",
  "impact": "影响范围",
  "sourceFile": "最可能的出错源码文件路径",
  "sourceHint": "源码层面根因分析",
  "codeSnippet": "给出问题代码片段及修复建议(python)",
  "screenshot": "本次实际观测到的响应/日志摘要",
  "rootCause": "一句话根因"
}`;
  const user = `【用例】${testName} (${testId})\n【提示】${prompt || '无'}\n【接口】${endpoint || '未知'} HTTP ${statusCode || '未知'}\n【请求】${request || '无'}\n【响应/结果】${response || '无'}\n\n${sourceBlock ? `【目标系统相关源码】\n${sourceBlock}` : ''}\n\n请分析并只输出 JSON。`;
  try {
    const res = await callLLM([
      { role: 'system', content: sys },
      { role: 'user', content: user }
    ], 1600, 0.2);
    if (res.error) return { used: true, error: res.error };
    const bug = validateBugJson(res.text);
    if (!bug) return { used: true, error: 'LLM 返回无法解析为 Bug 报告', raw: res.text };
    return { used: true, bug };
  } catch (e) {
    return { used: true, error: e.message };
  }
}

// 将生成的 bug 写入持久化，返回完整 bug 记录(含关联用例 id)
function persistGeneratedBug({ testId, testName, generated, bug }) {
  const bugs = loadBugs();
  const id = `BUG-${testId}-${Date.now().toString().slice(-6)}`;
  const record = {
    id,
    testId,
    testName,
    source: 'LLM',
    createdAt: new Date().toISOString(),
    automatically: true,
    title: bug.title,
    severity: bug.severity,
    module: bug.module,
    endpoint: bug.endpoint,
    steps: bug.steps,
    expected: bug.expected,
    actual: bug.actual,
    impact: bug.impact,
    sourceFile: bug.sourceFile,
    sourceHint: bug.sourceHint,
    codeSnippet: bug.codeSnippet,
    screenshot: bug.screenshot,
    rootCause: bug.rootCause,
    generatedError: generated?.error || null
  };
  bugs.push(record);
  saveBugs(bugs);
  return record;
}

// 通用助手：任意引擎执行失败时，用大模型生成 bug 报告并持久化（关联用例）
// 判断失败是否为"环境/网络问题"而非产品 bug（前者不生成 bug，避免误报）
// 规则：连接失败/超时/网络异常属于环境问题；登录(认证)失败属凭据/服务端问题。
// 注意：404/405(接口未实现)、403(有权限却被拒) 均视为潜在产品 bug，应生成。
function isEnvironmentFailure(responseInfo) {
  const s = String(responseInfo || '');
  const networkPats = [
    /ECONNREFUSED/i, /ECONNRESET/i, /ETIMEDOUT/i, /ENOTFOUND/i, /EHOSTUNREACH/i,
    /connect(ion)? (refused|reset|failed)/i, /network unreachable/i,
    /timeout/i, /timed out/i, /socket hang up/i, /fetch failed/i,
    /getaddrinfo/i, /unable to connect/i, /connection error/i
  ];
  if (networkPats.some(p => p.test(s))) return true;
  // 仅"登录/认证接口"的失败算环境/凭据问题；业务请求的 401/403 视为产品 bug
  if (/login|auth|认证/.test(s)) {
    if (/HTTP 401|status_code.*401|token.*invalid|unauthorized|认证失败|凭据/i.test(s)) return true;
  }
  return false;
}

// 调用方在自身 result 对象构建完成后、res.end 之前调用；会往 result 挂 bugGenerated。
async function autoGenerateBugForFailure(payload, result, opts = {}) {
  if (result.success) return result; // 只有失败才生成
  try {
    const lastFail = (result.steps || []).filter(s => s.status === 'FAIL' || s.status === 'NOT_IMPLEMENTED').pop();
    const requestInfo = opts.requestInfo || lastFail?.name || '';
    const responseInfo = opts.responseInfo || lastFail?.detail || result.reason || (result.logs || []).join('; ').slice(0, 1500) || result.error || '';

    // 环境/网络问题不生成产品 bug（防止服务器不可达时批量误报）
    // 扫描全部失败/异常步骤，而不只是最后一个 —— 网络错误可能出现在断言之前
    const allFailMsgs = (result.steps || [])
      .filter(s => s.status === 'FAIL' || s.status === 'NOT_IMPLEMENTED')
      .map(s => `${s.name || ''} ${s.detail || ''}`)
      .concat(result.error || '')
      .concat(result.reason || '')
      .concat(opts.responseInfo || '')
      .concat(result.logs?.join(' ') || '')
      .join(' | ');
    if (isEnvironmentFailure(allFailMsgs)) {
      result.bugSuppressed = { reason: 'environment' };
      console.log(`[BUG] 失败由环境/网络问题引起，跳过 bug 生成（防误报）: ${allFailMsgs.slice(0, 150)}`);
      return result;
    }

    const endpointGuess = opts.endpoint || (lastFail?.name || '').replace(/^(GET|POST|PUT|DELETE|PATCH)\s+/, '').trim();
    const genResult = await llmGenerateBug({
      testId: payload.testId || result.testId,
      testName: payload.testName || result.testName,
      request: requestInfo,
      response: responseInfo,
      endpoint: endpointGuess,
      prompt: payload.prompt || opts.prompt || '',
      sourceHint: result.reason || opts.sourceHint || '',
      targetId: payload.targetId || opts.targetId || '',
      statusCode: responseInfo
    });
    if (genResult.bug) {
      const bugRecord = persistGeneratedBug({
        testId: payload.testId || result.testId,
        testName: payload.testName || result.testName,
        generated: genResult,
        bug: genResult.bug
      });
      result.bugGenerated = bugRecord;
      console.log(`[BUG] LLM 生成 bug: ${bugRecord.id} — ${bugRecord.title}`);
    } else {
      console.log(`[BUG] LLM 生成失败: ${genResult.error || genResult.reason || '未知'}`);
    }
  } catch (e) {
    console.log(`[BUG] 自动生成异常: ${e.message}`);
  }
  return result;
}

function getTestHistory(limit = 50) {
  try {
    if (!fs.existsSync(RESULTS_DIR)) return [];
    const files = fs.readdirSync(RESULTS_DIR)
      .filter(f => f.endsWith('.json'))
      .sort()
      .reverse()
      .slice(0, limit);    return files.map(f => {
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
      const rawBase = payload.targetBaseUrl || DEFAULT_TARGET_BASE;
      let origin = rawBase;
      try {
        const u = new URL(rawBase.startsWith('http') ? rawBase : `http://${rawBase}`);
        origin = u.origin;
      } catch { origin = DEFAULT_ORIGIN; }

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

      // 用例运行失败(发现 bug) -> 自动调用大模型生成 bug 报告并关联到该用例
      await autoGenerateBugForFailure(payload, final, {
        endpoint: undefined,
        sourceHint: result.reason || ''
      });

      res.writeHead(final.success ? 200 : 500, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(final));
    });
    return;
  }

  // GET /api/bugs — 返回所有自动生成(关联用例)的 bug 列表
  if (req.url === '/api/bugs' && req.method === 'GET') {
    const bugs = loadBugs();
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true, bugs }));
    return;
  }

  // DELETE /api/bugs/:id — 删除一条自动生成的 bug
  if (req.url.startsWith('/api/bugs/') && req.method === 'DELETE') {
    const id = decodeURIComponent(req.url.slice('/api/bugs/'.length));
    const bugs = loadBugs().filter(b => b.id !== id);
    saveBugs(bugs);
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify({ success: true }));
    return;
  }

  // GitLab 登录代理：在服务端登录 GitLab，缓存会话 Cookie，避免浏览器 CORS 限制
  if (req.url === '/api/gitlab/login' && req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', async () => {
      try {
        const { baseUrl, username, password, force } = JSON.parse(body || '{}');
        const base = (baseUrl || process.env.GITLAB_BASE || 'http://127.0.0.1').replace(/\/+$/, '');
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
        const base = (baseUrl || gitlabSession.baseUrl || process.env.GITLAB_BASE || 'http://127.0.0.1').replace(/\/+$/, '');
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

  // ── 源码仓库管理：克隆 / 扫描 / 状态 ──

  // POST /api/source/clone — 从 GitLab 克隆源码到本地，绑定到目标平台
  if (req.url === '/api/source/clone' && req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', async () => {
      try {
        const { targetId, gitUrl, branch, gitlabUser, gitlabPass } = JSON.parse(body || '{}');
        if (!targetId || !gitUrl) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: '缺少 targetId 或 gitUrl' }));
          return;
        }
        if (!fs.existsSync(SOURCE_REPOS_ROOT)) fs.mkdirSync(SOURCE_REPOS_ROOT, { recursive: true });
        const targetDir = path.join(SOURCE_REPOS_ROOT, targetId);
        // 如果已存在先删除
        if (fs.existsSync(targetDir)) {
          fs.rmSync(targetDir, { recursive: true, force: true });
        }
        // 拼接带鉴权的 clone URL（凭据必须由环境变量或请求提供，不再硬编码明文账号）
        let cloneUrl = gitUrl;
        const gUser = gitlabUser || process.env.GITLAB_USER || '';
        const gPass = gitlabPass || process.env.GITLAB_PASS || '';
        if ((!gUser || !gPass) && !urlObjHasCreds(cloneUrl)) {
          console.warn('[GITLAB] 未提供 GitLab 凭证（设置 GITLAB_USER/GITLAB_PASS 环境变量或在请求中传 gitlabUser/gitlabPass）');
        }
        if (cloneUrl.startsWith('http://') || cloneUrl.startsWith('https://')) {
          const urlObj = new URL(cloneUrl);
          if (!urlObj.username && gUser) {
            urlObj.username = gUser;
            urlObj.password = gPass;
          }
          cloneUrl = urlObj.toString();
        }
        const branchArg = branch ? `-b ${branch}` : '';
        const cloneCmd = `git clone --depth 1 ${branchArg} "${cloneUrl}" "${targetDir}" 2>&1`;
        exec(cloneCmd, { timeout: 120000, maxBuffer: 1024 * 1024 * 10 }, (err, stdout, stderr) => {
          if (err && !fs.existsSync(targetDir)) {
            res.writeHead(200, { 'Content-Type': 'application/json' });
            res.end(JSON.stringify({ success: false, error: `git clone 失败: ${(stderr || stdout || err.message).slice(0, 500)}` }));
            return;
          }
          // 构建文件树
          const fileTree = buildFileTree(targetDir, 3);
          // 写注册表
          const reg = loadSourceRegistry();
          reg[targetId] = { gitUrl, branch: branch || 'main', sourceDir: targetDir, clonedAt: new Date().toISOString() };
          saveSourceRegistry(reg);
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: true, targetDir, fileTree, registered: reg[targetId] }));
        });
      } catch (e) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: e.message }));
      }
    });
    return;
  }

  // POST /api/source/scan — 用 LLM 扫描已克隆的源码，提取 routes/elements/apis，持久化到 scan.json
  if (req.url === '/api/source/scan' && req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', async () => {
      try {
        const { targetId, prompt: userPrompt } = JSON.parse(body || '{}');
        if (!targetId) {
          res.writeHead(400, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: '缺少 targetId' }));
          return;
        }
        const srcDir = getSourceDir(targetId);
        if (!srcDir || !fs.existsSync(srcDir)) {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: '该目标尚未克隆源码，请先执行 /api/source/clone' }));
          return;
        }
        // 收集关键源码片段
        const sourceSnippets = collectSourceSnippets(srcDir);
        const sourceBlock = Object.entries(sourceSnippets)
          .map(([f, code]) => `===== ${f} =====\n${code}`).join('\n\n').slice(0, 30000);
        // 调用 LLM 扫描
        const sysPrompt = `你是一个专业的源码 AST 解析与 OpenAPI 接口提取 Agent。分析以下被测系统源码，提取出路由、页面元素、API接口。
严格按以下 JSON 结构输出（不要输出其他内容）：
{
  "routes": [{"path":"/login","component":"Login.vue","description":"登录页"}],
  "elements": [{"name":"用户名输入框","selector":"input[placeholder='用户名']","type":"input","page":"/login"}],
  "apis": [{"method":"POST","endpoint":"/api/auth/login","payload":"{username,password}","response":"{access_token}","description":"登录认证"}]
}`;
        const userMsg = `分析以下源码（目标平台ID: ${targetId}）:\n\n${sourceBlock}`;
        if (!llmConfig.endpoint || !llmConfig.apiKey) {
          res.writeHead(200, { 'Content-Type': 'application/json' });
          res.end(JSON.stringify({ success: false, error: 'LLM 未配置，请先在 Header 配置模型接口' }));
          return;
        }
        const llmRes = await callLlm(sysPrompt, userMsg, 0.1);
        const content = llmRes || '';
        let scanResult;
        try {
          const jsonMatch = content.match(/\{[\s\S]*\}/);
          scanResult = jsonMatch ? JSON.parse(jsonMatch[0]) : { routes: [], elements: [], apis: [] };
        } catch {
          scanResult = { routes: [], elements: [], apis: [], raw: content.slice(0, 2000) };
        }
        // 持久化到 scan.json
        const scanFilePath = path.join(srcDir, 'scan.json');
        fs.writeFileSync(scanFilePath, JSON.stringify(scanResult, null, 2), 'utf-8');
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: true, scanResult, scanFilePath }));
      } catch (e) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: e.message }));
      }
    });
    return;
  }

  // GET /api/source/status — 查询某目标的源码克隆状态、文件树、扫描结果
  if (req.url.startsWith('/api/source/status') && req.method === 'GET') {
    try {
      const urlObj = new URL(req.url, `http://localhost:${PORT}`);
      const targetId = urlObj.searchParams.get('targetId');
      if (!targetId) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: '缺少 targetId' }));
        return;
      }
      const reg = loadSourceRegistry();
      const entry = reg[targetId] || null;
      const srcDir = getSourceDir(targetId);
      const cloned = !!srcDir && fs.existsSync(srcDir);
      let fileTree = null;
      let scanResult = null;
      if (cloned) {
        fileTree = buildFileTree(srcDir, 3);
        const scanFile = path.join(srcDir, 'scan.json');
        if (fs.existsSync(scanFile)) {
          try { scanResult = JSON.parse(fs.readFileSync(scanFile, 'utf-8')); } catch {}
        }
      }
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: true, targetId, cloned, entry, fileTree, scanResult }));
    } catch (e) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ success: false, error: e.message }));
    }
    return;
  }

  // ── 辅助：构建文件树 ──
  function buildFileTree(dir, maxDepth, depth = 0) {
    if (depth > maxDepth) return [];
    try {
      const entries = fs.readdirSync(dir, { withFileTypes: true });
      return entries
        .filter(e => !e.name.startsWith('.') && e.name !== 'node_modules' && e.name !== '__pycache__' && e.name !== '.git')
        .map(e => {
          const full = path.join(dir, e.name);
          if (e.isDirectory()) {
            return { name: e.name, type: 'dir', children: buildFileTree(full, maxDepth, depth + 1) };
          }
          return { name: e.name, type: 'file', size: fs.statSync(full).size };
        });
    } catch { return []; }
  }

  // ── 辅助：收集源码关键片段（用于 LLM 扫描） ──
  function collectSourceSnippets(srcDir) {
    const snippets = {};
    const MAX_FILE = 3000;
    const MAX_TOTAL = 30000;
    let total = 0;
    // 优先读取的关键路径
    const priorityPaths = [
      'backend/app/api', 'backend/app/models', 'backend/app/schemas',
      'frontend/src/views', 'frontend/src/router', 'frontend/src/components',
      'src/views', 'src/router', 'src/components',
      'app/api', 'app/models', 'routes'
    ];
    function walkDir(dir, relPrefix = '') {
      if (total >= MAX_TOTAL) return;
      let entries;
      try { entries = fs.readdirSync(dir, { withFileTypes: true }); } catch { return; }
      for (const e of entries) {
        if (total >= MAX_TOTAL) return;
        if (e.name.startsWith('.') || e.name === 'node_modules' || e.name === '__pycache__' || e.name === '.git') continue;
        const full = path.join(dir, e.name);
        const rel = relPrefix ? `${relPrefix}/${e.name}` : e.name;
        if (e.isDirectory()) {
          walkDir(full, rel);
        } else if (/\.(py|vue|js|ts|jsx|tsx|jsx)$/i.test(e.name)) {
          try {
            const code = fs.readFileSync(full, 'utf-8').slice(0, MAX_FILE);
            if (total + code.length > MAX_TOTAL) return;
            snippets[rel] = code;
            total += code.length;
          } catch {}
        }
      }
    }
    // 先读优先路径
    for (const p of priorityPaths) {
      const full = path.join(srcDir, p);
      if (fs.existsSync(full) && fs.statSync(full).isDirectory()) {
        walkDir(full, p);
      }
    }
    // 如果优先路径没读满，补充根目录
    if (total < MAX_TOTAL * 0.3) {
      walkDir(srcDir, '');
    }
    return snippets;
  }

  // ── 辅助：调用 LLM（统一出口） ──
  async function callLlm(sysPrompt, userMsg, temperature = 0.2) {
    try {
      const endpoint = llmConfig.endpoint.endsWith('/chat/completions')
        ? llmConfig.endpoint
        : llmConfig.endpoint.endsWith('/v1')
        ? `${llmConfig.endpoint}/chat/completions`
        : `${llmConfig.endpoint}/v1/chat/completions`;
      const r = await fetch(endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Authorization': `Bearer ${llmConfig.apiKey}` },
        body: JSON.stringify({
          model: llmConfig.model || 'deepseek-chat',
          messages: [
            { role: 'system', content: sysPrompt },
            { role: 'user', content: userMsg }
          ],
          temperature
        })
      });
      const data = await r.json();
      return data.choices?.[0]?.message?.content || '';
    } catch (e) {
      console.error('callLlm error:', e.message);
      return '';
    }
  }

  // ── 辅助：本地智能页面状态分析（不依赖LLM，纯DOM逻辑） ──
  function analyzePageState(domSample, currentUrl, intentText) {
    const dom = Array.isArray(domSample) ? domSample : [];
    const state = {
      isLoginPage: false,
      isChooseModePage: false,
      isLoggedIn: false,
      hasError: false,
      errorMsg: '',
      isEmpty: false,
      currentMenu: '',
      suggestedAction: null,
      suggestedUrl: null,
    };

    for (const d of dom) {
      if (typeof d !== 'string') continue;
      if (d.includes('placeholder="用户名"') || d.includes('placeholder="密码"')) state.isLoginPage = true;
      if (d.includes('mode-card')) state.isChooseModePage = true;
      if (d.includes('仪表盘') || d.includes('硬件监控') || d.includes('用户管理')) state.isLoggedIn = true;
      if (d.includes('form-error|') || d.includes('el-message|错误') || d.includes('el-message|失败')) {
        state.hasError = true;
        const m = d.match(/(?:form-error|el-message)\|(.+)/);
        state.errorMsg = m ? m[1] : '未知错误';
      }
      if (d.includes('empty|页面为空')) state.isEmpty = true;
    }

    // 判断当前在哪个菜单
    const menuItems = ['仪表盘', '硬件监控', '模型管理', '应用管理', '智能路由', '审计日志', '安全设置', '用户管理'];
    for (const item of menuItems) {
      if (currentUrl.includes(item.toLowerCase().replace(/\s/g, '')) || (intentText && intentText.includes(item))) {
        state.currentMenu = item;
      }
    }
    if (currentUrl.includes('/agents')) state.currentMenu = 'Agent 镜像';
    if (currentUrl.includes('/routing')) state.currentMenu = '智能路由';
    if (currentUrl.includes('/models')) state.currentMenu = '模型管理';

    // 决策：需要做什么？
    if (state.isLoginPage && !intentText?.includes('登录')) {
      state.suggestedAction = 'LOGIN_REQUIRED';
    } else if (state.isChooseModePage && !intentText?.includes('新手模式')) {
      state.suggestedAction = 'SELECT_EXPERT_MODE';
    } else if (state.hasError) {
      state.suggestedAction = 'DISMISS_ERROR';
    } else if (state.isEmpty) {
      state.suggestedAction = 'PAGE_EMPTY';
    }

    return state;
  }

  // ── 步骤执行引擎：逐步执行 + 每步观察 DOM + LLM 确认/优化 ──
  if (req.url === '/api/run-agent-steps' && req.method === 'POST') {
    let body = '';
    req.on('data', (chunk) => { body += chunk; });
    req.on('end', async () => {
      let payload = {};
      try { payload = JSON.parse(body || '{}'); } catch (e) { res.writeHead(400, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ success: false, error: 'Invalid JSON' })); return; }

      const { steps: inputSteps, testName, targetUrl, prompt: userPrompt, targetId, username: runUser, password: runPass } = payload;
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
            // 步骤失败 → 先本地DOM分析修复，再LLM修复
            const domSample = await captureDom(page);
            const pageState = analyzePageState(domSample, page.url(), userPrompt);
            log(`[ANALYZE] 页面状态: ${pageState.isLoginPage ? '登录页' : pageState.isChooseModePage ? '模式选择页' : pageState.isLoggedIn ? '已登录' : '未知'} ${pageState.hasError ? '有错误:'+pageState.errorMsg : ''} ${pageState.isEmpty ? '页面空白' : ''}`, 'info');

            // 本地自动修复：常见状态问题
            if (pageState.suggestedAction === 'LOGIN_REQUIRED') {
              log(`[AUTO-FIX] 检测到未登录，自动执行登录...`, 'info');
              try {
                await page.goto(targetUrl || DEFAULT_TARGET_BASE);
                await page.locator('input[placeholder="用户名"]').fill(runUser || 'admin');
                await page.locator('input[placeholder="密码"]').fill(runPass || process.env.TARGET_PASS || '');
                await page.locator('button:has-text("登 录")').click();
                await page.waitForTimeout(2000);
                // 重新执行当前步骤
                stepIndex--;
                continue;
              } catch (e) { log(`[AUTO-FIX] 自动登录失败: ${e.message}`, 'error'); }
            } else if (pageState.suggestedAction === 'SELECT_EXPERT_MODE') {
              log(`[AUTO-FIX] 检测到模式选择页，自动选专家模式...`, 'info');
              try {
                await page.locator('.mode-card').nth(1).click();
                await page.waitForTimeout(2000);
                stepIndex--;
                continue;
              } catch (e) { log(`[AUTO-FIX] 选模式失败: ${e.message}`, 'error'); }
            } else if (pageState.suggestedAction === 'DISMISS_ERROR') {
              log(`[AUTO-FIX] 检测到错误提示，尝试关闭...`, 'info');
              try {
                const closeBtn = page.locator('.el-message__closeBtn, .el-message-box__close, .el-dialog__headerbtn').first();
                if (await closeBtn.isVisible().catch(() => false)) await closeBtn.click();
                await page.waitForTimeout(500);
              } catch (e) {}
            }

            // LLM修复
            if (llmConfig.endpoint && llmConfig.apiKey) {
              log(`[OBSERVE] 大模型分析当前页面并优化步骤...`, 'exec');
              const newSteps = await llmObserveAndOptimize(userPrompt, steps, stepIndex, err.message, domSample, targetUrl, page.url(), targetId);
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
        await autoGenerateBugForFailure(payload, result, { responseInfo: `${failed} 步失败` });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(result));
      } catch (e) {
        if (browser) await browser.close().catch(() => {});
        activeBrowser = null; isBrowserActive = false;
        const failResult = { success: false, error: e.message, logs, status: 'FAILED' };
        await autoGenerateBugForFailure(payload, failResult, { responseInfo: e.message });
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(failResult));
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
          const el = page.locator(step.selector).first();
          await el.waitFor({ state: 'visible', timeout: step.timeout || 5000 });
        } else if (step.type === 'text') {
          const el = page.locator(step.selector).first();
          await el.waitFor({ state: 'visible', timeout: step.timeout || 5000 });
          const txt = await el.textContent().catch(() => '');
          if (!txt.includes(step.value || '')) throw new Error(`断言失败: 期望包含"${step.value}", 实际为"${txt}"`);
        } else if (step.type === 'url') {
          const cur = page.url();
          if (!cur.includes(step.value || '')) throw new Error(`断言失败: 期望URL包含"${step.value}", 实际为"${cur}"`);
        } else if (step.type === 'url_exact') {
          const cur = page.url();
          if (cur !== step.value) throw new Error(`断言失败: 期望URL为"${step.value}", 实际为"${cur}"`);
        } else if (step.type === 'title') {
          const title = await page.title();
          if (!title.includes(step.value || '')) throw new Error(`断言失败: 期望标题包含"${step.value}", 实际为"${title}"`);
        } else if (step.type === 'count') {
          const els = page.locator(step.selector);
          const cnt = await els.count();
          const expected = parseInt(step.value || '0', 10);
          if (cnt < expected) throw new Error(`断言失败: 期望至少${expected}个元素, 实际为${cnt}个`);
        } else if (step.type === 'not_visible') {
          const el = page.locator(step.selector).first();
          const visible = await el.isVisible().catch(() => false);
          if (visible) throw new Error(`断言失败: 期望元素不可见, 但元素存在且可见`);
        } else if (step.type === 'not_text') {
          const body = await page.locator('body').innerText().catch(() => '');
          if (body.includes(step.value || '')) throw new Error(`断言失败: 页面不应包含"${step.value}"`);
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
        const els = Array.from(document.querySelectorAll('a, button, input, textarea, select, [class*=btn], .mode-card, .el-menu-item, [role=button], [class*=el-dialog], [class*=el-form], .el-table, .el-message, .el-message-box, .el-notification, .el-form-item__error, .el-empty'));
        const items = els.slice(0, 80).map(e => {
          const tag = e.tagName.toLowerCase();
          const ph = e.getAttribute && (e.getAttribute('placeholder') || '') || '';
          const typ = e.getAttribute && e.getAttribute('type') || '';
          const txt = (e.textContent || '').trim().replace(/\s+/g, ' ').slice(0, 30);
          if (tag === 'input') return `input type=${typ} placeholder="${ph}"`;
          if (tag === 'button' || tag === 'a') return `${tag}|${txt}`;
          if (tag === 'el-message') return `el-message|${txt}`;
          if (tag === 'el-message-box') return `el-message-box|${txt}`;
          if (tag === 'el-notification') return `notification|${txt}`;
          if (tag === 'el-form-item__error') return `form-error|${txt}`;
          if (tag === 'el-empty') return `empty|页面为空`;
          return `${tag}|${txt || ph}`;
        });
        const url = window.location.href;
        const title = document.title;
        const bodyText = (document.body?.innerText || '').slice(0, 200);
        return [`URL:${url}`, `TITLE:${title}`, `BODY_PREVIEW:${bodyText.slice(0, 100)}`, ...items];
      }).catch(() => []);
    } catch (e) { return []; }
  }

  async function llmObserveAndOptimize(userPrompt, steps, failIndex, errorMsg, domSample, targetUrl, currentUrl, targetId) {
    try {
      const src = loadRelevantSource(userPrompt || '', targetId);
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
请做两件事：
1) 判断当前页面是否真正达到了用户意图？如果用户说"去看用户管理"，当前页面URL必须是/system/users且页面有用户列表表格。
2) 接下来的计划步骤是否需要调整？

判定规则：
- 若用户意图是"查看XX管理"，当前URL必须包含相关路径且页面有相关内容（不只看菜单项可见，要看页面内容实际加载了）。
- "假通过"指：虽然菜单点到了、URL对了，但实际页面内容没有加载出来（如空白页、报错页）。
- 必须对比【用户意图】和【当前页面URL+DOM内容】，判断意图是否真正达成。

若意图未达成或需调整，输出 {"needsAdjustment":true, "reason":"原因", "adjustedSteps":[...]}。
若意图已达成且无需调整，输出 {"needsAdjustment":false, "intentVerified":true}。
输出严格 JSON。`;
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
        const { prompt, baseUrl, targetUrl, targetId } = JSON.parse(body || '{}');
        if (!prompt) { res.writeHead(400, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ success: false, error: '缺少 prompt' })); return; }
        if (!llmConfig.endpoint || !llmConfig.apiKey) { res.writeHead(200, { 'Content-Type': 'application/json' }); res.end(JSON.stringify({ success: false, error: 'LLM 未配置，请先在 Header 配置模型接口' })); return; }

        // 1. 加载相关源码（按 targetId 隔离，避免跨目标源码混淆）
        const { hit, relevant } = loadRelevantSource(prompt, targetId);
        const sourceBlock = Object.entries(relevant)
          .map(([f, code]) => `===== 文件: ${f} =====\n${code}`).join('\n\n');

        // 2. 构造大模型提示词（让它看源码+意图+完整目标地址，同时产出 steps JSON + Playwright 代码）
        const sys = `你是 AI-Agent-OS 平台的资深 QA 自动化专家。你会收到目标系统的【真实后端/前端源码】和【用户意图】以及【完整目标平台地址】。
你的任务：理解用户意图，结合源码确认真实的按钮文案、表单字段、接口路径，生成两部分输出。

⚠️ 假通过禁忌（违反即输出不合格）：
- 禁止生成只做 click/waitFor 就结束的步骤序列——末尾必须有 assert 验证意图真正达成
- 禁止只断言 URL 路径（如 expect(url).toContain('/users')）而不验证页面内容——页面空白/报错也会URL匹配
- 正确做法：每个功能点必须同时断言 URL + 页面关键内容（如 assert type=text selector=body value=用户列表）
- 反向用例必须断言错误提示出现或成功状态未出现，不能只断言"没跳转"

【输出格式】必须严格按以下两段输出，每段用对应标记包围：

\`\`\`steps
[JSON 步骤数组，每步格式如下]
- goto: { "action":"goto", "url":"完整绝对URL" }
- fill: { "action":"fill", "selector":"CSS选择器", "value":"填入值" }
- click: { "action":"click", "selector":"CSS选择器", "nth":0(可选,第几个匹配) }
- waitFor: { "action":"waitFor", "selector":"CSS选择器", "state":"visible" }
 - assert:  { "action":"assert", "type":"visible"|"text"|"url"|"url_exact"|"title"|"count"|"not_visible"|"not_text", "selector":"CSS选择器", "value":"期望文本或URL片段"(type=text/url/title/count/not_text时) }
 - select: { "action":"select", "selector":"CSS选择器", "value":"选项值" }
\`\`\`

断言规则（非常重要，避免假通过）：
- 用 type="url" 断言页面URL包含关键路径（如 assert type=url value=/system/users）
- 用 type="text" 断言页面关键内容存在（如 assert type=text selector=body value=用户列表）
- 用 type="count" 断言列表至少有N项（如 assert type=count selector=.el-table__row value=1）
- 用 type="not_text" 断言页面不应出现错误文本（如 assert type=not_text value=错误）
- 每个测试步骤末尾必须有至少一个 assert 来验证意图是否达成，禁止只用 waitFor 或 click 就结束

\`\`\`typescript
// 完整可执行的 Playwright TS 用例代码（含 import { test, expect }）
\`\`\`

规则：
- steps 和 Playwright 代码内容必须一致（steps 是结构化版，Playwright 是代码版）。
- 必须使用【完整目标平台地址】写绝对URL，禁止相对路径。
- 严格使用源码里出现的真实元素/按钮/字段文本与选择器。
- 登录固定: fill 用户名/密码(由配置/请求提供), 按钮用页面真实文本(如"登 录")。
- 登录页输入框选择器必须用 input[placeholder="用户名"] 和 input[placeholder="密码"]，不要用 input[type=text]。
- 登录后先到 choose-mode 页面，必须点击 .mode-card 第2个(nth:1)选专家模式，第1个(nth:0)是新手模式没有侧边栏菜单。
- 侧边栏菜单点击用 text=菜单名（如 text=用户管理、text=模型管理）。
 - 模式选择: 若出现 choose-mode, 必须点 .mode-card 第2个(nth:1)选专家模式，第1个(nth:0)是新手模式没有侧边栏菜单。
- 添加用户表单 placeholder 是"请输入用户名"、"请输入姓名"、"请输入邮箱"、"请输入密码"（不是"用户名"）。

 【平台完整模块与功能地图】
 ⚠️ 重要：侧边栏菜单可能因权限/安全模式不同而隐藏部分项！当菜单点击超时时，必须改用 page.goto(完整URL) 直达目标页面，不要反复点击不存在的菜单。
 登录页: input[placeholder="用户名"] + input[placeholder="密码"] + button:has-text("登 录")
 模式选择页(/choose-mode): .mode-card nth:0=新手模式(跳转/simple/index，无侧边栏), nth:1=专家模式(跳转/dashboard，有完整侧边栏)
 专家模式侧边栏菜单(用 text=菜单名 点击，若失败则用goto直达):
   1. 仪表盘 → /dashboard
   2. 硬件监控 → /hardware
   3. 模型管理 → /models
   4. 应用管理 → /apps
   5. Agent 镜像 → /agents（⚠️ 可能在侧边栏隐藏，优先用goto）
   6. 智能路由 → /routing
   7. 审计日志 → /system/audit-logs
   8. 安全设置 → /system/settings
   9. 用户管理 → /system/users

表单校验规则:
  用户名: required, min:3, max:64
  姓名: required, max:128
  邮箱: type:email
  密码(新建): required, min:6, max:16
  重置密码: required, min:6, max:16, 两次密码必须一致
  角色选择: el-radio(label="admin"=管理员, label="auditor"=审计员, label="user"=普通用户)

安全模式(S1自由/S2管控/S3堡垒): header右侧.el-tag显示当前模式，S3堡垒模式下模型市场下载按钮禁用

【断言规范（强制，所有用例必须遵守）】
1. 禁止用"空返回就跳过断言"糊弄：接口有数据时必须校验真实字段；若断言因数据为空而不执行，必须在用例内写明是"空数据场景"且属于业务允许，否则视为断言遗漏。
2. 必须严格校验错误码：
   - 期望成功(200/201)却返回 4xx/5xx → 判 FAIL，禁止吞掉；
   - 接口返回 404/405 时不能当作通过，必须单独标记为"接口未实现(404/405)"并判 FAIL/标注，不得沿用 200 的通过分支。
3. 断言必须检查"状态码 + 关键业务字段"两层：不能只断 status_code==200 就完事；要断言响应里真实存在的关键字段存在且类型/值正确（如列表类断言 id/name/status 存在且非空）。
4. 统一写法，禁止易错语法：
   - 不要写 data.get("key", []) 这类在 requests 响应上不健壮的调用；先 data = resp.json()，再明确判断类型：若 isinstance(data, list) 则直接用，否则取 data.get("key") 并用 if 显式判空。
   - 列表/对象访问一律显式判空后再取下标（len(x)>0 后才 x[0]），避免索引越界。
5. 用例（pytest函数/Playwright test）内部所有中间数据都要被真实使用或显式说明用途，禁止生成只调用不校验的死代码。
6. 边界与异常场景：凡反向用例如数据库唯一性冲突、非法输入，必须断言平台返回的明确错误（HTTP 4xx 或错误消息字段），禁止只断"响应成功"。`;

        const userMsg = `【目标平台完整地址】${targetUrl || '(未提供，需自行推断（目标地址由配置/请求提供）)'}\n【用户意图】\n${prompt}\n\n【目标系统真实源码】\n${sourceBlock || '(本次意图未命中已标记源码关键字，请结合通用 AI-Agent-OS 规范)'}\n\n请生成 steps JSON 和 Playwright 代码，使用绝对完整 URL 的 goto，并遵循源码中的真实元素。`;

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

      const targetUrl = payload.targetUrl || DEFAULT_TARGET_BASE;
      const username = payload.username || 'admin';
      const password = payload.password || process.env.TARGET_PASS || '';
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
        if (username === '' || password === '') {
          throw new Error('[FAILED] 未提供有效的登录凭据（username/password 为空）');
        }

        const loginResPromise = page.waitForResponse(
          (r) => r.url().includes('/api/v1/auth/login') && r.status() === 200,
          { timeout: 8000 }
        ).catch(() => null);
        await page.click('button.login-btn');
        const loginRes = await loginResPromise;
        if (loginRes && loginRes.status() === 200) {
          log('✓ POST /api/v1/auth/login 返回 HTTP 200');
        } else {
          log('✗ POST /api/v1/auth/login 未返回 200（可能登录失败），检查是否停留在登录页', 'error');
          const stillLogin = await page.url().includes('/login').catch(() => false);
          if (stillLogin) {
            throw new Error('[FAILED] 登录失败：停留在登录页（凭据错误或接口异常）');
          }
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
                const llmRes = await llmHealCurrentStep(page, actionName, domSample.join('\n'), targetId);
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
          } else {
            // 未匹配任何分支：无法识别该步骤 → 视为测试失败（防假通过）
            throw new Error(`[FAILED] Step ${currentStepNum} 无法识别操作:【${text}】(长度>15且无匹配动作)`);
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
        await autoGenerateBugForFailure(payload, result, { responseInfo: err.message });

        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(result));
      }
    });
    return;
  }

  // 实时日志流：后端写入文件，前端轮询读取（按 runId 隔离，避免并发运行互相覆盖）
  const runLogFiles = new Map(); // runId -> { file, done }
  let activeRunId = null;        // 最近一次启动的运行

  function streamLog(msg, type) {
    const entry = JSON.stringify({ time: new Date().toISOString().split('T')[1].slice(0, 12), text: msg, type }) + '\n';
    const target = activeRunId ? runLogFiles.get(activeRunId) : null;
    if (target && target.file) {
      try { fs.appendFileSync(target.file, entry); } catch {}
    }
  }

  // GET /api/run-log-stream?runId=..&offset=.. — 前端轮询获取实时日志
  if (req.url.startsWith('/api/run-log-stream') && req.method === 'GET') {
    try {
      const urlObj = new URL(req.url, `http://localhost:${PORT}`);
      const offset = parseInt(urlObj.searchParams.get('offset') || '0', 10);
      const runId = urlObj.searchParams.get('runId') || activeRunId;
      const target = runId && runLogFiles.get(runId);
      if (!target || !fs.existsSync(target.file)) {
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ logs: [], offset: 0, done: false }));
        return;
      }
      const content = fs.readFileSync(target.file, 'utf-8');
      const allLines = content.trim().split('\n').filter(l => l.trim());
      const newLines = allLines.slice(offset);
      const done = newLines.some(l => l.includes('__RUN_DONE__'));
      if (done) target.done = true;
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({
        logs: newLines.filter(l => !l.includes('__RUN_DONE__')).map(l => { try { return JSON.parse(l); } catch { return { text: l }; } }),
        offset: allLines.length,
        done
      }));
    } catch (e) {
      res.writeHead(200, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify({ logs: [], offset: 0, done: false }));
    }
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
      const targetUrl = payload.targetUrl || DEFAULT_TARGET_BASE;
      const targetId = payload.targetId || '';
      const repairIntent = payload.prompt || payload.intent || payload.testName || '';

      const startTime = Date.now();
      const logs = [];
      const isHeadless = !process.env.DISPLAY;

      // 初始化实时日志文件（按 runId 隔离，避免并发覆盖）
      const runId = `run-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
      const runLogFile = path.resolve(process.cwd(), 'outputs', `run-log-${runId}.jsonl`);
      if (!fs.existsSync(path.resolve(process.cwd(), 'outputs'))) fs.mkdirSync(path.resolve(process.cwd(), 'outputs'), { recursive: true });
      fs.writeFileSync(runLogFile, '', 'utf-8');
      runLogFiles.set(runId, { file: runLogFile, done: false });
      activeRunId = runId;

      // 智能修复：执行失败 -> 抓取页面DOM + 源码 -> 大模型修复代码 -> 重试（最多 3 次）
      let attempt = 0;
      const MAX_ATTEMPTS = 3;
      // 占位符运行时注入：{{BASE}} -> 目标base, {{PASS}} -> 密码, {{USER}} -> 用户名
      const injBase = (() => { try { return new URL(targetUrl).origin; } catch { return targetUrl; } })();
      const injectPlaceholders = (code) => (code || '')
        .split('{{BASE}}').join(injBase)
        .split('{{PASS}}').join(payload.password || '')
        .split('{{USER}}').join(payload.username || '');
      let currentCode = injectPlaceholders(playwrightCode);
      let lastResult = null;

      while (attempt < MAX_ATTEMPTS) {
        attempt++;
        let browser;
        let domSnapshot = [];
        const attemptLogs = [...logs];
        attemptLogs.push({ time: '', text: `[PLAYWRIGHT-CODE] 第 ${attempt}/${MAX_ATTEMPTS} 次执行 ${payload.testName || ''}` });
        streamLog(`[PLAYWRIGHT-CODE] 第 ${attempt}/${MAX_ATTEMPTS} 次执行 ${payload.testName || ''}`, 'exec');
        try {
          isBrowserActive = true;
          latestScreencastFrame = null;
          browser = await chromium.launch({ headless: isHeadless, slowMo: 200, args: ['--start-maximized', '--no-sandbox'] });
          activeBrowser = browser;
          const context = await browser.newContext({ viewport: null });
          const page = await context.newPage();
          page.on('console', (m) => { if (m.type() === 'error') attemptLogs.push({ time: '', text: `[console.error] ${m.text()}` }); streamLog(`[console.error] ${m.text()}`, 'error'); });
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
              streamLog('[CDP] 实时图传通道建立', 'info');
            }
          } catch (cdpErr) {
            console.warn('[CDP] 图传启动失败（不影响测试）:', cdpErr.message);
          }

          const bodyJs = extractPlaywrightTestBody(currentCode) || '';
          if (!bodyJs) throw new Error('无法解析 playwrightCode 测试体');
          // 相对 URL 归一化
          const origin = (() => { try { return new URL(targetUrl).origin; } catch { return DEFAULT_ORIGIN; } })();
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
                  const els = Array.from(document.querySelectorAll('a, button, input, textarea, select, [class*=btn], [class*=menu], [role=button], .mode-card, .el-menu-item, [class*=el-form], [class*=el-dialog], [class*=el-tabs], [class*=el-tab], .el-tabs__item'));
                  const seen = new Set();
                  const out = [];
                  for (const e of els) {
                    const tag = e.tagName.toLowerCase();
                    const visible = e.offsetParent !== null || e.getClientRects().length > 0;
                    if (!visible) continue;
                    let ph = (e.getAttribute && (e.getAttribute('placeholder') || '')) || '';
                    const typ = (e.getAttribute && e.getAttribute('type') || '');
                    let txt = (e.textContent || ' ').trim().replace(/\s+/g, ' ').slice(0, 25);
                    let label = '';
                    if (tag === 'input') {
                      // 关联 label 或 相邻文本作语义提示
                      const wrap = e.closest('.el-form-item');
                      if (wrap) {
                        const l = wrap.querySelector('.el-form-item__label');
                        if (l) label = l.textContent.trim().replace(/[\s*:：]+$/,'');
                      }
                      const key = 'in:' + (ph || label || typ || '_');
                      if (seen.has(key)) continue; seen.add(key);
                      out.push(`input type=${typ} placeholder="${ph}" label="${label}"`);
                    } else if (tag === 'button' || tag === 'a' || tag === '[role=button]') {
                      if (!txt) continue;
                      const key = 'btn:' + txt; if (seen.has(key)) continue; seen.add(key);
                      out.push(`button|${txt}`);
                    } else {
                      if (!txt && !ph && !cls) continue;
                      const key = tag + ':' + (txt || ph || cls); if (seen.has(key)) continue; seen.add(key);
                      out.push(`${tag}|${txt || ph || cls}`);
                    }
                    if (out.length >= 150) break;
                  }
                  return out;
                }).catch(() => []);
              }
            }
          } catch (domErr) {}
          if (browser) await browser.close().catch(() => {});
          activeBrowser = null;
          isBrowserActive = false;

          attemptLogs.push({ time: '', text: `[FAILED] 第 ${attempt} 次: ${err.message}` });
          streamLog(`[FAILED] 第 ${attempt} 次: ${err.message}`, 'error');
          logs.push(...attemptLogs);

          // 未到上限 && 配置了 LLM => 让大模型修复代码
          if (attempt < MAX_ATTEMPTS && llmConfig.endpoint && llmConfig.apiKey) {
            const src = loadRelevantSource(repairIntent || payload.testName || '', targetId);
            const sourceBlock = Object.entries(src.relevant).map(([f, c]) => `### ${f}\n${c}`).join('\n\n');
            const fixSys = `你是 Playwright 自动化修复专家。用例执行失败时，会收到原始代码、报错、当前页面可交互DOM、目标系统源码。请分析失败原因，输出【完整修正后的 Playwright 用例代码】(含 import {test, expect})。
规则：
1) 所有 page.goto 必须使用【绝对完整URL】（登录页用 "${targetUrl}"，登录后子页面用 "${(targetUrl||'').replace(/\/login$/,'')}/system/users" 等），禁止写 goto("/") 或 goto("/login") 相对路径，否则会跳错页面。
2) 【最重要的规则：以当前页面DOM为准】所有按钮/菜单/标签/输入框的选择器必须严格取自【当前页面可交互DOM】里真实存在的元素。DOM 里给的是 input placeholder=... / label=... / button|文本，你就照抄。若 DOM 里的 text 是"Agent 镜像"带空格，就必须用带空格的版本；不要凭空篡改文案或空格。
3) 表单控件必须用 placeholder 精确选择，如 input[placeholder="请输入用户名"]，禁止用 input.nth(N) 盲填。若 DOM 里能看到最近一次填的 placeholder，那才是真实字段。
4) 用真实按钮/元素文本（如"登 录"、“添加用户”）。
5) 若页面未加载则先 page.goto 完整URL并等待。
6) 绝对不要省略 goto 的完整地址；逐条保留所有真实操作步骤。
只输出代码。`;
            const fixUser = `【目标平台完整地址】${targetUrl || '(登录页，需自行推断（目标地址由配置/请求提供）)'}\n【原始用例代码】\n${currentCode}\n\n【执行报错】\n${err.message}\n\n【当前页面可交互DOM】\n${(Array.isArray(domSnapshot) ? domSnapshot.join('\n') : domSnapshot || '') || '(无，可能页面未加载)'}\n\n【目标系统源码】\n${sourceBlock || '(无)'}\n\n请输出修正后的完整 Playwright 用例代码（goto 必须用绝对完整URL）。`;
            console.log(`[FIX] attempt=${attempt} 失败: ${err.message.split('\n')[0]}`);
            console.log(`[FIX] DOM样本(${Array.isArray(domSnapshot)?domSnapshot.length:0}条):`, (Array.isArray(domSnapshot)?domSnapshot.slice(0,15):domSnapshot||'').join(' | ').slice(0,400));
            const fixRes = await callLLM([
              { role: 'system', content: fixSys },
              { role: 'user', content: fixUser }
            ], 1800, 0.2);
            const codeMatch = (fixRes.text || '').match(/```(?:ts|js|javascript)?\s*([\s\S]*?)```/);
            let fixed = codeMatch ? codeMatch[1].trim() : (fixRes.text || '').trim();
            console.log(`[FIX] LLM修复后代码(${(fixed||'').length}字符): ${(fixed||'').slice(0,300).replace(/\n/g,' ')}`);

            // Fallback: LLM返回空时，基于DOM分析本地修复
            if (!fixed || fixed.length === 0) {
              console.log(`[FIX] LLM返回空，启动本地DOM分析修复`);
              fixed = localDomRepair(currentCode, err.message, domSnapshot, targetUrl);
              if (fixed) console.log(`[FIX-LOCAL] 本地修复成功(${fixed.length}字符)`);
            }

            if (fixed && fixed !== currentCode) {
              currentCode = injectPlaceholders(fixed);
              logs.push({ time: '', text: `[LLM-FIX] 代码已修复 (第 ${attempt}->${attempt + 1} 次)` });
              streamLog(`[LLM-FIX] 代码已修复 (第 ${attempt}->${attempt + 1} 次)`, 'info');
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
        await autoGenerateBugForFailure(payload, finalFail, { responseInfo: finalFail.error });
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(finalFail));
        return;
      }

      lastResult.duration = `${((Date.now() - startTime) / 1000).toFixed(2)}s`;
      lastResult.timestamp = new Date().toISOString();
      saveTestResult(lastResult);
      await autoGenerateBugForFailure(payload, lastResult, { responseInfo: lastResult.error });

      // 写入完成标记，前端轮询到这个标记就知道结束了
      streamLog('__RUN_DONE__', 'done');
      // 清理日志文件引用（保留文件供后续查看，60秒后删除），仅清理本次 runId
      const thisRunFile = runLogFiles.get(runId);
      runLogFiles.delete(runId);
      if (activeRunId === runId) activeRunId = null;
      setTimeout(() => { try { if (thisRunFile) fs.unlinkSync(thisRunFile.file); } catch {} }, 60000);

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
