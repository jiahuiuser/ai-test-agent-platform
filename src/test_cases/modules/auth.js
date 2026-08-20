// =============================================================================
// AI-Agent-OS AUTH 认证 测试用例
// 模块文件（按模块拆分，由 all_test_cases.js 统一汇总导出）
// 用例数: 6
// =============================================================================

const TC_AUTH_CASES = [
{
    id: 'TC-AIOS-AUTH-001',
    name: '用户登录 - 有效凭证',
    target: '{{BASE}}/login',
    type: 'E2E & API',
    framework: 'Playwright + Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '使用admin账号登录AI-Agent-OS平台',
    playwrightCode: `import { test, expect } from "@playwright/test";

test("TC-AIOS-AUTH-001: 用户登录", async ({ page }) => {
  await page.goto("{{BASE}}/login", { waitUntil: "networkidle" });
  await page.waitForSelector(".login-card", { timeout: 10000 });
  await page.locator('input[placeholder="用户名"]').fill("admin");
  await page.locator('input[placeholder="密码"]').fill("{{PASS}}");
  const loginResponse = page.waitForResponse(
    (r) => r.url().includes("/api/v1/auth/login") && r.status() === 200,
    { timeout: 10000 }
  );
  await page.locator("button.login-btn").click();
  await loginResponse;
  // 处理模式选择页面（新手模式/专家模式）
  await page.waitForTimeout(2000);
  const modeUrl = page.url();
  if (modeUrl.includes("choose-mode")) {
    await page.locator('.mode-card').filter({ hasText: '专家模式' }).click();
  }
  await page.waitForURL("**/dashboard", { timeout: 15000 });
  expect(page.url()).toContain("dashboard");
});`,
    pytestCode: `import requests

def test_auth_login():
    resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    assert resp.status_code == 200
    data = resp.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"`
  },
{
    id: 'TC-AIOS-AUTH-002',
    name: '用户登录 - 无效凭证',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '使用错误密码登录验证失败处理',
    playwrightCode: `import { test, expect } from "@playwright/test";

test("TC-AIOS-AUTH-002: 用户登录-无效凭证", async ({ page }) => {
  await page.goto("{{BASE}}/login", { waitUntil: "networkidle" });
  await page.waitForSelector(".login-card", { timeout: 10000 });
  await page.locator('input[placeholder="用户名"]').fill("admin");
  await page.locator('input[placeholder="密码"]').fill("wrong_password_123");
  await page.locator("button.login-btn").click();
  await page.waitForTimeout(2000);
  const body = await page.textContent("body");
  expect(body).toMatch(/错误|失败|invalid|incorrect/);
});`,
    pytestCode: `import requests

def test_auth_login_invalid():
    resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "wrong_password_123"})
    assert resp.status_code == 401
    data = resp.json()
    assert "detail" in data or "message" in data`
  },
{
    id: 'TC-AIOS-AUTH-003',
    name: '获取当前用户信息',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取当前登录用户信息',
    playwrightCode: '',
    pytestCode: `import requests

def test_auth_me():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("{{BASE}}/api/v1/auth/me", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "username" in data
    assert data["username"] == "admin"`
  },
{
    id: 'TC-AIOS-AUTH-004',
    name: '刷新Token',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '刷新认证Token',
    playwrightCode: '',
    pytestCode: `import requests

def test_auth_refresh_token():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    refresh = login_resp.json().get("refresh_token", token)
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.post("{{BASE}}/api/v1/auth/refresh",
        json={"refresh_token": refresh}, headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "access_token" in data`
  },
{
    id: 'TC-AIOS-AUTH-005',
    name: '获取RSA公钥',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取RSA加密公钥',
    playwrightCode: '',
    pytestCode: `import requests

def test_auth_public_key():
    resp = requests.get("{{BASE}}/api/v1/auth/public-key")
    assert resp.status_code == 200
    data = resp.json()
    assert "public_key" in data or "key" in data
    key = data.get("public_key") or data.get("key")
    assert key is not None
    assert len(key) > 0`
  },
{
    id: 'TC-AIOS-AUTH-006',
    name: '用户登出',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '用户登出系统',
    playwrightCode: '',
    pytestCode: `import requests

def test_auth_logout():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.post("{{BASE}}/api/v1/auth/logout", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert data.get("message") is not None`
  }
];

export default TC_AUTH_CASES;
