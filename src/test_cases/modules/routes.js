// =============================================================================
// AI-Agent-OS ROUTES 路由列表 测试用例
// 模块文件（按模块拆分，由 all_test_cases.js 统一汇总导出）
// 用例数: 1
// =============================================================================

const TC_RTE_CASES = [
{
    id: 'TC-AIOS-RTE-001',
    name: '获取所有路由列表',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P2',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取所有路由列表',
    playwrightCode: '',
    pytestCode: `import requests

def test_routes_list():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("{{BASE}}/api/v1/routes", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert isinstance(data, list)
    if len(data) > 0:
        assert "id" in data[0]
        assert "path" in data[0]
        assert "type" in data[0]
        assert "description" in data[0]`
  }
];

export default TC_RTE_CASES;
