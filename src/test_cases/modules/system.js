// =============================================================================
// AI-Agent-OS SYSTEM 系统管理 测试用例
// 模块文件（按模块拆分，由 all_test_cases.js 统一汇总导出）
// 用例数: 7
// =============================================================================

const TC_SYS_CASES = [
{
    id: 'TC-AIOS-SYS-001',
    name: '获取系统日志',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P2',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取系统日志',
    playwrightCode: '',
    pytestCode: `import requests

def test_system_logs():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("{{BASE}}/api/v1/system/logs", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "logs" in data or "entries" in data`
  },
{
    id: 'TC-AIOS-SYS-002',
    name: '获取系统文件日志',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P2',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取系统文件日志',
    playwrightCode: '',
    pytestCode: `import requests

def test_system_os_file_logs():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("{{BASE}}/api/v1/system/os_file_logs", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "files" in data or "logs" in data`
  },
{
    id: 'TC-AIOS-SYS-003',
    name: '获取系统配置',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P2',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取系统安全配置',
    playwrightCode: '',
    pytestCode: `import requests

def test_system_config():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("{{BASE}}/api/v1/system/config", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "security_mode" in data
    assert "approved_downloads" in data or "approved_access" in data or "allow_register" in data`
  },
{
    id: 'TC-AIOS-SYS-004',
    name: '修改系统安全配置',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P2',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '修改系统安全配置',
    playwrightCode: '',
    pytestCode: `import requests

def test_system_update_config():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    config_resp = requests.get("{{BASE}}/api/v1/system/config", headers=headers)
    current_config = config_resp.json()
    original_mode = current_config.get("security_mode")

    new_mode = "s2" if original_mode != "s2" else "s1"
    resp = requests.post("{{BASE}}/api/v1/system/config",
        json={"security_mode": new_mode}, headers=headers)
    assert resp.status_code == 200

    if original_mode:
        requests.post("{{BASE}}/api/v1/system/config",
            json={"security_mode": original_mode}, headers=headers)`
  },
{
    id: 'TC-AIOS-SYS-005',
    name: '获取审批列表',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P2',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取审批列表',
    playwrightCode: '',
    pytestCode: `import requests

def test_system_approvals_list():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("{{BASE}}/api/v1/system/approvals", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert isinstance(data, list) or "items" in data`
  },
{
    id: 'TC-AIOS-SYS-006',
    name: '提交审批申请',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P2',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '提交审批申请',
    playwrightCode: '',
    pytestCode: `import requests

def test_system_approvals_apply():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.post("{{BASE}}/api/v1/system/approvals/apply",
        json={"type": "download", "reason": "自动化测试审批申请", "model_id": "test-model"}, headers=headers)
    assert resp.status_code in [200, 201]
    data = resp.json()
    assert data.get("success") is not None or data.get("message") is not None or data.get("id") is not None`
  },
{
    id: 'TC-AIOS-SYS-007',
    name: '获取构建信息',
    target: '{{BASE}}/api/v1/system/build-info',
    type: 'API',
    framework: 'Pytest',
    priority: 'P2',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取系统构建信息',
    playwrightCode: '',
    pytestCode: `import requests

def test_system_build_info():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login", json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("{{BASE}}/api/v1/system/build-info", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "branch" in data or "commit" in data or "build_time" in data`
  }
];

export default TC_SYS_CASES;
