// =============================================================================
// AI-Agent-OS EXTERNAL ROUTES 外部路由 测试用例
// 模块文件（按模块拆分，由 all_test_cases.js 统一汇总导出）
// 用例数: 5
// =============================================================================

const TC_EXT_CASES = [
{
    id: 'TC-AIOS-EXT-001',
    name: '获取外部路由列表',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取外部路由列表',
    playwrightCode: '',
    pytestCode: `import requests

def test_external_routes_list():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("{{BASE}}/api/v1/external-routes", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert isinstance(data, list)
    if len(data) > 0:
        assert "name" in data[0]
        assert "baseUrl" in data[0] or "modelName" in data[0] or "model_name" in data[0]`
  },
{
    id: 'TC-AIOS-EXT-002',
    name: '创建外部路由',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '创建新的外部路由',
    playwrightCode: '',
    pytestCode: `import requests

def test_external_routes_create():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    import random, string
    suffix = ''.join(random.choices(string.ascii_lowercase, k=6))
    resp = requests.post("{{BASE}}/api/v1/external-routes",
        json={"name": f"test-route-{suffix}", "baseUrl": "{{BASE}}:8000",
              "model_name": f"test-model-{suffix}", "destination": f"/test-{suffix}", "provider": "custom"},
        headers=headers)
    assert resp.status_code in [200, 201]
    data = resp.json()
    route_id = data.get("id")
    assert route_id is not None

    if route_id:
        requests.delete(f"{{BASE}}/api/v1/external-routes/{route_id}", headers=headers)`
  },
{
    id: 'TC-AIOS-EXT-003',
    name: '更新外部路由',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '更新外部路由配置',
    playwrightCode: '',
    pytestCode: `import requests

def test_external_routes_update():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    import random, string
    suffix = ''.join(random.choices(string.ascii_lowercase, k=6))
    create_resp = requests.post("{{BASE}}/api/v1/external-routes",
        json={"name": f"update-route-{suffix}", "baseUrl": "{{BASE}}:8000",
              "model_name": f"update-model-{suffix}", "destination": f"/update-{suffix}", "provider": "custom"},
        headers=headers)
    assert create_resp.status_code in [200, 201]
    route_id = create_resp.json()["id"]

    resp = requests.put(f"{{BASE}}/api/v1/external-routes/{route_id}",
        json={"baseUrl": "{{BASE}}:8000"}, headers=headers)
    assert resp.status_code == 200

    requests.delete(f"{{BASE}}/api/v1/external-routes/{route_id}", headers=headers)`
  },
{
    id: 'TC-AIOS-EXT-004',
    name: '删除外部路由',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '删除外部路由',
    playwrightCode: '',
    pytestCode: `import requests

def test_external_routes_delete():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    import random, string
    suffix = ''.join(random.choices(string.ascii_lowercase, k=6))
    create_resp = requests.post("{{BASE}}/api/v1/external-routes",
        json={"name": f"delete-route-{suffix}", "baseUrl": "{{BASE}}:8000",
              "model_name": f"delete-model-{suffix}", "destination": f"/delete-{suffix}", "provider": "custom"},
        headers=headers)
    assert create_resp.status_code in [200, 201]
    route_id = create_resp.json()["id"]

    resp = requests.delete(f"{{BASE}}/api/v1/external-routes/{route_id}", headers=headers)
    assert resp.status_code == 200

    check_resp = requests.get(f"{{BASE}}/api/v1/external-routes/{route_id}", headers=headers)
    assert check_resp.status_code == 404`
  },
{
    id: 'TC-AIOS-EXT-005',
    name: '恢复外部路由',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '恢复已删除的外部路由',
    playwrightCode: '',
    pytestCode: `import requests

def test_external_routes_restore():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    import random, string
    suffix = ''.join(random.choices(string.ascii_lowercase, k=6))
    create_resp = requests.post("{{BASE}}/api/v1/external-routes",
        json={"name": f"restore-route-{suffix}", "baseUrl": "{{BASE}}:8000",
              "model_name": f"restore-model-{suffix}", "destination": f"/restore-{suffix}", "provider": "custom"},
        headers=headers)
    assert create_resp.status_code in [200, 201]
    route_id = create_resp.json()["id"]

    requests.delete(f"{{BASE}}/api/v1/external-routes/{route_id}", headers=headers)

    resp = requests.post(f"{{BASE}}/api/v1/external-routes/{route_id}/restore", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert data.get("message") is not None`
  }
];

export default TC_EXT_CASES;
