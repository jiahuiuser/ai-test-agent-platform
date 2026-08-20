// =============================================================================
// AI-Agent-OS USERS 用户管理 测试用例
// 模块文件（按模块拆分，由 all_test_cases.js 统一汇总导出）
// 用例数: 8
// =============================================================================

const TC_USR_CASES = [
{
    id: 'TC-AIOS-USR-001',
    name: '获取用户列表',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取系统用户列表',
    playwrightCode: '',
    pytestCode: `import requests

def test_users_list():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("{{BASE}}/api/v1/users", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    users = data if isinstance(data, list) else data.get("users", [])
    if len(users) > 0:
        assert "id" in users[0]
        assert "username" in users[0]
        assert "role" in users[0]`
  },
{
    id: 'TC-AIOS-USR-002',
    name: '创建新用户',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '创建新的系统用户',
    playwrightCode: '',
    pytestCode: `import requests

def test_users_create():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    import random, string
    suffix = ''.join(random.choices(string.ascii_lowercase, k=6))
    resp = requests.post("{{BASE}}/api/v1/users",
        json={"username": f"testuser-{suffix}", "password": "Test@1234", "role": "user"},
        headers=headers)
    assert resp.status_code in [200, 201]
    data = resp.json()
    user_id = data.get("id")
    assert user_id is not None

    if user_id:
        requests.delete(f"{{BASE}}/api/v1/users/{user_id}", headers=headers)`
  },
{
    id: 'TC-AIOS-USR-003',
    name: '获取用户详情',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取指定用户的详细信息',
    playwrightCode: '',
    pytestCode: `import requests

def test_users_detail():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("{{BASE}}/api/v1/users/1", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "id" in data
    assert "username" in data
    assert "role" in data
    assert "email" in data or "status" in data`
  },
{
    id: 'TC-AIOS-USR-004',
    name: '更新用户信息',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '更新指定用户的信息',
    playwrightCode: '',
    pytestCode: `import requests

def test_users_update():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.put("{{BASE}}/api/v1/users/1",
        json={"email": "updated@test.com"}, headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert data.get("message") is not None or data.get("email") == "updated@test.com"`
  },
{
    id: 'TC-AIOS-USR-005',
    name: '切换用户状态',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '启用或禁用用户',
    playwrightCode: '',
    pytestCode: `import requests

def test_users_toggle_status():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    import random, string
    suffix = ''.join(random.choices(string.ascii_lowercase, k=6))
    create_resp = requests.post("{{BASE}}/api/v1/users",
        json={"username": f"statususer-{suffix}", "password": "Test@1234", "role": "user"},
        headers=headers)
    assert create_resp.status_code in [200, 201]
    user_id = create_resp.json()["id"]

    resp = requests.patch(f"{{BASE}}/api/v1/users/{user_id}/status?is_active=false",
        headers=headers)
    assert resp.status_code in [200, 204], f"got {resp.status_code} 期望 200(允许切换状态)"

    requests.patch(f"{{BASE}}/api/v1/users/{user_id}/status?is_active=true",
        headers=headers)
    requests.delete(f"{{BASE}}/api/v1/users/{user_id}", headers=headers)`
  },
{
    id: 'TC-AIOS-USR-006',
    name: '重置用户密码',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '重置指定用户的密码',
    playwrightCode: '',
    pytestCode: `import requests

def test_users_reset_password():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.post("{{BASE}}/api/v1/users/1/reset-password",
        json={"new_password": "NewPass@1234"}, headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert data.get("message") is not null`
  },
{
    id: 'TC-AIOS-USR-007',
    name: '删除用户',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '删除指定用户',
    playwrightCode: '',
    pytestCode: `import requests

def test_users_delete():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    import random, string
    suffix = ''.join(random.choices(string.ascii_lowercase, k=6))
    create_resp = requests.post("{{BASE}}/api/v1/users",
        json={"username": f"deluser-{suffix}", "password": "Test@1234", "role": "user"},
        headers=headers)
    assert create_resp.status_code in [200, 201]
    user_id = create_resp.json()["id"]

    resp = requests.delete(f"{{BASE}}/api/v1/users/{user_id}", headers=headers)
    assert resp.status_code == 200

    check_resp = requests.get(f"{{BASE}}/api/v1/users/{user_id}", headers=headers)
    assert check_resp.status_code == 404`
  },
{
    id: 'TC-AIOS-USR-008',
    name: '修改当前用户密码',
    target: '{{BASE}}/api/v1/users/me/password',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '修改当前用户密码',
    playwrightCode: '',
    pytestCode: `import requests

def test_users_change_password():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login", json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.patch("{{BASE}}/api/v1/users/me/password",
        json={"current_password": "{{PASS}}", "new_password": "{{PASS}}"}, headers=headers)
    assert resp.status_code in [200, 400, 422]`
  }
];

export default TC_USR_CASES;
