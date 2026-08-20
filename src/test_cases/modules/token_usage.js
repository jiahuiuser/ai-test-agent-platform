// =============================================================================
// AI-Agent-OS TOKEN USAGE Token用量 测试用例
// 模块文件（按模块拆分，由 all_test_cases.js 统一汇总导出）
// 用例数: 1
// =============================================================================

const TC_TOK_CASES = [
{
    id: 'TC-AIOS-TOK-001',
    name: '获取Token用量统计',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取Token用量统计',
    playwrightCode: '',
    pytestCode: `import requests

def test_token_usage_stats():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("{{BASE}}/api/v1/router/token-usage/stats", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "total" in data
    total = data["total"]
    assert "total_tokens" in total or "prompt_tokens" in total`
  }
];

export default TC_TOK_CASES;
