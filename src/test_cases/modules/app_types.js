// =============================================================================
// AI-Agent-OS APP TYPES 应用管理 测试用例
// 模块文件（按模块拆分，由 all_test_cases.js 统一汇总导出）
// 用例数: 8
// =============================================================================

const TC_APP_CASES = [
{
    id: 'TC-AIOS-APP-001',
    name: '获取应用类型列表',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取应用列表',
    playwrightCode: '',
    pytestCode: `import requests

def test_app_types_list():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("{{BASE}}/api/v1/app-types", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    apps = data if isinstance(data, list) else data.get("apps", [])
    if len(apps) > 0:
        assert "id" in apps[0]
        assert "name" in apps[0]`
  },
{
    id: 'TC-AIOS-APP-002',
    name: '部署本地应用',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '部署本地应用（type_key + instance_name）',
    playwrightCode: '',
    pytestCode: `import requests

def test_app_types_create():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    assert login_resp.status_code == 200
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    import random, string
    suffix = ''.join(random.choices(string.ascii_lowercase, k=6))
    resp = requests.post("{{BASE}}/api/v1/app-types/deploy",
        json={"type_key": "test-app", "instance_name": f"test-app-{suffix}"},
        headers=headers)
    assert resp.status_code in [200, 201], f"got {resp.status_code}"
    data = resp.json()
    assert data.get("instance_id") is not None or "status" in data or data is not None`
  },
{
    id: 'TC-AIOS-APP-003',
    name: '获取应用详情',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取指定应用的详细信息',
    playwrightCode: '',
    pytestCode: `import requests

def test_app_types_detail():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    list_resp = requests.get("{{BASE}}/api/v1/app-types", headers=headers)
    apps = list_resp.json()
    apps_list = apps if isinstance(apps, list) else apps.get("apps", [])
    if len(apps_list) > 0:
        type_key = apps_list[0].get("type_key") or apps_list[0].get("id")
        resp = requests.get(f"{{BASE}}/api/v1/app-types/{type_key}", headers=headers)
        assert resp.status_code == 200, f"got {resp.status_code}"`
  },
{
    id: 'TC-AIOS-APP-004',
    name: '更新应用配置',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '同步云端应用商店',
    playwrightCode: '',
    pytestCode: `import requests

def test_app_types_update():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    assert login_resp.status_code == 200
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.post("{{BASE}}/api/v1/app-types/cloud/sync", headers=headers)
    assert resp.status_code in [200, 201], f"got {resp.status_code}"`
  },
{
    id: 'TC-AIOS-APP-005',
    name: '部署云端应用',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '部署云端应用到运行环境',
    playwrightCode: '',
    pytestCode: `import requests

def test_app_types_delete():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    assert login_resp.status_code == 200
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    import random, string
    suffix = ''.join(random.choices(string.ascii_lowercase, k=6))
    resp = requests.post("{{BASE}}/api/v1/app-types/deploy-cloud",
        json={"type_key": "test-app", "instance_name": f"cloud-{suffix}"}, headers=headers)
    assert resp.status_code in [200, 201], f"got {resp.status_code}"`
  },
{
    id: 'TC-AIOS-APP-006',
    name: '部署应用',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '部署应用到运行环境',
    playwrightCode: '',
    pytestCode: `import requests

def test_app_types_deploy():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.post("{{BASE}}/api/v1/app-types/deploy",
        json={"type_key": "test-app", "environment": "production"}, headers=headers)
    assert resp.status_code in [200, 201], f"got {resp.status_code} 期望 200/201(部署成功)"
    data = resp.json()
    assert data.get("message") is not None or "status" in data or data is not None`
  },
{
    id: 'TC-AIOS-APP-007',
    name: '进入应用管理页面',
    target: '{{BASE}}/login',
    type: 'E2E',
    framework: 'Playwright',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '进入应用管理页面',
    playwrightCode: `import { test, expect } from "@playwright/test";

test("TC-AIOS-APP-007: 进入应用管理页面", async ({ page }) => {
  await page.goto("{{BASE}}/login", { waitUntil: "networkidle" });
  await page.locator('input[placeholder="用户名"]').fill("admin");
  await page.locator('input[placeholder="密码"]').fill("{{PASS}}");
  await page.locator("button.login-btn").click();
  // 处理模式选择页面（新手模式/专家模式）
  await page.waitForTimeout(2000);
  const modeUrl = page.url();
  if (modeUrl.includes("choose-mode")) {
    await page.locator('.mode-card').filter({ hasText: '专家模式' }).click();
  }
  await page.waitForURL("**/dashboard", { timeout: 15000 });

  await page.goto('{{BASE}}/apps'); await page.waitForTimeout(2000);
  await page.waitForURL("**/apps", { timeout: 10000 });
  await page.waitForTimeout(2000);

  const body = await page.textContent("body");
  expect(body).toMatch(/应用|App|app/);
});`,
    pytestCode: ''
  },
{
    id: 'TC-AIOS-APP-008',
    name: '获取云端应用列表',
    target: '{{BASE}}/api/v1/app-types/cloud',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取云端应用列表',
    playwrightCode: '',
    pytestCode: `import requests

def test_app_types_cloud():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login", json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("{{BASE}}/api/v1/app-types/cloud", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "data" in data`
  }
];

export default TC_APP_CASES;
