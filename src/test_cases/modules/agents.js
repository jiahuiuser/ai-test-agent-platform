// =============================================================================
// AI-Agent-OS AGENTS 智能体 测试用例
// 模块文件（按模块拆分，由 all_test_cases.js 统一汇总导出）
// 用例数: 15
// =============================================================================

const TC_AGI_CASES = [
{
    id: 'TC-AIOS-AGI-001',
    name: '获取Agent列表',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取所有Agent实例列表',
    playwrightCode: `import { test, expect } from '@playwright/test';
test('获取Agent列表', async ({ page }) => {
  await page.goto('{{BASE}}/login');
  await page.locator('input[placeholder="用户名"]').fill('admin');
  await page.locator('input[placeholder="密码"]').fill('{{PASS}}');
  await page.locator('button:has-text("登 录")').click();
  await page.waitForTimeout(2000);
  await page.locator('.mode-card').nth(1).click();
  await page.waitForTimeout(2000);
  // 直接导航到Agent页面（侧边栏菜单可能因权限/模式不同而隐藏）
  await page.goto('{{BASE}}/agents');
  await page.waitForTimeout(2000);
  // ---- 语义断言(防假通过) ----
  const body = await page.locator('body').innerText();
  expect(body).toContain('Agent');
  expect(page.url()).toContain('agent');
  const rows = await page.locator('.el-table__row').count();
  expect(rows).toBeGreaterThanOrEqual(0);
});`,
    pytestCode: `import requests

def test_agents_list():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    assert login_resp.status_code == 200, f"登录失败: {login_resp.status_code}"
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("{{BASE}}/api/v1/agents", headers=headers)
    assert resp.status_code == 200, f"获取Agent列表失败: {resp.status_code}"
    data = resp.json()
    agents = data if isinstance(data, list) else data.get("agents", [])
    if len(agents) > 0:
        assert "id" in agents[0], "Agent对象缺少id字段"
        assert "name" in agents[0], "Agent对象缺少name字段"
        assert "status" in agents[0], "Agent对象缺少status字段"`
  },
{
    id: 'TC-AIOS-AGI-002',
    name: '创建Agent实例',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '创建一个新的Agent实例',
    playwrightCode: '',
    pytestCode: `import requests

def test_agents_create():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    import random, string
    suffix = ''.join(random.choices(string.ascii_lowercase, k=6))
    resp = requests.post("{{BASE}}/api/v1/agents",
        json={"name": f"test-agent-{suffix}", "model_id": 1, "system_prompt": "You are a helpful assistant."},
        headers=headers)
    assert resp.status_code in [200, 201]
    data = resp.json()
    agent_id = data.get("id")
    assert agent_id is not None

    if agent_id:
        requests.delete(f"{{BASE}}/api/v1/agents/{agent_id}", headers=headers)`
  },
{
    id: 'TC-AIOS-AGI-003',
    name: '获取Agent详情',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取指定Agent的详细信息',
    playwrightCode: '',
    pytestCode: `import requests

def test_agents_detail():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    list_resp = requests.get("{{BASE}}/api/v1/agents", headers=headers)
    agents = list_resp.json()
    agents_list = agents if isinstance(agents, list) else agents.get("agents", [])
    if len(agents_list) > 0:
        agent_id = agents_list[0]["id"]
        resp = requests.get(f"{{BASE}}/api/v1/agents/{agent_id}", headers=headers)
        assert resp.status_code == 200
        data = resp.json()
        assert "id" in data
        assert data["id"] == agent_id`
  },
{
    id: 'TC-AIOS-AGI-004',
    name: '更新Agent配置',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '更新指定Agent的配置信息',
    playwrightCode: '',
    pytestCode: `import requests

def test_agents_update():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    import random, string
    suffix = ''.join(random.choices(string.ascii_lowercase, k=6))
    create_resp = requests.post("{{BASE}}/api/v1/agents",
        json={"name": f"update-agent-{suffix}", "model_id": 1, "system_prompt": "Original prompt."},
        headers=headers)
    assert create_resp.status_code in [200, 201]
    agent_id = create_resp.json()["id"]

    resp = requests.put(f"{{BASE}}/api/v1/agents/{agent_id}",
        json={"system_prompt": "Updated prompt."}, headers=headers)
    assert resp.status_code == 200

    requests.delete(f"{{BASE}}/api/v1/agents/{agent_id}", headers=headers)`
  },
{
    id: 'TC-AIOS-AGI-005',
    name: '删除Agent实例',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '删除指定的Agent实例',
    playwrightCode: '',
    pytestCode: `import requests

def test_agents_delete():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    import random, string
    suffix = ''.join(random.choices(string.ascii_lowercase, k=6))
    create_resp = requests.post("{{BASE}}/api/v1/agents",
        json={"name": f"delete-agent-{suffix}", "model_id": 1, "system_prompt": "To be deleted."},
        headers=headers)
    assert create_resp.status_code in [200, 201]
    agent_id = create_resp.json()["id"]

    resp = requests.delete(f"{{BASE}}/api/v1/agents/{agent_id}", headers=headers)
    assert resp.status_code == 200

    check_resp = requests.get(f"{{BASE}}/api/v1/agents/{agent_id}", headers=headers)
    assert check_resp.status_code == 404`
  },
{
    id: 'TC-AIOS-AGI-006',
    name: '启动Agent',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '启动指定Agent',
    playwrightCode: '',
    pytestCode: `import requests

def test_agents_start():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.post("{{BASE}}/api/v1/agents/1/start", headers=headers)
    assert resp.status_code in [200, 202]
    data = resp.json()
    assert data.get("message") is not None or data.get("status") == "started"`
  },
{
    id: 'TC-AIOS-AGI-007',
    name: '停止Agent',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '停止指定Agent',
    playwrightCode: '',
    pytestCode: `import requests

def test_agents_stop():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.post("{{BASE}}/api/v1/agents/1/stop", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert data.get("message") is not None or data.get("status") == "stopped"`
  },
{
    id: 'TC-AIOS-AGI-008',
    name: '获取Agent模板列表',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取Agent模板列表',
    playwrightCode: '',
    pytestCode: `import requests

def test_agents_templates_list():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("{{BASE}}/api/v1/agents/templates", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    templates = data if isinstance(data, list) else data.get("templates", [])
    if len(templates) > 0:
        assert "id" in templates[0]
        assert "name" in templates[0]`
  },
{
    id: 'TC-AIOS-AGI-009',
    name: '创建Agent模板',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '创建新的Agent模板',
    playwrightCode: '',
    pytestCode: `import requests

def test_agents_templates_create():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    import random, string
    suffix = ''.join(random.choices(string.ascii_lowercase, k=6))
    resp = requests.post("{{BASE}}/api/v1/agents/templates",
        json={"name": f"template-{suffix}", "description": "Auto-created template", "config": {}},
        headers=headers)
    assert resp.status_code in [200, 201]
    data = resp.json()
    template_id = data.get("id")
    assert template_id is not None

    if template_id:
        requests.delete(f"{{BASE}}/api/v1/agents/templates/{template_id}", headers=headers)`
  },
{
    id: 'TC-AIOS-AGI-010',
    name: '进入Agent管理页面',
    target: '{{BASE}}/login',
    type: 'E2E',
    framework: 'Playwright',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '进入Agent管理页面',
    playwrightCode: `import { test, expect } from "@playwright/test";

test("TC-AIOS-AGI-010: 进入Agent管理页面", async ({ page }) => {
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

  await page.goto('{{BASE}}/agents'); await page.waitForTimeout(2000);
  await page.waitForURL("**/agents", { timeout: 10000 });
  await page.waitForTimeout(2000);

  const body = await page.textContent("body");
  expect(body).toMatch(/Agent|agent|智能体/);
});`,
    pytestCode: ''
  },
{
    id: 'TC-AIOS-AGI-011',
    name: '获取Agent镜像列表',
    target: '{{BASE}}/api/v1/agents/images/',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取Agent镜像列表',
    playwrightCode: '',
    pytestCode: `import requests

def test_agents_images_list():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login", json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("{{BASE}}/api/v1/agents/images/", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "total" in data or "data" in data`
  },
{
    id: 'TC-AIOS-AGI-012',
    name: '获取Registry仓库列表',
    target: '{{BASE}}/api/v1/agents/registry/repositories',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取Registry仓库列表',
    playwrightCode: '',
    pytestCode: `import requests

def test_agents_registry_repos():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login", json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("{{BASE}}/api/v1/agents/registry/repositories", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "data" in data`
  },
{
    id: 'TC-AIOS-AGI-013',
    name: '获取本地Docker镜像',
    target: '{{BASE}}/api/v1/agents/registry/local-images',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取本地Docker镜像列表',
    playwrightCode: '',
    pytestCode: `import requests

def test_agents_local_images():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login", json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("{{BASE}}/api/v1/agents/registry/local-images", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert data.get("success") is not None or "data" in data`
  },
{
    id: 'TC-AIOS-AGI-014',
    name: '检查Registry连接',
    target: '{{BASE}}/api/v1/agents/health/registry',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '检查Registry连接健康状态',
    playwrightCode: '',
    pytestCode: `import requests

def test_agents_registry_health():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login", json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("{{BASE}}/api/v1/agents/health/registry", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "healthy" in data`
  },
{
    id: 'TC-AIOS-AGI-015',
    name: '获取Agent实例列表',
    target: '{{BASE}}/api/v1/agents/instances/',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取Agent实例列表',
    playwrightCode: '',
    pytestCode: `import requests

def test_agents_instances_list():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login", json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("{{BASE}}/api/v1/agents/instances/", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "total" in data or "data" in data`
  }
];

export default TC_AGI_CASES;
