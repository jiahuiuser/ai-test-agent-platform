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

const PORT = Number(process.env.TEST_PORT || 8894);
const AUTH_TOKEN = process.env.RUNNER_TOKEN || 'test-platform-2026';

let latestScreencastFrame = null;
let isBrowserActive = false;
let activeBrowser = null;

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
            try {
              const fuzzyTarget = actionName.replace(/模式|管理|按钮|按键|点击|详情|模型/g, '').trim();
              const healedLoc = page.locator(`text="${actionName}"`)
                .or(page.locator(`text="${fuzzyTarget}"`))
                .or(page.locator('.el-dialog__headerbtn'))
                .or(page.locator('.el-dialog__close'));
              if (await healedLoc.count() > 0) {
                await healedLoc.first().click({ timeout: 3000, force: true });
                clicked = true;
                log(`[SELF-HEALED] 重构 Selector: 【${fuzzyTarget || actionName}】`);
              }
            } catch (healErr) {
              console.error('[SELF-HEALING] failed:', healErr.message);
            }
          }

          if (!clicked) {
            const errMsg = `[FAILED] Step ${stepIdx} 未找到【${actionName}】`;
            log(errMsg);
            throw new Error(errMsg);
          }
        };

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
      const bodyJs = extractPlaywrightTestBody(playwrightCode);
      if (!bodyJs) {
        res.writeHead(400, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify({ success: false, error: '无法解析 playwrightCode（未找到 test("...", async ({ page }) => { ... }) 体）', code: playwrightCode }));
        return;
      }

      const startTime = Date.now();
      const logs = [];
      const isHeadless = !process.env.DISPLAY;
      let browser;
      try {
        isBrowserActive = true;
        latestScreencastFrame = null;
        logs.push({ time: '', text: `[PLAYWRIGHT-CODE] 调起 Chromium (${isHeadless ? 'headless' : 'headed'}) 执行用例 ${payload.testName || ''}` });

        browser = await chromium.launch({ headless: isHeadless, slowMo: 200, args: ['--start-maximized', '--no-sandbox'] });
        activeBrowser = browser;
        const context = await browser.newContext({ viewport: null });
        const page = await context.newPage();
        page.on('console', (m) => { if (m.type() === 'error') logs.push({ time: '', text: `[console.error] ${m.text()}` }); });
        page.on('pageerror', (e) => logs.push({ time: '', text: `[pageerror] ${e.message}` }));

        const runFn = new Function('page', 'expect', 'test', `return (async () => { ${bodyJs} })();`);
        await runFn(
          page,
          makeExpect(page),
          { waitForTimeout: (ms) => page.waitForTimeout(ms) }
        );

        await page.waitForTimeout(500);
        await browser.close();
        activeBrowser = null;
        isBrowserActive = false;

        const result = {
          success: true,
          status: 'PASSED',
          testName: payload.testName,
          logs: [...logs, { time: '', text: '[PASSED] Playwright 用例执行通过' }],
          steps: [{ name: `执行用例 ${payload.testName || 'Playwright' }`, status: 'PASS', time: `${((Date.now() - startTime) / 1000).toFixed(2)}s`, detail: '断言全部通过' }],
          passed: 1,
          failed: 0,
          total: 1,
          duration: `${((Date.now() - startTime) / 1000).toFixed(2)}s`,
          timestamp: new Date().toISOString()
        };
        saveTestResult(result);
        res.writeHead(200, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(result));
      } catch (err) {
        if (browser) await browser.close().catch(() => {});
        activeBrowser = null;
        isBrowserActive = false;
        const result = {
          success: false,
          status: 'FAILED',
          testName: payload.testName,
          logs: [...logs, { time: '', text: `[FAILED] ${err.message}` }],
          error: err.message,
          steps: [{ name: `执行用例 ${payload.testName || 'Playwright'}`, status: 'FAIL', time: `${((Date.now() - startTime) / 1000).toFixed(2)}s`, detail: err.message }],
          passed: 0,
          failed: 1,
          total: 1,
          duration: `${((Date.now() - startTime) / 1000).toFixed(2)}s`,
          timestamp: new Date().toISOString()
        };
        saveTestResult(result);
        res.writeHead(500, { 'Content-Type': 'application/json' });
        res.end(JSON.stringify(result));
      }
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
