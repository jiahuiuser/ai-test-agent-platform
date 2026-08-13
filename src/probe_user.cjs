const { chromium } = require('playwright');

(async () => {
  const browser = await chromium.launch({ headless: true });
  const page = await browser.newPage({ viewport: { width: 1600, height: 950 } });

  await page.goto('http://192.168.1.24/login', { waitUntil: 'networkidle', timeout: 25000 });
  await page.waitForTimeout(1000);
  await page.fill('input[placeholder="用户名"]', 'admin');
  await page.fill('input[placeholder="密码"]', 'aoni301189');
  await page.click('button.login-btn');
  await page.waitForURL('**/choose-mode', { timeout: 10000 }).catch(() => {});
  await page.waitForTimeout(2000);
  const cards = await page.$$('.mode-card');
  for (const c of cards) { if ((await c.textContent()).includes('专家模式')) { await c.click(); break; } }
  await page.waitForURL('**/dashboard', { timeout: 15000 }).catch(() => {});
  await page.waitForTimeout(1500);

  // 进入 用户管理
  await page.locator('text=用户管理').first().click({ timeout: 5000 }).catch(async () => {
    // 可能在 安全设置 子菜单下
    await page.locator('text=系统管理').first().click().catch(() => {});
    await page.waitForTimeout(1000);
    await page.locator('text=用户管理').first().click().catch(() => {});
  });
  await page.waitForTimeout(2500);
  console.log('用户管理 URL:', page.url());

  // 列出页面上所有按钮和输入框
  const buttons = await page.$$eval('button', els => els.map(e => (e.textContent || '').trim()).filter(Boolean));
  console.log('所有按钮:', JSON.stringify([...new Set(buttons)]));

  // 列出所有 heading / tab
  const headings = await page.$$eval('[class*=header] *, h1,h2,h3,[class*=title]', els =>
    els.map(e => (e.textContent || '').trim()).filter(t => t && t.length < 30));
  console.log('标题/标签:', JSON.stringify([...new Set(headings)].slice(0, 30)));

  // 找创建/新增按钮的输入
  const createBtn = await page.$$eval('button:has-text("新增"), button:has-text("创建"), button:has-text("新建"), button:has-text("添加")',
    els => els.map(e => (e.textContent || '').trim()));
  console.log('创建类按钮:', JSON.stringify(createBtn));

  await page.screenshot({ path: 'ui-bugs/user_mgmt.png' }).catch(() => {});
  await browser.close();
})().catch(e => console.error('ERR:', e.message.split('\n')[0]));
