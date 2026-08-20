// =============================================================================
// AI-Agent-OS DESENSITIZE 脱敏 测试用例
// 模块文件（按模块拆分，由 all_test_cases.js 统一汇总导出）
// 用例数: 3
// =============================================================================

const TC_DES_CASES = [
{
    id: 'TC-AIOS-DES-001',
    name: '获取脱敏词列表',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P2',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取脱敏词列表',
    playwrightCode: '',
    pytestCode: `import requests

def test_desensitize_list():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("{{BASE}}/api/v1/desensitize/words", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert isinstance(data, list)`
  },
{
    id: 'TC-AIOS-DES-002',
    name: '添加脱敏词',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P2',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '添加脱敏词',
    playwrightCode: '',
    pytestCode: `import requests

def test_desensitize_add():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.post("{{BASE}}/api/v1/desensitize/words",
        json={"word": "test_sensitive_word_e2e", "category": "custom", "list_type": "blacklist"}, headers=headers)
    assert resp.status_code in [200, 201]
    data = resp.json()
    word_id = data.get("id")
    assert word_id is not None

    requests.delete(f"{{BASE}}/api/v1/desensitize/words/{word_id}", headers=headers)`
  },
{
    id: 'TC-AIOS-DES-003',
    name: '删除脱敏词',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P2',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '删除脱敏词',
    playwrightCode: '',
    pytestCode: `import requests

def test_desensitize_delete():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    add_resp = requests.post("{{BASE}}/api/v1/desensitize/words",
        json={"word": "delete_test_word_e2e", "category": "custom", "list_type": "blacklist"}, headers=headers)
    assert add_resp.status_code in [200, 201]
    word_id = add_resp.json()["id"]

    resp = requests.delete(f"{{BASE}}/api/v1/desensitize/words/{word_id}", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert data.get("message") is not None`
  }
];

export default TC_DES_CASES;
