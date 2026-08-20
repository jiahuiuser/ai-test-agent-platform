// =============================================================================
// AI-Agent-OS AUDIT LOGS 审计日志 测试用例
// 模块文件（按模块拆分，由 all_test_cases.js 统一汇总导出）
// 用例数: 3
// =============================================================================

const TC_AUD_CASES = [
{
    id: 'TC-AIOS-AUD-001',
    name: '获取审计日志列表',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P2',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取审计日志列表',
    playwrightCode: '',
    pytestCode: `import requests

def test_audit_logs_list():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("{{BASE}}/api/v1/audit-logs", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    logs = data if isinstance(data, list) else data.get("items", [])
    if len(logs) > 0:
        log = logs[0]
        assert "id" in log
        assert "action" in log
        assert "username" in log
        assert "timestamp" in log`
  },
{
    id: 'TC-AIOS-AUD-002',
    name: '获取审计日志统计',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P2',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取审计日志统计信息',
    playwrightCode: '',
    pytestCode: `import requests

def test_audit_logs_stats():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("{{BASE}}/api/v1/audit-logs/stats", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "total" in data or "total_logs" in data
    assert "today_count" in data or "user_actions" in data`
  },
{
    id: 'TC-AIOS-AUD-003',
    name: '导出审计日志',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P2',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '导出审计日志CSV',
    playwrightCode: '',
    pytestCode: `import requests

def test_audit_logs_export():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("{{BASE}}/api/v1/audit-logs/export", headers=headers)
    assert resp.status_code == 200`
  }
];

export default TC_AUD_CASES;
