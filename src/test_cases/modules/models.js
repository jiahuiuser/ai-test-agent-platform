// =============================================================================
// AI-Agent-OS MODELS 模型管理 测试用例
// 模块文件（按模块拆分，由 all_test_cases.js 统一汇总导出）
// 用例数: 13
// =============================================================================

const TC_MDL_CASES = [
{
    id: 'TC-AIOS-MDL-001',
    name: '获取模型列表',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取所有模型列表',
    playwrightCode: '',
    pytestCode: `import requests

def test_models_list():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("{{BASE}}/api/v1/models", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    models = data if isinstance(data, list) else data.get("models", [])
    if len(models) > 0:
        assert "id" in models[0]
        assert "name" in models[0] or "model_name" in models[0]`
  },
{
    id: 'TC-AIOS-MDL-002',
    name: '获取模型详情',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取指定模型的详细信息',
    playwrightCode: '',
    pytestCode: `import requests

def test_models_detail():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    list_resp = requests.get("{{BASE}}/api/v1/models", headers=headers)
    models = list_resp.json()
    models_list = models if isinstance(models, list) else models.get("models", [])
    if len(models_list) > 0:
        model_id = models_list[0]["id"]
        resp = requests.get(f"{{BASE}}/api/v1/models/{model_id}", headers=headers)
        assert resp.status_code == 200
        data = resp.json()
        assert "id" in data
        assert data["id"] == model_id`
  },
{
    id: 'TC-AIOS-MDL-003',
    name: '创建新模型',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '创建一个新的AI模型',
    playwrightCode: '',
    pytestCode: `import requests

def test_models_create():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    import random, string
    suffix = ''.join(random.choices(string.ascii_lowercase, k=6))
    resp = requests.post("{{BASE}}/api/v1/models",
        json={"model_id": f"test-model-{suffix}", "name": f"test-model-{suffix}", "type": "LLM", "engine": "vllm"},
        headers=headers)
    data = resp.json()
    assert resp.status_code in [200, 201]
    model_id = data.get("id")
    assert model_id is not None

    if model_id:
        requests.delete(f"{{BASE}}/api/v1/models/{model_id}", headers=headers)`
  },
{
    id: 'TC-AIOS-MDL-004',
    name: '更新模型配置',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '更新指定模型配置',
    playwrightCode: '',
    pytestCode: `import requests

def test_models_update():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    import random, string
    suffix = ''.join(random.choices(string.ascii_lowercase, k=6))
    create_resp = requests.post("{{BASE}}/api/v1/models",
        json={"model_id": f"update-model-{suffix}", "name": f"update-model-{suffix}", "type": "LLM", "engine": "vllm"},
        headers=headers)
    assert create_resp.status_code in [200, 201]
    model_id = create_resp.json()["id"]

    resp = requests.put(f"{{BASE}}/api/v1/models/{model_id}",
        json={"name": f"updated-model-{suffix}"}, headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert data.get("name") == f"updated-model-{suffix}"

    requests.delete(f"{{BASE}}/api/v1/models/{model_id}", headers=headers)`
  },
{
    id: 'TC-AIOS-MDL-005',
    name: '删除模型',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '删除指定模型',
    playwrightCode: '',
    pytestCode: `import requests

def test_models_delete():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    import random, string
    suffix = ''.join(random.choices(string.ascii_lowercase, k=6))
    create_resp = requests.post("{{BASE}}/api/v1/models",
        json={"model_id": f"delete-model-{suffix}", "name": f"delete-model-{suffix}", "type": "LLM", "engine": "vllm"},
        headers=headers)
    assert create_resp.status_code in [200, 201]
    model_id = create_resp.json()["id"]

    resp = requests.delete(f"{{BASE}}/api/v1/models/{model_id}", headers=headers)
    assert resp.status_code == 200

    check_resp = requests.get(f"{{BASE}}/api/v1/models/{model_id}", headers=headers)
    assert check_resp.status_code == 404`
  },
{
    id: 'TC-AIOS-MDL-006',
    name: '部署模型',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '部署指定模型到运行环境',
    playwrightCode: '',
    pytestCode: `import requests

def test_models_deploy():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    assert login_resp.status_code == 200
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.post("{{BASE}}/api/v1/models/deploy/dryrun",
        json={"model_id": 1}, headers=headers)
    assert resp.status_code in [200, 201], f"got {resp.status_code} 期望 200(dryrun渲染部署命令)"`
  },
{
    id: 'TC-AIOS-MDL-007',
    name: '获取模型类型列表',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取支持的模型类型',
    playwrightCode: '',
    pytestCode: `import requests

def test_models_types():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("{{BASE}}/api/v1/models/types", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    types = data if isinstance(data, list) else data.get("types", [])
    assert len(types) > 0`
  },
{
    id: 'TC-AIOS-MDL-008',
    name: '获取模型引擎列表',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取支持的模型引擎列表',
    playwrightCode: '',
    pytestCode: `import requests

def test_models_engines():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("{{BASE}}/api/v1/models/engines", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    engines = data if isinstance(data, list) else data.get("engines", [])
    assert len(engines) > 0`
  },
{
    id: 'TC-AIOS-MDL-009',
    name: '获取模型部署状态',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取所有模型的部署状态',
    playwrightCode: '',
    pytestCode: `import requests

def test_models_deployment_status():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("{{BASE}}/api/v1/models/status", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert isinstance(data, list) or "models" in data`
  },
{
    id: 'TC-AIOS-MDL-010',
    name: '进入模型管理页面',
    target: '{{BASE}}/login',
    type: 'E2E',
    framework: 'Playwright',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '进入模型管理页面查看模型列表',
    playwrightCode: `import { test, expect } from "@playwright/test";

test("TC-AIOS-MDL-010: 进入模型管理页面", async ({ page }) => {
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

  await page.goto('{{BASE}}/models'); await page.waitForTimeout(2000);
  await page.waitForURL("**/models", { timeout: 10000 });
  await page.waitForTimeout(3000);

  const body = await page.textContent("body");
  expect(body).toMatch(/模型|Model|model/);
});`,
    pytestCode: ''
  },
{
    id: 'TC-AIOS-MDL-011',
    name: '扫描本地镜像',
    target: '{{BASE}}/api/v1/models/scan-images',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '扫描本地模型镜像',
    playwrightCode: '',
    pytestCode: `import requests

def test_models_scan_images():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login", json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("{{BASE}}/api/v1/models/scan-images", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert data.get("success") is not None or "data" in data`
  },
{
    id: 'TC-AIOS-MDL-012',
    name: '查询模型扫描状态',
    target: '{{BASE}}/api/v1/models/scan-local-models/status',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '查询本地模型扫描任务状态',
    playwrightCode: '',
    pytestCode: `import requests

def test_models_scan_status():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login", json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("{{BASE}}/api/v1/models/scan-local-models/status", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert data.get("success") is not None or "running" in data or "data" in data`
  },
{
    id: 'TC-AIOS-MDL-013',
    name: '获取推理服务镜像列表',
    target: '{{BASE}}/api/v1/models/inference-servers',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取推理服务镜像列表',
    playwrightCode: '',
    pytestCode: `import requests

def test_models_inference_servers():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login", json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("{{BASE}}/api/v1/models/inference-servers", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert data.get("success") is not None or "data" in data`
  }
];

export default TC_MDL_CASES;
