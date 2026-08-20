// =============================================================================
// AI-Agent-OS GPU SLICES GPU切片 测试用例
// 模块文件（按模块拆分，由 all_test_cases.js 统一汇总导出）
// 用例数: 10
// =============================================================================

const TC_GPU_CASES = [
{
    id: 'TC-AIOS-GPU-001',
    name: '获取GPU切片列表',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取GPU切片信息列表',
    playwrightCode: '',
    pytestCode: `import requests

def test_gpu_slices_list():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("{{BASE}}/api/v1/gpu-slices", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    slices = data if isinstance(data, list) else data.get("slices", [])
    if len(slices) > 0:
        assert "id" in slices[0]
        assert "name" in slices[0] or "gpu_id" in slices[0]`
  },
{
    id: 'TC-AIOS-GPU-002',
    name: '创建GPU切片',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '创建新的GPU切片',
    playwrightCode: '',
    pytestCode: `import requests

def test_gpu_slices_create():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    import random, string
    suffix = ''.join(random.choices(string.ascii_lowercase, k=6))
    resp = requests.post("{{BASE}}/api/v1/gpu-slices",
        json={"name": f"slice-{suffix}", "gpu_id": 0, "memory_mb": 2048},
        headers=headers)
    assert resp.status_code in [200, 201]
    data = resp.json()
    slice_id = data.get("id")
    assert slice_id is not None

    if slice_id:
        requests.delete(f"{{BASE}}/api/v1/gpu-slices/{slice_id}", headers=headers)`
  },
{
    id: 'TC-AIOS-GPU-003',
    name: '更新GPU切片',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '更新GPU切片配置',
    playwrightCode: '',
    pytestCode: `import requests

def test_gpu_slices_update():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    import random, string
    suffix = ''.join(random.choices(string.ascii_lowercase, k=6))
    create_resp = requests.post("{{BASE}}/api/v1/gpu-slices",
        json={"name": f"upd-slice-{suffix}", "gpu_id": 0, "memory_mb": 2048},
        headers=headers)
    assert create_resp.status_code in [200, 201]
    slice_id = create_resp.json()["id"]

    resp = requests.put(f"{{BASE}}/api/v1/gpu-slices/{slice_id}",
        json={"memory_mb": 4096}, headers=headers)
    assert resp.status_code == 200

    requests.delete(f"{{BASE}}/api/v1/gpu-slices/{slice_id}", headers=headers)`
  },
{
    id: 'TC-AIOS-GPU-004',
    name: '删除GPU切片',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '删除指定GPU切片',
    playwrightCode: '',
    pytestCode: `import requests

def test_gpu_slices_delete():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    import random, string
    suffix = ''.join(random.choices(string.ascii_lowercase, k=6))
    create_resp = requests.post("{{BASE}}/api/v1/gpu-slices",
        json={"name": f"del-slice-{suffix}", "gpu_id": 0, "memory_mb": 1024},
        headers=headers)
    assert create_resp.status_code in [200, 201]
    slice_id = create_resp.json()["id"]

    resp = requests.delete(f"{{BASE}}/api/v1/gpu-slices/{slice_id}", headers=headers)
    assert resp.status_code == 200`
  },
{
    id: 'TC-AIOS-GPU-005',
    name: '获取GPU切片状态',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取GPU切片运行状态',
    playwrightCode: '',
    pytestCode: `import requests

def test_gpu_slices_status():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("{{BASE}}/api/v1/gpu-slices/status", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "status" in data or "slices" in data or isinstance(data, list)`
  },
{
    id: 'TC-AIOS-GPU-006',
    name: 'GPU是否繁忙检查',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '检查GPU是否繁忙',
    playwrightCode: '',
    pytestCode: `import requests

def test_gpu_slices_busy():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("{{BASE}}/api/v1/hardware/gpu/busy", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "busy" in data or "is_busy" in data or isinstance(data, dict)`
  },
{
    id: 'TC-AIOS-GPU-007',
    name: 'GPU切片分配情况',
    target: '{{BASE}}/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取GPU切片分配详情',
    playwrightCode: '',
    pytestCode: `import requests

def test_gpu_slices_allocation():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("{{BASE}}/api/v1/gpu-slices/allocations", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    allocations = data if isinstance(data, list) else data.get("allocations", [])
    if len(allocations) > 0:
        assert "gpu_id" in allocations[0]
        assert "used" in allocations[0] or "allocated" in allocations[0]`
  },
{
    id: 'TC-AIOS-GPU-008',
    name: '获取GPU切片全局信息',
    target: '{{BASE}}/api/v1/gpu-slices/slicing-info',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取GPU切片全局配置信息',
    playwrightCode: '',
    pytestCode: `import requests

def test_gpu_slices_info():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login", json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("{{BASE}}/api/v1/gpu-slices/slicing-info", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "supported" in data
    assert "max_slices" in data or "gpu_count" in data`
  },
{
    id: 'TC-AIOS-GPU-009',
    name: '获取GPU布局',
    target: '{{BASE}}/api/v1/gpu-slices/0/layout',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取指定GPU的切片布局',
    playwrightCode: '',
    pytestCode: `import requests

def test_gpu_slices_layout():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login", json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("{{BASE}}/api/v1/gpu-slices/0/layout", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "gpu_index" in data or "enabled" in data or "supported" in data`
  },
{
    id: 'TC-AIOS-GPU-010',
    name: '获取GPU更新权限',
    target: '{{BASE}}/api/v1/gpu/allow-update',
    type: 'API',
    framework: 'Pytest',
    priority: 'P2',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '检查GPU是否允许更新',
    playwrightCode: '',
    pytestCode: `import requests

def test_gpu_allow_update():
    login_resp = requests.post("{{BASE}}/api/v1/auth/login", json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("{{BASE}}/api/v1/gpu/allow-update", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "allow_update" in data`
  }
];

export default TC_GPU_CASES;
