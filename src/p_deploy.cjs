const { chromium } = require('playwright');
(async () => {
  const b = await chromium.launch({ headless: true, slowMo: 150 });
  const p = await b.newPage({ viewport: { width: 1600, height: 950 } });
  await p.goto('http://192.168.1.24/login');
  await p.waitForTimeout(2500);
  await p.fill('input[placeholder="用户名"]', 'admin');
  await p.fill('input[placeholder="密码"]', 'aoni301189');
  await p.click('button.login-btn');
  await p.waitForTimeout(3500);
  console.log('登录后 URL:', p.url());
  if (p.url().includes('choose-mode')) {
    await p.locator('.mode-card').filter({ hasText: '专家模式' }).click();
    await p.waitForTimeout(3000);
  }
  console.log('选模式后 URL:', p.url());
  const menuTexts = await p.$$eval('[class*=menu] *, aside *, nav *', els => els.map(e => (e.textContent || '').trim()).filter(t => t && t.length < 12));
  console.log('菜单项:', JSON.stringify([...new Set(menuTexts)].slice(0, 25)));
  const cnt = await p.locator('text=模型管理').count();
  console.log('text=模型管理 count:', cnt);
  if (cnt > 0) { await p.locator('text=模型管理').first().click(); await p.waitForTimeout(2500); console.log('点击后 URL:', p.url()); }
  await b.close();
})().catch(e => console.log('ERR', e.message.split('\n')[0]));
