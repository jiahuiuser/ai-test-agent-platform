const code = `import { test, expect } from "@playwright/test";

test("TC-AIOS-AUTH-001: 用户登录", async ({ page }) => {
  await page.goto("http://192.168.1.24/login", { waitUntil: "networkidle" });
  await page.waitForSelector(".login-card", { timeout: 10000 });
  await page.locator('input[placeholder="用户名"]').fill("admin");
  await page.locator('input[placeholder="密码"]').fill("aoni301189");
  const loginResponse = page.waitForResponse(
    (r) => r.url().includes("/api/v1/auth/login") && r.status() === 200,
    { timeout: 10000 }
  );
  await page.locator("button.login-btn").click();
  await loginResponse;
  await page.waitForTimeout(2000);
  const modeUrl = page.url();
  if (modeUrl.includes("choose-mode")) {
    await page.locator("text=专家模式").click();
    await page.locator("button:has-text('确认')").click();
  }
  await page.waitForURL("**/dashboard", { timeout: 15000 });
  expect(page.url()).toContain("dashboard");
});`;
const res = await fetch('http://127.0.0.1:8893/api/run-playwright-code', {
  method:'POST', headers:{'Content-Type':'application/json'},
  body: JSON.stringify({ testName:'TC-AIOS-AUTH-001', playwrightCode: code })
});
const d = await res.json();
console.log('HTTP', res.status, 'success=', d.success, 'status=', d.status);
console.log('error=', d.error||'');
(d.logs||[]).forEach(l=>console.log('LOG:', l.text));
