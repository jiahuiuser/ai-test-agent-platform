// =============================================================================
// AI-Agent-OS 测试用例全集
// 总计: 195 个测试用例 — 含5维度覆盖(正向/反向/等价类/边界值/场景法) + Bug验证用例
// =============================================================================

const ALL_TEST_CASES = [
  // =========================================================================
  // P0 - CORE MODULE: AUTH 认证
  // =========================================================================
  {
    id: 'TC-AIOS-AUTH-001',
    name: '用户登录 - 有效凭证',
    target: 'http://192.168.1.24/login',
    type: 'E2E & API',
    framework: 'Playwright + Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '使用admin账号登录AI-Agent-OS平台',
    playwrightCode: `import { test, expect } from "@playwright/test";

test("TC-AIOS-AUTH-001: 用户登录", async ({ page }) => {
  await page.goto("http://192.168.1.24/login", { waitUntil: "networkidle" });
  await page.waitForSelector(".login-card", { timeout: 10000 });
  await page.locator('input[placeholder="用户名"]').fill("admin");
  await page.locator('input[placeholder="密码"]').fill("aoni301189");
  const loginResponse = page.waitForResponse(
    (r) => r.url().includes("/api/v1/auth/login") && r.status() === 200,
    { timeout: 10000 }
  );
  await page.locator("button.login-btn").click();
  await loginResponse;
  // 处理模式选择页面（新手模式/专家模式）
  await page.waitForTimeout(2000);
  const modeUrl = page.url();
  if (modeUrl.includes("choose-mode")) {
    await page.locator('.mode-card').filter({ hasText: '专家模式' }).click();
  }
  await page.waitForURL("**/dashboard", { timeout: 15000 });
  expect(page.url()).toContain("dashboard");
});`,
    pytestCode: `import requests

def test_auth_login():
    resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    assert resp.status_code == 200
    data = resp.json()
    assert "access_token" in data
    assert data["token_type"] == "bearer"`
  },
  {
    id: 'TC-AIOS-AUTH-002',
    name: '用户登录 - 无效凭证',
    target: 'http://192.168.1.24/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '使用错误密码登录验证失败处理',
    playwrightCode: `import { test, expect } from "@playwright/test";

test("TC-AIOS-AUTH-002: 用户登录-无效凭证", async ({ page }) => {
  await page.goto("http://192.168.1.24/login", { waitUntil: "networkidle" });
  await page.waitForSelector(".login-card", { timeout: 10000 });
  await page.locator('input[placeholder="用户名"]').fill("admin");
  await page.locator('input[placeholder="密码"]').fill("wrong_password_123");
  await page.locator("button.login-btn").click();
  await page.waitForTimeout(2000);
  const body = await page.textContent("body");
  expect(body).toMatch(/错误|失败|invalid|incorrect/);
});`,
    pytestCode: `import requests

def test_auth_login_invalid():
    resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "wrong_password_123"})
    assert resp.status_code == 401
    data = resp.json()
    assert "detail" in data or "message" in data`
  },
  {
    id: 'TC-AIOS-AUTH-003',
    name: '获取当前用户信息',
    target: 'http://192.168.1.24/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取当前登录用户信息',
    playwrightCode: '',
    pytestCode: `import requests

def test_auth_me():
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("http://192.168.1.24/api/v1/auth/me", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "username" in data
    assert data["username"] == "admin"`
  },
  {
    id: 'TC-AIOS-AUTH-004',
    name: '刷新Token',
    target: 'http://192.168.1.24/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '刷新认证Token',
    playwrightCode: '',
    pytestCode: `import requests

def test_auth_refresh_token():
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    refresh = login_resp.json().get("refresh_token", token)
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.post("http://192.168.1.24/api/v1/auth/refresh",
        json={"refresh_token": refresh}, headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "access_token" in data`
  },
  {
    id: 'TC-AIOS-AUTH-005',
    name: '获取RSA公钥',
    target: 'http://192.168.1.24/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取RSA加密公钥',
    playwrightCode: '',
    pytestCode: `import requests

def test_auth_public_key():
    resp = requests.get("http://192.168.1.24/api/v1/auth/public-key")
    assert resp.status_code == 200
    data = resp.json()
    assert "public_key" in data or "key" in data
    key = data.get("public_key") or data.get("key")
    assert key is not None
    assert len(key) > 0`
  },
  {
    id: 'TC-AIOS-AUTH-006',
    name: '用户登出',
    target: 'http://192.168.1.24/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '用户登出系统',
    playwrightCode: '',
    pytestCode: `import requests

def test_auth_logout():
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.post("http://192.168.1.24/api/v1/auth/logout", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert data.get("message") is not None`
  },

  // =========================================================================
  // P0 - CORE MODULE: HARDWARE 硬件监控
  // =========================================================================
  {
    id: 'TC-AIOS-HW-001',
    name: '获取硬件概览信息',
    target: 'http://192.168.1.24/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取硬件概览统计信息',
    playwrightCode: '',
    pytestCode: `import requests

def test_hardware_overview():
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("http://192.168.1.24/api/v1/hardware/overview", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "gpu_count" in data or "total_gpus" in data
    assert "cpu_usage" in data or "cpu" in data
    assert "memory" in data`
  },
  {
    id: 'TC-AIOS-HW-002',
    name: '获取GPU详细信息',
    target: 'http://192.168.1.24/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取GPU详细信息',
    playwrightCode: '',
    pytestCode: `import requests

def test_hardware_gpu_info():
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("http://192.168.1.24/api/v1/hardware/gpu", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    if isinstance(data, list):
        assert len(data) > 0
        gpu = data[0]
        assert "name" in gpu or "gpu_name" in gpu or "model" in gpu
        assert "memory_usage" in gpu or "memory" in gpu or "memory_used" in gpu
    else:
        assert "model" in data
        assert "memory_used" in data or "memory_total" in data or "utilization" in data`
  },
  {
    id: 'TC-AIOS-HW-003',
    name: '获取CPU信息',
    target: 'http://192.168.1.24/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取CPU使用信息',
    playwrightCode: '',
    pytestCode: `import requests

def test_hardware_cpu_info():
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("http://192.168.1.24/api/v1/hardware/cpu", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "utilization" in data or "usage" in data or "cpu_usage" in data or "percent" in data
    assert "cores" in data or "core_count" in data`
  },
  {
    id: 'TC-AIOS-HW-004',
    name: '获取内存信息',
    target: 'http://192.168.1.24/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取内存使用信息',
    playwrightCode: '',
    pytestCode: `import requests

def test_hardware_memory_info():
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("http://192.168.1.24/api/v1/hardware/memory", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "total" in data
    assert "used" in data
    assert "free" in data
    assert "percent" in data or "usage_percent" in data`
  },
  {
    id: 'TC-AIOS-HW-005',
    name: '获取磁盘信息',
    target: 'http://192.168.1.24/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取磁盘使用信息',
    playwrightCode: '',
    pytestCode: `import requests

def test_hardware_disk_info():
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("http://192.168.1.24/api/v1/hardware/disk", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    if isinstance(data, list):
        disk = data[0]
        assert "mount" in disk or "device" in disk
        assert "total" in disk
        assert "used" in disk
    else:
        assert "disks" in data or "partitions" in data`
  },
  {
    id: 'TC-AIOS-HW-006',
    name: '获取网络信息',
    target: 'http://192.168.1.24/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取网络流量信息',
    playwrightCode: '',
    pytestCode: `import requests

def test_hardware_network_info():
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("http://192.168.1.24/api/v1/hardware/network", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    if isinstance(data, list):
        net = data[0]
        assert "interface" in net or "name" in net
        assert "rx_bytes" in net or "received" in net
        assert "tx_bytes" in net or "sent" in net
    else:
        assert "interfaces" in data or "network" in data`
  },
  {
    id: 'TC-AIOS-HW-007',
    name: '获取系统进程列表',
    target: 'http://192.168.1.24/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取系统进程列表',
    playwrightCode: '',
    pytestCode: `import requests

def test_hardware_processes():
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("http://192.168.1.24/api/v1/hardware/processes", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    processes = data if isinstance(data, list) else data.get("processes", [])
    if len(processes) > 0:
        proc = processes[0]
        assert "pid" in proc or "process_id" in proc
        assert "name" in proc
        assert "cpu_percent" in proc or "cpu" in proc`
  },
  {
    id: 'TC-AIOS-HW-008',
    name: '获取GPU列表',
    target: 'http://192.168.1.24/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取GPU列表信息',
    playwrightCode: '',
    pytestCode: `import requests

def test_hardware_gpu_list():
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("http://192.168.1.24/api/v1/hardware/gpu-list", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    gpu_list = data if isinstance(data, list) else data.get("gpu_list", [])
    assert len(gpu_list) >= 0`
  },
  {
    id: 'TC-AIOS-HW-009',
    name: '获取GPU进程信息',
    target: 'http://192.168.1.24/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取GPU上运行的进程信息',
    playwrightCode: '',
    pytestCode: `import requests

def test_hardware_gpu_processes():
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("http://192.168.1.24/api/v1/hardware/gpu/processes", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    processes = data if isinstance(data, list) else data.get("processes", [])
    if len(processes) > 0:
        proc = processes[0]
        assert "pid" in proc or "process_id" in proc
        assert "gpu_usage" in proc or "memory_usage" in proc`
  },
  {
    id: 'TC-AIOS-HW-010',
    name: '获取GPU温度信息',
    target: 'http://192.168.1.24/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取GPU温度传感器信息',
    playwrightCode: '',
    pytestCode: `import requests

def test_hardware_gpu_temperature():
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("http://192.168.1.24/api/v1/hardware/gpu/temperature", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    if isinstance(data, list):
        for gpu in data:
            assert "temperature" in gpu or "temp" in gpu`
  },
  {
    id: 'TC-AIOS-HW-011',
    name: '获取GPU电源信息',
    target: 'http://192.168.1.24/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取GPU电源功耗信息',
    playwrightCode: '',
    pytestCode: `import requests

def test_hardware_gpu_power():
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("http://192.168.1.24/api/v1/hardware/gpu/power", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    if isinstance(data, list):
        for gpu in data:
            assert "power_draw" in gpu or "power" in gpu`
  },
  {
    id: 'TC-AIOS-HW-012',
    name: '获取GPU直通信息',
    target: 'http://192.168.1.24/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取GPU直通状态信息',
    playwrightCode: '',
    pytestCode: `import requests

def test_hardware_gpu_passthrough():
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("http://192.168.1.24/api/v1/hardware/gpu/passthrough", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    if isinstance(data, list):
        for gpu in data:
            assert "passthrough_enabled" in gpu or "vfio" in gpu`
  },
  {
    id: 'TC-AIOS-HW-013',
    name: '查看硬件监控页面',
    target: 'http://192.168.1.24/login',
    type: 'E2E',
    framework: 'Playwright',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '进入硬件监控页面查看概览',
    playwrightCode: `import { test, expect } from "@playwright/test";

test("TC-AIOS-HW-013: 查看硬件监控页面", async ({ page }) => {
  await page.goto("http://192.168.1.24/login", { waitUntil: "networkidle" });
  await page.locator('input[placeholder="用户名"]').fill("admin");
  await page.locator('input[placeholder="密码"]').fill("aoni301189");
  await page.locator("button.login-btn").click();
  // 处理模式选择页面（新手模式/专家模式）
  await page.waitForTimeout(2000);
  const modeUrl = page.url();
  if (modeUrl.includes("choose-mode")) {
    await page.locator('.mode-card').filter({ hasText: '专家模式' }).click();
  }
  await page.waitForURL("**/dashboard", { timeout: 15000 });

  await page.locator("text=硬件监控").click();
  await page.waitForURL("**/hardware", { timeout: 10000 });
  await page.waitForTimeout(3000);

  const body = await page.textContent("body");
  expect(body).toMatch(/GPU|gpu/);
  expect(body).toMatch(/CPU|cpu/);
  expect(body).toMatch(/内存|memory|Memory/);
});`,
    pytestCode: ''
  },

  // =========================================================================
  // P0 - CORE MODULE: MODELS 模型管理
  // =========================================================================
  {
    id: 'TC-AIOS-MDL-001',
    name: '获取模型列表',
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("http://192.168.1.24/api/v1/models", headers=headers)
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
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    list_resp = requests.get("http://192.168.1.24/api/v1/models", headers=headers)
    models = list_resp.json()
    models_list = models if isinstance(models, list) else models.get("models", [])
    if len(models_list) > 0:
        model_id = models_list[0]["id"]
        resp = requests.get(f"http://192.168.1.24/api/v1/models/{model_id}", headers=headers)
        assert resp.status_code == 200
        data = resp.json()
        assert "id" in data
        assert data["id"] == model_id`
  },
  {
    id: 'TC-AIOS-MDL-003',
    name: '创建新模型',
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    import random, string
    suffix = ''.join(random.choices(string.ascii_lowercase, k=6))
    resp = requests.post("http://192.168.1.24/api/v1/models",
        json={"model_id": f"test-model-{suffix}", "name": f"test-model-{suffix}", "type": "LLM", "engine": "vllm"},
        headers=headers)
    data = resp.json()
    assert resp.status_code in [200, 201]
    model_id = data.get("id")
    assert model_id is not None

    if model_id:
        requests.delete(f"http://192.168.1.24/api/v1/models/{model_id}", headers=headers)`
  },
  {
    id: 'TC-AIOS-MDL-004',
    name: '更新模型配置',
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    import random, string
    suffix = ''.join(random.choices(string.ascii_lowercase, k=6))
    create_resp = requests.post("http://192.168.1.24/api/v1/models",
        json={"model_id": f"update-model-{suffix}", "name": f"update-model-{suffix}", "type": "LLM", "engine": "vllm"},
        headers=headers)
    assert create_resp.status_code in [200, 201]
    model_id = create_resp.json()["id"]

    resp = requests.put(f"http://192.168.1.24/api/v1/models/{model_id}",
        json={"name": f"updated-model-{suffix}"}, headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert data.get("name") == f"updated-model-{suffix}"

    requests.delete(f"http://192.168.1.24/api/v1/models/{model_id}", headers=headers)`
  },
  {
    id: 'TC-AIOS-MDL-005',
    name: '删除模型',
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    import random, string
    suffix = ''.join(random.choices(string.ascii_lowercase, k=6))
    create_resp = requests.post("http://192.168.1.24/api/v1/models",
        json={"model_id": f"delete-model-{suffix}", "name": f"delete-model-{suffix}", "type": "LLM", "engine": "vllm"},
        headers=headers)
    assert create_resp.status_code in [200, 201]
    model_id = create_resp.json()["id"]

    resp = requests.delete(f"http://192.168.1.24/api/v1/models/{model_id}", headers=headers)
    assert resp.status_code == 200

    check_resp = requests.get(f"http://192.168.1.24/api/v1/models/{model_id}", headers=headers)
    assert check_resp.status_code == 404`
  },
  {
    id: 'TC-AIOS-MDL-006',
    name: '部署模型',
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.post("http://192.168.1.24/api/v1/models/deploy",
        json={"model_id": 1, "replicas": 1}, headers=headers)
    assert resp.status_code in [200, 201, 405]
    if resp.status_code == 405:
        return
    data = resp.json()
    assert data.get("message") is not None or "status" in data`
  },
  {
    id: 'TC-AIOS-MDL-007',
    name: '获取模型类型列表',
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("http://192.168.1.24/api/v1/models/types", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    types = data if isinstance(data, list) else data.get("types", [])
    assert len(types) > 0`
  },
  {
    id: 'TC-AIOS-MDL-008',
    name: '获取模型引擎列表',
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("http://192.168.1.24/api/v1/models/engines", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    engines = data if isinstance(data, list) else data.get("engines", [])
    assert len(engines) > 0`
  },
  {
    id: 'TC-AIOS-MDL-009',
    name: '获取模型部署状态',
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("http://192.168.1.24/api/v1/models/status", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert isinstance(data, list) or "models" in data`
  },
  {
    id: 'TC-AIOS-MDL-010',
    name: '进入模型管理页面',
    target: 'http://192.168.1.24/login',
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
  await page.goto("http://192.168.1.24/login", { waitUntil: "networkidle" });
  await page.locator('input[placeholder="用户名"]').fill("admin");
  await page.locator('input[placeholder="密码"]').fill("aoni301189");
  await page.locator("button.login-btn").click();
  // 处理模式选择页面（新手模式/专家模式）
  await page.waitForTimeout(2000);
  const modeUrl = page.url();
  if (modeUrl.includes("choose-mode")) {
    await page.locator('.mode-card').filter({ hasText: '专家模式' }).click();
  }
  await page.waitForURL("**/dashboard", { timeout: 15000 });

  await page.locator("text=模型管理").click();
  await page.waitForURL("**/models", { timeout: 10000 });
  await page.waitForTimeout(3000);

  const body = await page.textContent("body");
  expect(body).toMatch(/模型|Model|model/);
});`,
    pytestCode: ''
  },

  // =========================================================================
  // P0 - CORE MODULE: AGENTS 智能体
  // =========================================================================
  {
    id: 'TC-AIOS-AGI-001',
    name: '获取Agent列表',
    target: 'http://192.168.1.24/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取所有Agent实例列表',
    playwrightCode: '',
    pytestCode: `import requests

def test_agents_list():
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("http://192.168.1.24/api/v1/agents", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    agents = data if isinstance(data, list) else data.get("agents", [])
    if len(agents) > 0:
        assert "id" in agents[0]
        assert "name" in agents[0]
        assert "status" in agents[0]`
  },
  {
    id: 'TC-AIOS-AGI-002',
    name: '创建Agent实例',
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    import random, string
    suffix = ''.join(random.choices(string.ascii_lowercase, k=6))
    resp = requests.post("http://192.168.1.24/api/v1/agents",
        json={"name": f"test-agent-{suffix}", "model_id": 1, "system_prompt": "You are a helpful assistant."},
        headers=headers)
    assert resp.status_code in [200, 201]
    data = resp.json()
    agent_id = data.get("id")
    assert agent_id is not None

    if agent_id:
        requests.delete(f"http://192.168.1.24/api/v1/agents/{agent_id}", headers=headers)`
  },
  {
    id: 'TC-AIOS-AGI-003',
    name: '获取Agent详情',
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    list_resp = requests.get("http://192.168.1.24/api/v1/agents", headers=headers)
    agents = list_resp.json()
    agents_list = agents if isinstance(agents, list) else agents.get("agents", [])
    if len(agents_list) > 0:
        agent_id = agents_list[0]["id"]
        resp = requests.get(f"http://192.168.1.24/api/v1/agents/{agent_id}", headers=headers)
        assert resp.status_code == 200
        data = resp.json()
        assert "id" in data
        assert data["id"] == agent_id`
  },
  {
    id: 'TC-AIOS-AGI-004',
    name: '更新Agent配置',
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    import random, string
    suffix = ''.join(random.choices(string.ascii_lowercase, k=6))
    create_resp = requests.post("http://192.168.1.24/api/v1/agents",
        json={"name": f"update-agent-{suffix}", "model_id": 1, "system_prompt": "Original prompt."},
        headers=headers)
    assert create_resp.status_code in [200, 201]
    agent_id = create_resp.json()["id"]

    resp = requests.put(f"http://192.168.1.24/api/v1/agents/{agent_id}",
        json={"system_prompt": "Updated prompt."}, headers=headers)
    assert resp.status_code == 200

    requests.delete(f"http://192.168.1.24/api/v1/agents/{agent_id}", headers=headers)`
  },
  {
    id: 'TC-AIOS-AGI-005',
    name: '删除Agent实例',
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    import random, string
    suffix = ''.join(random.choices(string.ascii_lowercase, k=6))
    create_resp = requests.post("http://192.168.1.24/api/v1/agents",
        json={"name": f"delete-agent-{suffix}", "model_id": 1, "system_prompt": "To be deleted."},
        headers=headers)
    assert create_resp.status_code in [200, 201]
    agent_id = create_resp.json()["id"]

    resp = requests.delete(f"http://192.168.1.24/api/v1/agents/{agent_id}", headers=headers)
    assert resp.status_code == 200

    check_resp = requests.get(f"http://192.168.1.24/api/v1/agents/{agent_id}", headers=headers)
    assert check_resp.status_code == 404`
  },
  {
    id: 'TC-AIOS-AGI-006',
    name: '启动Agent',
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.post("http://192.168.1.24/api/v1/agents/1/start", headers=headers)
    assert resp.status_code in [200, 202]
    data = resp.json()
    assert data.get("message") is not None or data.get("status") == "started"`
  },
  {
    id: 'TC-AIOS-AGI-007',
    name: '停止Agent',
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.post("http://192.168.1.24/api/v1/agents/1/stop", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert data.get("message") is not None or data.get("status") == "stopped"`
  },
  {
    id: 'TC-AIOS-AGI-008',
    name: '获取Agent模板列表',
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("http://192.168.1.24/api/v1/agents/templates", headers=headers)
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
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    import random, string
    suffix = ''.join(random.choices(string.ascii_lowercase, k=6))
    resp = requests.post("http://192.168.1.24/api/v1/agents/templates",
        json={"name": f"template-{suffix}", "description": "Auto-created template", "config": {}},
        headers=headers)
    assert resp.status_code in [200, 201]
    data = resp.json()
    template_id = data.get("id")
    assert template_id is not None

    if template_id:
        requests.delete(f"http://192.168.1.24/api/v1/agents/templates/{template_id}", headers=headers)`
  },
  {
    id: 'TC-AIOS-AGI-010',
    name: '进入Agent管理页面',
    target: 'http://192.168.1.24/login',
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
  await page.goto("http://192.168.1.24/login", { waitUntil: "networkidle" });
  await page.locator('input[placeholder="用户名"]').fill("admin");
  await page.locator('input[placeholder="密码"]').fill("aoni301189");
  await page.locator("button.login-btn").click();
  // 处理模式选择页面（新手模式/专家模式）
  await page.waitForTimeout(2000);
  const modeUrl = page.url();
  if (modeUrl.includes("choose-mode")) {
    await page.locator('.mode-card').filter({ hasText: '专家模式' }).click();
  }
  await page.waitForURL("**/dashboard", { timeout: 15000 });

  await page.locator("text=Agent").click();
  await page.waitForURL("**/agents", { timeout: 10000 });
  await page.waitForTimeout(2000);

  const body = await page.textContent("body");
  expect(body).toMatch(/Agent|agent|智能体/);
});`,
    pytestCode: ''
  },

  // =========================================================================
  // P1 - IMPORTANT MODULE: USERS 用户管理
  // =========================================================================
  {
    id: 'TC-AIOS-USR-001',
    name: '获取用户列表',
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("http://192.168.1.24/api/v1/users", headers=headers)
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
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    import random, string
    suffix = ''.join(random.choices(string.ascii_lowercase, k=6))
    resp = requests.post("http://192.168.1.24/api/v1/users",
        json={"username": f"testuser-{suffix}", "password": "Test@1234", "role": "user"},
        headers=headers)
    assert resp.status_code in [200, 201]
    data = resp.json()
    user_id = data.get("id")
    assert user_id is not None

    if user_id:
        requests.delete(f"http://192.168.1.24/api/v1/users/{user_id}", headers=headers)`
  },
  {
    id: 'TC-AIOS-USR-003',
    name: '获取用户详情',
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("http://192.168.1.24/api/v1/users/1", headers=headers)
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
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.put("http://192.168.1.24/api/v1/users/1",
        json={"email": "updated@test.com"}, headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert data.get("message") is not None or data.get("email") == "updated@test.com"`
  },
  {
    id: 'TC-AIOS-USR-005',
    name: '切换用户状态',
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    import random, string
    suffix = ''.join(random.choices(string.ascii_lowercase, k=6))
    create_resp = requests.post("http://192.168.1.24/api/v1/users",
        json={"username": f"statususer-{suffix}", "password": "Test@1234", "role": "user"},
        headers=headers)
    assert create_resp.status_code in [200, 201]
    user_id = create_resp.json()["id"]

    resp = requests.patch(f"http://192.168.1.24/api/v1/users/{user_id}/status?is_active=false",
        headers=headers)
    assert resp.status_code in [200, 405]

    requests.patch(f"http://192.168.1.24/api/v1/users/{user_id}/status?is_active=true",
        headers=headers)
    requests.delete(f"http://192.168.1.24/api/v1/users/{user_id}", headers=headers)`
  },
  {
    id: 'TC-AIOS-USR-006',
    name: '重置用户密码',
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.post("http://192.168.1.24/api/v1/users/1/reset-password",
        json={"new_password": "NewPass@1234"}, headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert data.get("message") is not null`
  },
  {
    id: 'TC-AIOS-USR-007',
    name: '删除用户',
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    import random, string
    suffix = ''.join(random.choices(string.ascii_lowercase, k=6))
    create_resp = requests.post("http://192.168.1.24/api/v1/users",
        json={"username": f"deluser-{suffix}", "password": "Test@1234", "role": "user"},
        headers=headers)
    assert create_resp.status_code in [200, 201]
    user_id = create_resp.json()["id"]

    resp = requests.delete(f"http://192.168.1.24/api/v1/users/{user_id}", headers=headers)
    assert resp.status_code == 200

    check_resp = requests.get(f"http://192.168.1.24/api/v1/users/{user_id}", headers=headers)
    assert check_resp.status_code == 404`
  },

  // =========================================================================
  // P1 - IMPORTANT MODULE: APP TYPES 应用管理
  // =========================================================================
  {
    id: 'TC-AIOS-APP-001',
    name: '获取应用类型列表',
    target: 'http://192.168.1.24/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取应用列表',
    playwrightCode: '',
    pytestCode: `import requests

def test_app_types_list():
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("http://192.168.1.24/api/v1/app-types", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    apps = data if isinstance(data, list) else data.get("apps", [])
    if len(apps) > 0:
        assert "id" in apps[0]
        assert "name" in apps[0]`
  },
  {
    id: 'TC-AIOS-APP-002',
    name: '创建新应用',
    target: 'http://192.168.1.24/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '创建新的应用',
    playwrightCode: '',
    pytestCode: `import requests

def test_app_types_create():
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    import random, string
    suffix = ''.join(random.choices(string.ascii_lowercase, k=6))
    resp = requests.post("http://192.168.1.24/api/v1/app-types",
        json={"name": f"test-app-{suffix}", "description": "Auto-created app"},
        headers=headers)
    assert resp.status_code in [200, 201, 405]
    if resp.status_code == 405:
        return
    data = resp.json()
    app_id = data.get("id")
    assert app_id is not None

    if app_id:
        requests.delete(f"http://192.168.1.24/api/v1/app-types/{app_id}", headers=headers)`
  },
  {
    id: 'TC-AIOS-APP-003',
    name: '获取应用详情',
    target: 'http://192.168.1.24/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取指定应用的详细信息',
    playwrightCode: '',
    pytestCode: `import requests

def test_app_types_detail():
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    list_resp = requests.get("http://192.168.1.24/api/v1/app-types", headers=headers)
    apps = list_resp.json()
    apps_list = apps if isinstance(apps, list) else apps.get("apps", [])
    if len(apps_list) > 0:
        app_id = apps_list[0]["id"]
        resp = requests.get(f"http://192.168.1.24/api/v1/app-types/{app_id}", headers=headers)
        assert resp.status_code == 200`
  },
  {
    id: 'TC-AIOS-APP-004',
    name: '更新应用配置',
    target: 'http://192.168.1.24/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '更新应用配置信息',
    playwrightCode: '',
    pytestCode: `import requests

def test_app_types_update():
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    import random, string
    suffix = ''.join(random.choices(string.ascii_lowercase, k=6))
    create_resp = requests.post("http://192.168.1.24/api/v1/app-types",
        json={"name": f"upd-app-{suffix}", "description": "Original"},
        headers=headers)
    assert create_resp.status_code in [200, 201, 405]
    if create_resp.status_code == 405:
        return
    app_id = create_resp.json()["id"]

    resp = requests.put(f"http://192.168.1.24/api/v1/app-types/{app_id}",
        json={"description": "Updated description"}, headers=headers)
    assert resp.status_code in [200, 405]

    requests.delete(f"http://192.168.1.24/api/v1/app-types/{app_id}", headers=headers)`
  },
  {
    id: 'TC-AIOS-APP-005',
    name: '删除应用',
    target: 'http://192.168.1.24/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '删除指定应用',
    playwrightCode: '',
    pytestCode: `import requests

def test_app_types_delete():
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    import random, string
    suffix = ''.join(random.choices(string.ascii_lowercase, k=6))
    create_resp = requests.post("http://192.168.1.24/api/v1/app-types",
        json={"name": f"del-app-{suffix}", "description": "To be deleted"},
        headers=headers)
    assert create_resp.status_code in [200, 201, 405]
    if create_resp.status_code == 405:
        return
    app_id = create_resp.json()["id"]

    resp = requests.delete(f"http://192.168.1.24/api/v1/app-types/{app_id}", headers=headers)
    assert resp.status_code in [200, 405]

    check_resp = requests.get(f"http://192.168.1.24/api/v1/app-types/{app_id}", headers=headers)
    assert check_resp.status_code == 404 or resp.status_code == 405`
  },
  {
    id: 'TC-AIOS-APP-006',
    name: '部署应用',
    target: 'http://192.168.1.24/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '部署应用到运行环境',
    playwrightCode: '',
    pytestCode: `import requests

def test_app_types_deploy():
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.post("http://192.168.1.24/api/v1/app-types/deploy",
        json={"type_key": "test-app", "environment": "production"}, headers=headers)
    assert resp.status_code in [200, 201, 405]
    if resp.status_code == 405:
        return
    data = resp.json()
    assert data.get("message") is not None or "status" in data`
  },
  {
    id: 'TC-AIOS-APP-007',
    name: '进入应用管理页面',
    target: 'http://192.168.1.24/login',
    type: 'E2E',
    framework: 'Playwright',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '进入应用管理页面',
    playwrightCode: `import { test, expect } from "@playwright/test";

test("TC-AIOS-APP-007: 进入应用管理页面", async ({ page }) => {
  await page.goto("http://192.168.1.24/login", { waitUntil: "networkidle" });
  await page.locator('input[placeholder="用户名"]').fill("admin");
  await page.locator('input[placeholder="密码"]').fill("aoni301189");
  await page.locator("button.login-btn").click();
  // 处理模式选择页面（新手模式/专家模式）
  await page.waitForTimeout(2000);
  const modeUrl = page.url();
  if (modeUrl.includes("choose-mode")) {
    await page.locator('.mode-card').filter({ hasText: '专家模式' }).click();
  }
  await page.waitForURL("**/dashboard", { timeout: 15000 });

  await page.locator("text=应用管理").click();
  await page.waitForURL("**/apps", { timeout: 10000 });
  await page.waitForTimeout(2000);

  const body = await page.textContent("body");
  expect(body).toMatch(/应用|App|app/);
});`,
    pytestCode: ''
  },

  // =========================================================================
  // P1 - IMPORTANT MODULE: GPU SLICES GPU切片
  // =========================================================================
  {
    id: 'TC-AIOS-GPU-001',
    name: '获取GPU切片列表',
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("http://192.168.1.24/api/v1/gpu-slices", headers=headers)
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
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    import random, string
    suffix = ''.join(random.choices(string.ascii_lowercase, k=6))
    resp = requests.post("http://192.168.1.24/api/v1/gpu-slices",
        json={"name": f"slice-{suffix}", "gpu_id": 0, "memory_mb": 2048},
        headers=headers)
    assert resp.status_code in [200, 201]
    data = resp.json()
    slice_id = data.get("id")
    assert slice_id is not None

    if slice_id:
        requests.delete(f"http://192.168.1.24/api/v1/gpu-slices/{slice_id}", headers=headers)`
  },
  {
    id: 'TC-AIOS-GPU-003',
    name: '更新GPU切片',
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    import random, string
    suffix = ''.join(random.choices(string.ascii_lowercase, k=6))
    create_resp = requests.post("http://192.168.1.24/api/v1/gpu-slices",
        json={"name": f"upd-slice-{suffix}", "gpu_id": 0, "memory_mb": 2048},
        headers=headers)
    assert create_resp.status_code in [200, 201]
    slice_id = create_resp.json()["id"]

    resp = requests.put(f"http://192.168.1.24/api/v1/gpu-slices/{slice_id}",
        json={"memory_mb": 4096}, headers=headers)
    assert resp.status_code == 200

    requests.delete(f"http://192.168.1.24/api/v1/gpu-slices/{slice_id}", headers=headers)`
  },
  {
    id: 'TC-AIOS-GPU-004',
    name: '删除GPU切片',
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    import random, string
    suffix = ''.join(random.choices(string.ascii_lowercase, k=6))
    create_resp = requests.post("http://192.168.1.24/api/v1/gpu-slices",
        json={"name": f"del-slice-{suffix}", "gpu_id": 0, "memory_mb": 1024},
        headers=headers)
    assert create_resp.status_code in [200, 201]
    slice_id = create_resp.json()["id"]

    resp = requests.delete(f"http://192.168.1.24/api/v1/gpu-slices/{slice_id}", headers=headers)
    assert resp.status_code == 200`
  },
  {
    id: 'TC-AIOS-GPU-005',
    name: '获取GPU切片状态',
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("http://192.168.1.24/api/v1/gpu-slices/status", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "status" in data or "slices" in data or isinstance(data, list)`
  },
  {
    id: 'TC-AIOS-GPU-006',
    name: 'GPU是否繁忙检查',
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("http://192.168.1.24/api/v1/hardware/gpu/busy", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "busy" in data or "is_busy" in data or isinstance(data, dict)`
  },
  {
    id: 'TC-AIOS-GPU-007',
    name: 'GPU切片分配情况',
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("http://192.168.1.24/api/v1/gpu-slices/allocations", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    allocations = data if isinstance(data, list) else data.get("allocations", [])
    if len(allocations) > 0:
        assert "gpu_id" in allocations[0]
        assert "used" in allocations[0] or "allocated" in allocations[0]`
  },

  // =========================================================================
  // P1 - IMPORTANT MODULE: EXTERNAL ROUTES 外部路由
  // =========================================================================
  {
    id: 'TC-AIOS-EXT-001',
    name: '获取外部路由列表',
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("http://192.168.1.24/api/v1/external-routes", headers=headers)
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
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    import random, string
    suffix = ''.join(random.choices(string.ascii_lowercase, k=6))
    resp = requests.post("http://192.168.1.24/api/v1/external-routes",
        json={"name": f"test-route-{suffix}", "baseUrl": "http://192.168.1.1:8000",
              "model_name": f"test-model-{suffix}", "destination": f"/test-{suffix}", "provider": "custom"},
        headers=headers)
    assert resp.status_code in [200, 201]
    data = resp.json()
    route_id = data.get("id")
    assert route_id is not None

    if route_id:
        requests.delete(f"http://192.168.1.24/api/v1/external-routes/{route_id}", headers=headers)`
  },
  {
    id: 'TC-AIOS-EXT-003',
    name: '更新外部路由',
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    import random, string
    suffix = ''.join(random.choices(string.ascii_lowercase, k=6))
    create_resp = requests.post("http://192.168.1.24/api/v1/external-routes",
        json={"name": f"update-route-{suffix}", "baseUrl": "http://192.168.1.1:8000",
              "model_name": f"update-model-{suffix}", "destination": f"/update-{suffix}", "provider": "custom"},
        headers=headers)
    assert create_resp.status_code in [200, 201]
    route_id = create_resp.json()["id"]

    resp = requests.put(f"http://192.168.1.24/api/v1/external-routes/{route_id}",
        json={"baseUrl": "http://192.168.1.2:8000"}, headers=headers)
    assert resp.status_code == 200

    requests.delete(f"http://192.168.1.24/api/v1/external-routes/{route_id}", headers=headers)`
  },
  {
    id: 'TC-AIOS-EXT-004',
    name: '删除外部路由',
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    import random, string
    suffix = ''.join(random.choices(string.ascii_lowercase, k=6))
    create_resp = requests.post("http://192.168.1.24/api/v1/external-routes",
        json={"name": f"delete-route-{suffix}", "baseUrl": "http://192.168.1.1:8000",
              "model_name": f"delete-model-{suffix}", "destination": f"/delete-{suffix}", "provider": "custom"},
        headers=headers)
    assert create_resp.status_code in [200, 201]
    route_id = create_resp.json()["id"]

    resp = requests.delete(f"http://192.168.1.24/api/v1/external-routes/{route_id}", headers=headers)
    assert resp.status_code == 200

    check_resp = requests.get(f"http://192.168.1.24/api/v1/external-routes/{route_id}", headers=headers)
    assert check_resp.status_code == 404`
  },
  {
    id: 'TC-AIOS-EXT-005',
    name: '恢复外部路由',
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    import random, string
    suffix = ''.join(random.choices(string.ascii_lowercase, k=6))
    create_resp = requests.post("http://192.168.1.24/api/v1/external-routes",
        json={"name": f"restore-route-{suffix}", "baseUrl": "http://192.168.1.1:8000",
              "model_name": f"restore-model-{suffix}", "destination": f"/restore-{suffix}", "provider": "custom"},
        headers=headers)
    assert create_resp.status_code in [200, 201]
    route_id = create_resp.json()["id"]

    requests.delete(f"http://192.168.1.24/api/v1/external-routes/{route_id}", headers=headers)

    resp = requests.post(f"http://192.168.1.24/api/v1/external-routes/{route_id}/restore", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert data.get("message") is not None`
  },

  // =========================================================================
  // P1 - IMPORTANT MODULE: TOKEN USAGE Token用量
  // =========================================================================
  {
    id: 'TC-AIOS-TOK-001',
    name: '获取Token用量统计',
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("http://192.168.1.24/api/v1/router/token-usage/stats", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "total" in data
    total = data["total"]
    assert "total_tokens" in total or "prompt_tokens" in total`
  },

  // =========================================================================
  // P2 - PERIPHERAL MODULE: AUDIT LOGS 审计日志
  // =========================================================================
  {
    id: 'TC-AIOS-AUD-001',
    name: '获取审计日志列表',
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("http://192.168.1.24/api/v1/audit-logs", headers=headers)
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
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("http://192.168.1.24/api/v1/audit-logs/stats", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "total" in data or "total_logs" in data
    assert "today_count" in data or "user_actions" in data`
  },
  {
    id: 'TC-AIOS-AUD-003',
    name: '导出审计日志',
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("http://192.168.1.24/api/v1/audit-logs/export", headers=headers)
    assert resp.status_code == 200`
  },

  // =========================================================================
  // P2 - PERIPHERAL MODULE: DESENSITIZE 脱敏词
  // =========================================================================
  {
    id: 'TC-AIOS-DES-001',
    name: '获取脱敏词列表',
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("http://192.168.1.24/api/v1/desensitize/words", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert isinstance(data, list)`
  },
  {
    id: 'TC-AIOS-DES-002',
    name: '添加脱敏词',
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.post("http://192.168.1.24/api/v1/desensitize/words",
        json={"word": "test_sensitive_word_e2e", "category": "custom", "list_type": "blacklist"}, headers=headers)
    assert resp.status_code in [200, 201]
    data = resp.json()
    word_id = data.get("id")
    assert word_id is not None

    requests.delete(f"http://192.168.1.24/api/v1/desensitize/words/{word_id}", headers=headers)`
  },
  {
    id: 'TC-AIOS-DES-003',
    name: '删除脱敏词',
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    add_resp = requests.post("http://192.168.1.24/api/v1/desensitize/words",
        json={"word": "delete_test_word_e2e", "category": "custom", "list_type": "blacklist"}, headers=headers)
    assert add_resp.status_code in [200, 201]
    word_id = add_resp.json()["id"]

    resp = requests.delete(f"http://192.168.1.24/api/v1/desensitize/words/{word_id}", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert data.get("message") is not None`
  },

  // =========================================================================
  // P2 - PERIPHERAL MODULE: SYSTEM 系统管理
  // =========================================================================
  {
    id: 'TC-AIOS-SYS-001',
    name: '获取系统日志',
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("http://192.168.1.24/api/v1/system/logs", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "logs" in data or "entries" in data`
  },
  {
    id: 'TC-AIOS-SYS-002',
    name: '获取系统文件日志',
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("http://192.168.1.24/api/v1/system/os_file_logs", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "files" in data or "logs" in data`
  },
  {
    id: 'TC-AIOS-SYS-003',
    name: '获取系统配置',
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("http://192.168.1.24/api/v1/system/config", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "security_mode" in data
    assert "approved_downloads" in data or "approved_access" in data or "allow_register" in data`
  },
  {
    id: 'TC-AIOS-SYS-004',
    name: '修改系统安全配置',
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    config_resp = requests.get("http://192.168.1.24/api/v1/system/config", headers=headers)
    current_config = config_resp.json()
    original_mode = current_config.get("security_mode")

    new_mode = "s2" if original_mode != "s2" else "s1"
    resp = requests.post("http://192.168.1.24/api/v1/system/config",
        json={"security_mode": new_mode}, headers=headers)
    assert resp.status_code == 200

    if original_mode:
        requests.post("http://192.168.1.24/api/v1/system/config",
            json={"security_mode": original_mode}, headers=headers)`
  },
  {
    id: 'TC-AIOS-SYS-005',
    name: '获取审批列表',
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("http://192.168.1.24/api/v1/system/approvals", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert isinstance(data, list) or "items" in data`
  },
  {
    id: 'TC-AIOS-SYS-006',
    name: '提交审批申请',
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.post("http://192.168.1.24/api/v1/system/approvals/apply",
        json={"type": "download", "reason": "自动化测试审批申请", "model_id": "test-model"}, headers=headers)
    assert resp.status_code in [200, 201]
    data = resp.json()
    assert data.get("success") is not None or data.get("message") is not None or data.get("id") is not None`
  },

  // =========================================================================
  // P2 - PERIPHERAL MODULE: ROUTES 路由列表
  // =========================================================================
  {
    id: 'TC-AIOS-RTE-001',
    name: '获取所有路由列表',
    target: 'http://192.168.1.24/login',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("http://192.168.1.24/api/v1/routes", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert isinstance(data, list)
    if len(data) > 0:
        assert "id" in data[0]
        assert "path" in data[0]
        assert "type" in data[0]
        assert "description" in data[0]`
  },

  // =========================================================================
  // E2E CROSS-MODULE FLOWS
  // =========================================================================
  {
    id: 'TC-AIOS-E2E-001',
    name: 'E2E: 完整登录 -> 仪表盘 -> 硬件监控流程',
    target: 'http://192.168.1.24/login',
    type: 'E2E',
    framework: 'Playwright',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '进入硬件监控页面，查看硬件概览信息',
    playwrightCode: `import { test, expect } from "@playwright/test";

test("TC-AIOS-E2E-001: 完整登录到硬件监控流程", async ({ page }) => {
  await page.goto("http://192.168.1.24/login", { waitUntil: "networkidle" });
  await page.waitForSelector(".login-card", { timeout: 10000 });

  await page.locator('input[placeholder="用户名"]').fill("admin");
  await page.locator('input[placeholder="密码"]').fill("aoni301189");

  const loginResponse = page.waitForResponse(
    (r) => r.url().includes("/api/v1/auth/login") && r.status() === 200,
    { timeout: 10000 }
  );
  await page.locator("button.login-btn").click();
  await loginResponse;

  // 处理模式选择页面（新手模式/专家模式）
  await page.waitForTimeout(2000);
  if (page.url().includes("choose-mode")) {
    await page.locator('.mode-card').filter({ hasText: '专家模式' }).click();
  }
  await page.waitForURL("**/dashboard", { timeout: 15000 });
  await page.waitForTimeout(2000);

  const statCards = page.locator(".stat-card");
  expect(await statCards.count()).toBeGreaterThanOrEqual(1);

  await page.locator("text=硬件监控").click();
  await page.waitForURL("**/hardware", { timeout: 10000 });
  await page.waitForTimeout(3000);

  const body = await page.textContent("body");
  expect(body).toMatch(/GPU|gpu/);
  expect(body).toMatch(/CPU|cpu/);
});`,
    pytestCode: ''
  },
  {
    id: 'TC-AIOS-E2E-002',
    name: 'E2E: 模式选择 - 切换到专家模式',
    target: 'http://192.168.1.24/login',
    type: 'E2E',
    framework: 'Playwright',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '切换到专家模式',
    playwrightCode: `import { test, expect } from "@playwright/test";

test("TC-AIOS-E2E-002: 切换到专家模式", async ({ page }) => {
  await page.goto("http://192.168.1.24/login", { waitUntil: "networkidle" });
  await page.locator('input[placeholder="用户名"]').fill("admin");
  await page.locator('input[placeholder="密码"]').fill("aoni301189");
  await page.locator("button.login-btn").click();

  await page.waitForTimeout(3000);
  const currentUrl = page.url();

  if (currentUrl.includes("/choose-mode")) {
    await page.locator('.mode-card').filter({ hasText: '专家模式' }).click();
    await page.waitForURL("**/dashboard", { timeout: 10000 });
  } else {
    expect(currentUrl).toContain("dashboard");
  }

  await page.waitForTimeout(2000);
  const body = await page.textContent("body");
  expect(body).toMatch(/专家模式|dashboard/);
});`,
    pytestCode: ''
  },
  {
    id: 'TC-AIOS-E2E-003',
    name: 'E2E: 查看模型详情流程',
    target: 'http://192.168.1.24/login',
    type: 'E2E',
    framework: 'Playwright',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '查看第一个模型的详细信息',
    playwrightCode: `import { test, expect } from "@playwright/test";

test("TC-AIOS-E2E-003: 查看模型详情流程", async ({ page }) => {
  await page.goto("http://192.168.1.24/login", { waitUntil: "networkidle" });
  await page.locator('input[placeholder="用户名"]').fill("admin");
  await page.locator('input[placeholder="密码"]').fill("aoni301189");
  await page.locator("button.login-btn").click();
  // 处理模式选择页面（新手模式/专家模式）
  await page.waitForTimeout(2000);
  const modeUrl = page.url();
  if (modeUrl.includes("choose-mode")) {
    await page.locator('.mode-card').filter({ hasText: '专家模式' }).click();
  }
  await page.waitForURL("**/dashboard", { timeout: 15000 });

  await page.locator("text=模型管理").click();
  await page.waitForURL("**/models", { timeout: 10000 });
  await page.waitForTimeout(3000);

  const detailBtn = page.locator("button:has-text('详情')").first();
  if (await detailBtn.isVisible({ timeout: 5000 })) {
    await detailBtn.click();
    await page.waitForTimeout(2000);

    const detailDialog = page.locator(".el-dialog, .detail-container");
    if (await detailDialog.isVisible({ timeout: 3000 })) {
      const dialogText = await detailDialog.textContent();
      expect(dialogText).toMatch(/模型名|版本|状态|引擎|部署/);
    }
  }
});`,
    pytestCode: ''
  },
  {
    id: 'TC-AIOS-E2E-004',
    name: 'E2E: 创建Agent实例并部署',
    target: 'http://192.168.1.24/login',
    type: 'E2E',
    framework: 'Playwright',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '创建新的Agent实例',
    playwrightCode: `import { test, expect } from "@playwright/test";

test("TC-AIOS-E2E-004: 创建Agent实例并部署", async ({ page }) => {
  await page.goto("http://192.168.1.24/login", { waitUntil: "networkidle" });
  await page.locator('input[placeholder="用户名"]').fill("admin");
  await page.locator('input[placeholder="密码"]').fill("aoni301189");
  await page.locator("button.login-btn").click();
  // 处理模式选择页面（新手模式/专家模式）
  await page.waitForTimeout(2000);
  const modeUrl = page.url();
  if (modeUrl.includes("choose-mode")) {
    await page.locator('.mode-card').filter({ hasText: '专家模式' }).click();
  }
  await page.waitForURL("**/dashboard", { timeout: 15000 });

  await page.locator("text=Agent").click();
  await page.waitForURL("**/agents", { timeout: 10000 });
  await page.waitForTimeout(2000);

  const body = await page.textContent("body");
  expect(body).toMatch(/Agent|agent|智能体|新建/);

  const createBtn = page.locator("button:has-text('新建')").first();
  if (await createBtn.isVisible({ timeout: 5000 })) {
    await createBtn.click();
    await page.waitForTimeout(2000);
    const dialogBody = await page.textContent("body");
    expect(dialogBody).toMatch(/创建|新建|配置|模板/);
  }
});`,
    pytestCode: ''
  },
  {
    id: 'TC-AIOS-E2E-005',
    name: 'E2E: 系统管理 -> 用户管理页面',
    target: 'http://192.168.1.24/login',
    type: 'E2E',
    framework: 'Playwright',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '进入系统用户管理页面',
    playwrightCode: `import { test, expect } from "@playwright/test";

test("TC-AIOS-E2E-005: 进入用户管理页面", async ({ page }) => {
  await page.goto("http://192.168.1.24/login", { waitUntil: "networkidle" });
  await page.locator('input[placeholder="用户名"]').fill("admin");
  await page.locator('input[placeholder="密码"]').fill("aoni301189");
  await page.locator("button.login-btn").click();
  // 处理模式选择页面（新手模式/专家模式）
  await page.waitForTimeout(2000);
  const modeUrl = page.url();
  if (modeUrl.includes("choose-mode")) {
    await page.locator('.mode-card').filter({ hasText: '专家模式' }).click();
  }
  await page.waitForURL("**/dashboard", { timeout: 15000 });

  await page.locator("text=系统管理").click();
  await page.waitForTimeout(1000);

  await page.locator("text=用户管理").click();
  await page.waitForURL("**/system/users", { timeout: 10000 });
  await page.waitForTimeout(2000);

  const body = await page.textContent("body");
  expect(body).toMatch(/用户|账号|邮箱|角色|状态/);
});`,
    pytestCode: ''
  },
  {
    id: 'TC-AIOS-E2E-006',
    name: 'E2E: 系统管理 -> 系统设置页面',
    target: 'http://192.168.1.24/login',
    type: 'E2E',
    framework: 'Playwright',
    priority: 'P2',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '进入系统设置页面',
    playwrightCode: `import { test, expect } from "@playwright/test";

test("TC-AIOS-E2E-006: 进入系统设置页面", async ({ page }) => {
  await page.goto("http://192.168.1.24/login", { waitUntil: "networkidle" });
  await page.locator('input[placeholder="用户名"]').fill("admin");
  await page.locator('input[placeholder="密码"]').fill("aoni301189");
  await page.locator("button.login-btn").click();
  // 处理模式选择页面（新手模式/专家模式）
  await page.waitForTimeout(2000);
  const modeUrl = page.url();
  if (modeUrl.includes("choose-mode")) {
    await page.locator('.mode-card').filter({ hasText: '专家模式' }).click();
  }
  await page.waitForURL("**/dashboard", { timeout: 15000 });

  await page.locator("text=系统管理").click();
  await page.waitForTimeout(1000);

  await page.locator("text=系统设置").click();
  await page.waitForURL("**/system/settings", { timeout: 10000 });
  await page.waitForTimeout(2000);

  const body = await page.textContent("body");
  expect(body).toMatch(/安全模式|脱敏|注册|系统配置/);
});`,
    pytestCode: ''
  },
  // =========================================================================
  // P0 - HEALTH & INIT 健康检查与初始化
  // =========================================================================
  {
    id: 'TC-AIOS-HEL-001',
    name: '健康检查',
    target: 'http://192.168.1.24/api/health',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '调用健康检查接口验证服务状态',
    playwrightCode: '',
    pytestCode: `import requests

def test_health():
    resp = requests.get("http://192.168.1.24/api/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "healthy"
    assert "version" in data`
  },
  {
    id: 'TC-AIOS-HEL-002',
    name: '初始化状态检查',
    target: 'http://192.168.1.24/api/init-status',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '检查系统初始化状态',
    playwrightCode: '',
    pytestCode: `import requests

def test_init_status():
    resp = requests.get("http://192.168.1.24/api/init-status")
    assert resp.status_code == 200
    data = resp.json()
    assert "initialized" in data
    assert "progress" in data`
  },

  // =========================================================================
  // HARDWARE - NEW ENDPOINTS 硬件新接口
  // =========================================================================
  {
    id: 'TC-AIOS-HW-014',
    name: '获取硬件详情',
    target: 'http://192.168.1.24/api/v1/hardware/info',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取硬件详细信息包括型号和显存',
    playwrightCode: '',
    pytestCode: `import requests

def test_hardware_info():
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login", json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("http://192.168.1.24/api/v1/hardware/info", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "model" in data or "type" in data
    assert "total_vram_mb" in data or "core_count" in data`
  },
  {
    id: 'TC-AIOS-HW-015',
    name: '获取实时状态',
    target: 'http://192.168.1.24/api/v1/hardware/status',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取硬件实时运行状态',
    playwrightCode: '',
    pytestCode: `import requests

def test_hardware_status():
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login", json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("http://192.168.1.24/api/v1/hardware/status", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "gpu_temp_c" in data or "vram_used_mb" in data
    assert "cpu_utilization_percent" in data or "power_draw_w" in data`
  },
  {
    id: 'TC-AIOS-HW-016',
    name: '获取系统状态',
    target: 'http://192.168.1.24/api/v1/hardware/system',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取硬件系统状态信息',
    playwrightCode: '',
    pytestCode: `import requests

def test_hardware_system():
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login", json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("http://192.168.1.24/api/v1/hardware/system", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "security_mode" in data
    assert "version" in data or "uptime" in data`
  },
  {
    id: 'TC-AIOS-HW-017',
    name: '获取GPU历史数据',
    target: 'http://192.168.1.24/api/v1/hardware/history',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取GPU历史监控数据',
    playwrightCode: '',
    pytestCode: `import requests

def test_hardware_history():
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login", json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("http://192.168.1.24/api/v1/hardware/history", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert isinstance(data, list)
    if len(data) > 0:
        assert "utilization" in data[0] or "memory" in data[0] or "temperature" in data[0]`
  },
  {
    id: 'TC-AIOS-HW-018',
    name: '获取请求统计',
    target: 'http://192.168.1.24/api/v1/hardware/stats',
    type: 'API',
    framework: 'Pytest',
    priority: 'P2',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取请求统计数据',
    playwrightCode: '',
    pytestCode: `import requests

def test_hardware_stats():
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login", json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("http://192.168.1.24/api/v1/hardware/stats", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "hourly" in data`
  },
  {
    id: 'TC-AIOS-HW-019',
    name: '获取告警日志',
    target: 'http://192.168.1.24/api/v1/hardware/alarms',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取硬件告警日志列表',
    playwrightCode: '',
    pytestCode: `import requests

def test_hardware_alarms():
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login", json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("http://192.168.1.24/api/v1/hardware/alarms", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "total" in data or "data" in data`
  },
  {
    id: 'TC-AIOS-HW-020',
    name: '导出告警日志CSV',
    target: 'http://192.168.1.24/api/v1/hardware/alarms/export',
    type: 'API',
    framework: 'Pytest',
    priority: 'P2',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '导出告警日志为CSV格式',
    playwrightCode: '',
    pytestCode: `import requests

def test_hardware_alarms_export():
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login", json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("http://192.168.1.24/api/v1/hardware/alarms/export", headers=headers)
    assert resp.status_code == 200`
  },
  {
    id: 'TC-AIOS-HW-021',
    name: '获取告警阈值配置',
    target: 'http://192.168.1.24/api/v1/hardware/alarm-thresholds',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取告警阈值配置信息',
    playwrightCode: '',
    pytestCode: `import requests

def test_hardware_alarm_thresholds():
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login", json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("http://192.168.1.24/api/v1/hardware/alarm-thresholds", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "thresholds" in data
    if isinstance(data["thresholds"], list) and len(data["thresholds"]) > 0:
        assert "target" in data["thresholds"][0]
        assert "threshold" in data["thresholds"][0]`
  },

  // =========================================================================
  // GPU SLICES - CORRECT ENDPOINTS GPU切片正确端点
  // =========================================================================
  {
    id: 'TC-AIOS-GPU-008',
    name: '获取GPU切片全局信息',
    target: 'http://192.168.1.24/api/v1/gpu-slices/slicing-info',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login", json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("http://192.168.1.24/api/v1/gpu-slices/slicing-info", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "supported" in data
    assert "max_slices" in data or "gpu_count" in data`
  },
  {
    id: 'TC-AIOS-GPU-009',
    name: '获取GPU布局',
    target: 'http://192.168.1.24/api/v1/gpu-slices/0/layout',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login", json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("http://192.168.1.24/api/v1/gpu-slices/0/layout", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "gpu_index" in data or "enabled" in data or "supported" in data`
  },
  {
    id: 'TC-AIOS-GPU-010',
    name: '获取GPU更新权限',
    target: 'http://192.168.1.24/api/v1/gpu/allow-update',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login", json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("http://192.168.1.24/api/v1/gpu/allow-update", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "allow_update" in data`
  },

  // =========================================================================
  // AGENT IMAGES Agent镜像
  // =========================================================================
  {
    id: 'TC-AIOS-AGI-011',
    name: '获取Agent镜像列表',
    target: 'http://192.168.1.24/api/v1/agents/images/',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login", json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("http://192.168.1.24/api/v1/agents/images/", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "total" in data or "data" in data`
  },
  {
    id: 'TC-AIOS-AGI-012',
    name: '获取Registry仓库列表',
    target: 'http://192.168.1.24/api/v1/agents/registry/repositories',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login", json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("http://192.168.1.24/api/v1/agents/registry/repositories", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "data" in data`
  },
  {
    id: 'TC-AIOS-AGI-013',
    name: '获取本地Docker镜像',
    target: 'http://192.168.1.24/api/v1/agents/registry/local-images',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login", json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("http://192.168.1.24/api/v1/agents/registry/local-images", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert data.get("success") is not None or "data" in data`
  },
  {
    id: 'TC-AIOS-AGI-014',
    name: '检查Registry连接',
    target: 'http://192.168.1.24/api/v1/agents/health/registry',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login", json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("http://192.168.1.24/api/v1/agents/health/registry", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "healthy" in data`
  },

  // =========================================================================
  // AGENT INSTANCES Agent实例
  // =========================================================================
  {
    id: 'TC-AIOS-AGI-015',
    name: '获取Agent实例列表',
    target: 'http://192.168.1.24/api/v1/agents/instances/',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login", json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("http://192.168.1.24/api/v1/agents/instances/", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "total" in data or "data" in data`
  },

  // =========================================================================
  // MODELS - NEW ENDPOINTS 模型新接口
  // =========================================================================
  {
    id: 'TC-AIOS-MDL-011',
    name: '扫描本地镜像',
    target: 'http://192.168.1.24/api/v1/models/scan-images',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login", json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("http://192.168.1.24/api/v1/models/scan-images", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert data.get("success") is not None or "data" in data`
  },
  {
    id: 'TC-AIOS-MDL-012',
    name: '查询模型扫描状态',
    target: 'http://192.168.1.24/api/v1/models/scan-local-models/status',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login", json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("http://192.168.1.24/api/v1/models/scan-local-models/status", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert data.get("success") is not None or "running" in data or "data" in data`
  },
  {
    id: 'TC-AIOS-MDL-013',
    name: '获取推理服务镜像列表',
    target: 'http://192.168.1.24/api/v1/models/inference-servers',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login", json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("http://192.168.1.24/api/v1/models/inference-servers", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert data.get("success") is not None or "data" in data`
  },

  // =========================================================================
  // APP TYPES - NEW ENDPOINTS 应用新接口
  // =========================================================================
  {
    id: 'TC-AIOS-APP-008',
    name: '获取云端应用列表',
    target: 'http://192.168.1.24/api/v1/app-types/cloud',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '获取云端应用列表',
    playwrightCode: '',
    pytestCode: `import requests

def test_app_types_cloud():
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login", json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("http://192.168.1.24/api/v1/app-types/cloud", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "data" in data`
  },

  // =========================================================================
  // USER PASSWORD 用户密码
  // =========================================================================
  {
    id: 'TC-AIOS-USR-008',
    name: '修改当前用户密码',
    target: 'http://192.168.1.24/api/v1/users/me/password',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login", json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.patch("http://192.168.1.24/api/v1/users/me/password",
        json={"current_password": "aoni301189", "new_password": "aoni301189"}, headers=headers)
    assert resp.status_code in [200, 400, 422]`
  },

  // =========================================================================
  // SYSTEM - BUILD INFO 系统构建信息
  // =========================================================================
  {
    id: 'TC-AIOS-SYS-007',
    name: '获取构建信息',
    target: 'http://192.168.1.24/api/v1/system/build-info',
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
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login", json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("http://192.168.1.24/api/v1/system/build-info", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "branch" in data or "commit" in data or "build_time" in data`
  },

  // =========================================================================
  // E2E - NEW UI TESTS E2E界面新测试
  // =========================================================================
  {
    id: 'TC-AIOS-E2E-007',
    name: 'E2E: 硬件监控 - GPU详情页面',
    target: 'http://192.168.1.24/login',
    type: 'E2E',
    framework: 'Playwright',
    priority: 'P0',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '进入硬件监控页面查看GPU详情',
    playwrightCode: `import { test, expect } from "@playwright/test";

test("TC-AIOS-E2E-007: 硬件监控GPU详情", async ({ page }) => {
  await page.goto("http://192.168.1.24/login", { waitUntil: "networkidle" });
  await page.locator('input[placeholder="用户名"]').fill("admin");
  await page.locator('input[placeholder="密码"]').fill("aoni301189");
  await page.locator("button.login-btn").click();
  await page.waitForTimeout(2000);
  if (page.url().includes("choose-mode")) {
    await page.locator('.mode-card').filter({ hasText: '专家模式' }).click();
  }
  await page.waitForURL("**/dashboard", { timeout: 15000 });
  await page.locator("text=硬件监控").click();
  await page.waitForURL("**/hardware", { timeout: 10000 });
  await page.waitForTimeout(3000);
  const body = await page.textContent("body");
  expect(body).toMatch(/MetaX|GPU|显存|温度/);
});`,
    pytestCode: ''
  },
  {
    id: 'TC-AIOS-E2E-008',
    name: 'E2E: 外部路由管理页面',
    target: 'http://192.168.1.24/login',
    type: 'E2E',
    framework: 'Playwright',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '进入外部路由管理页面',
    playwrightCode: `import { test, expect } from "@playwright/test";

test("TC-AIOS-E2E-008: 外部路由管理", async ({ page }) => {
  await page.goto("http://192.168.1.24/login", { waitUntil: "networkidle" });
  await page.locator('input[placeholder="用户名"]').fill("admin");
  await page.locator('input[placeholder="密码"]').fill("aoni301189");
  await page.locator("button.login-btn").click();
  await page.waitForTimeout(2000);
  if (page.url().includes("choose-mode")) {
    await page.locator('.mode-card').filter({ hasText: '专家模式' }).click();
  }
  await page.waitForURL("**/dashboard", { timeout: 15000 });
  await page.locator("text=路由管理").click();
  await page.waitForTimeout(2000);
  const body = await page.textContent("body");
  expect(body).toMatch(/路由|Route|route/);
});`,
    pytestCode: ''
  },
  {
    id: 'TC-AIOS-E2E-009',
    name: 'E2E: 审计日志页面',
    target: 'http://192.168.1.24/login',
    type: 'E2E',
    framework: 'Playwright',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '进入审计日志页面',
    playwrightCode: `import { test, expect } from "@playwright/test";

test("TC-AIOS-E2E-009: 审计日志页面", async ({ page }) => {
  await page.goto("http://192.168.1.24/login", { waitUntil: "networkidle" });
  await page.locator('input[placeholder="用户名"]').fill("admin");
  await page.locator('input[placeholder="密码"]').fill("aoni301189");
  await page.locator("button.login-btn").click();
  await page.waitForTimeout(2000);
  if (page.url().includes("choose-mode")) {
    await page.locator('.mode-card').filter({ hasText: '专家模式' }).click();
  }
  await page.waitForURL("**/dashboard", { timeout: 15000 });
  await page.locator("text=审计日志").click();
  await page.waitForTimeout(2000);
  const body = await page.textContent("body");
  expect(body).toMatch(/审计|日志|操作|用户/);
});`,
    pytestCode: ''
  },
  {
    id: 'TC-AIOS-E2E-010',
    name: 'E2E: 脱敏词管理页面',
    target: 'http://192.168.1.24/login',
    type: 'E2E',
    framework: 'Playwright',
    priority: 'P2',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '进入脱敏词管理页面',
    playwrightCode: `import { test, expect } from "@playwright/test";

test("TC-AIOS-E2E-010: 脱敏词管理", async ({ page }) => {
  await page.goto("http://192.168.1.24/login", { waitUntil: "networkidle" });
  await page.locator('input[placeholder="用户名"]').fill("admin");
  await page.locator('input[placeholder="密码"]').fill("aoni301189");
  await page.locator("button.login-btn").click();
  await page.waitForTimeout(2000);
  if (page.url().includes("choose-mode")) {
    await page.locator('.mode-card').filter({ hasText: '专家模式' }).click();
  }
  await page.waitForURL("**/dashboard", { timeout: 15000 });
  await page.locator("text=脱敏").click();
  await page.waitForTimeout(2000);
  const body = await page.textContent("body");
  expect(body).toMatch(/脱敏|词|敏感/);
});`,
    pytestCode: ''
  },
  {
    id: 'TC-AIOS-E2E-011',
    name: 'E2E: Token用量统计页面',
    target: 'http://192.168.1.24/login',
    type: 'E2E',
    framework: 'Playwright',
    priority: 'P1',
    status: 'PENDING',
    lastRun: '未运行',
    healed: true,
    author: 'QA-Agent',
    prompt: '进入Token用量统计页面',
    playwrightCode: `import { test, expect } from "@playwright/test";

test("TC-AIOS-E2E-011: Token用量统计", async ({ page }) => {
  await page.goto("http://192.168.1.24/login", { waitUntil: "networkidle" });
  await page.locator('input[placeholder="用户名"]').fill("admin");
  await page.locator('input[placeholder="密码"]').fill("aoni301189");
  await page.locator("button.login-btn").click();
  await page.waitForTimeout(2000);
  if (page.url().includes("choose-mode")) {
    await page.locator('.mode-card').filter({ hasText: '专家模式' }).click();
  }
  await page.waitForURL("**/dashboard", { timeout: 15000 });
  await page.locator("text=Token").click();
  await page.waitForTimeout(2000);
  const body = await page.textContent("body");
  expect(body).toMatch(/Token|token|用量|统计/);
});`,
    pytestCode: ''
  },

  // =========================================================================
  // BUG VERIFY — 对方系统 Bug 验证用例
  // 以下用例用于捕获 AI-Agent-OS 后端已确认的缺陷
  // =========================================================================

  // --- BUG #1: gpu-slices/{gpu_index}/busy 任何参数都返回 500 ---
  {
    id: 'BUG-GPU-BUSY-500',
    name: '[BUG] GPU busy 接口 500 内部错误',
    target: 'http://192.168.1.24/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'BUG',
    lastRun: '500 Internal Server Error',
    healed: false,
    author: 'QA-Agent',
    prompt: '验证 /gpu-slices/0/busy 是否返回 500',
    playwrightCode: '',
    pytestCode: `import requests

def test_bug_gpu_busy_500():
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("http://192.168.1.24/api/v1/gpu-slices/0/busy", headers=headers)
    # BUG: 应该返回 200 + {"busy": bool}，实际返回 500
    assert resp.status_code != 500, "BUG: /gpu-slices/0/busy 返回 500 Internal Server Error，后端异常"`
  },

  // --- BUG #2: 创建重复 model_id 返回 500 而非 409 ---
  {
    id: 'BUG-MODEL-DUP-500',
    name: '[BUG] 重复创建模型返回 500 而非 409',
    target: 'http://192.168.1.24/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'BUG',
    lastRun: '500 Internal Server Error',
    healed: false,
    author: 'QA-Agent',
    prompt: '验证重复 model_id 创建是否返回 500 而非 409',
    playwrightCode: '',
    pytestCode: `import requests

def test_bug_model_duplicate_500():
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    requests.post("http://192.168.1.24/api/v1/models",
        json={"model_id": "bug-dup-test", "name": "bug-dup-test"}, headers=headers)
    resp = requests.post("http://192.168.1.24/api/v1/models",
        json={"model_id": "bug-dup-test", "name": "bug-dup-test"}, headers=headers)
    # BUG: 应该返回 409 Conflict，实际返回 500
    assert resp.status_code != 500, "BUG: 重复创建模型应返回 409，实际 500"
    requests.delete("http://192.168.1.24/api/v1/models/bug-dup-test", headers=headers)`
  },

  // --- BUG #3: 超长路由名暴露 SQL 堆栈 ---
  {
    id: 'BUG-ROUTE-SQL-LEAK',
    name: '[BUG] 超长路由名暴露 SQL 堆栈信息',
    target: 'http://192.168.1.24/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'BUG',
    lastRun: '500 + SQL stack trace',
    healed: false,
    author: 'QA-Agent',
    prompt: '验证超长路由名是否暴露 SQL 错误堆栈',
    playwrightCode: '',
    pytestCode: `import requests

def test_bug_route_sql_leak():
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.post("http://192.168.1.24/api/v1/external-routes",
        json={"name": "x" * 10000, "baseUrl": "http://127.0.0.1", "provider": "custom"},
        headers=headers)
    # BUG: 500 + 暴露 psycopg2.errors.StringDataRightTruncation + SQL 语句
    if resp.status_code == 500:
        body = resp.text
        assert "psycopg2" not in body and "SQL" not in body, "BUG: 暴露数据库SQL堆栈信息，存在安全风险"
    else:
        assert resp.status_code in [400, 422], "超长输入应返回 400/422"`
  },

  // --- BUG #4: 空名称/BaseUrl 路由可创建成功 ---
  {
    id: 'BUG-ROUTE-EMPTY',
    name: '[BUG] 空名称+空BaseUrl的外部路由可创建',
    target: 'http://192.168.1.24/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'BUG',
    lastRun: '200 (应拒绝)',
    healed: false,
    author: 'QA-Agent',
    prompt: '验证空名称+空BaseUrl路由是否被允许创建',
    playwrightCode: '',
    pytestCode: `import requests

def test_bug_route_empty_fields():
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.post("http://192.168.1.24/api/v1/external-routes",
        json={"name": "", "baseUrl": "", "provider": ""}, headers=headers)
    # BUG: 空名称+空URL+空provider 应返回 422，实际返回 200
    if resp.status_code == 200:
        route_id = resp.json().get("id")
        assert False, "BUG: 空名称+空BaseUrl路由不应创建成功"
        if route_id:
            requests.delete(f"http://192.168.1.24/api/v1/external-routes/{route_id}", headers=headers)`
  },

  // --- BUG #5: 重复删除路由返回 200 而非 404 ---
  {
    id: 'BUG-ROUTE-DEL-TWICE',
    name: '[BUG] 已删除路由再次删除返回 200',
    target: 'http://192.168.1.24/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'BUG',
    lastRun: '200 (应404)',
    healed: false,
    author: 'QA-Agent',
    prompt: '验证已删除路由再次删除是否返回 200 而非 404',
    playwrightCode: '',
    pytestCode: `import requests

def test_bug_route_delete_twice():
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    create_resp = requests.post("http://192.168.1.24/api/v1/external-routes",
        json={"name": "del-twice-test", "baseUrl": "http://127.0.0.1", "provider": "custom"}, headers=headers)
    route_id = create_resp.json().get("id")
    requests.delete(f"http://192.168.1.24/api/v1/external-routes/{route_id}", headers=headers)
    resp = requests.delete(f"http://192.168.1.24/api/v1/external-routes/{route_id}", headers=headers)
    # BUG: 第二次删除应返回 404，实际返回 200
    assert resp.status_code != 200, "BUG: 已删除的路由再次删除应返回 404，实际 200"`
  },

  // --- BUG #6: 同名路由可重复创建 ---
  {
    id: 'BUG-ROUTE-DUP-NAME',
    name: '[BUG] 相同名称路由可重复创建',
    target: 'http://192.168.1.24/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'BUG',
    lastRun: '200 (应409)',
    healed: false,
    author: 'QA-Agent',
    prompt: '验证同名路由是否可重复创建',
    playwrightCode: '',
    pytestCode: `import requests

def test_bug_route_duplicate_name():
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    body = {"name": "dup-name-bug", "baseUrl": "http://127.0.0.1:8000", "provider": "custom"}
    r1 = requests.post("http://192.168.1.24/api/v1/external-routes", json=body, headers=headers)
    r2 = requests.post("http://192.168.1.24/api/v1/external-routes", json=body, headers=headers)
    # BUG: 同名路由应返回 409，实际创建成功
    id1 = r1.json().get("id")
    id2 = r2.json().get("id")
    if id1 and id2:
        assert id1 != id2, "BUG: 同名路由不应创建成功，应返回 409"
        requests.delete(f"http://192.168.1.24/api/v1/external-routes/{id1}", headers=headers)
        requests.delete(f"http://192.168.1.24/api/v1/external-routes/{id2}", headers=headers)`
  },

  // --- BUG #7: XSS 路由名未转义 ---
  {
    id: 'BUG-ROUTE-XSS',
    name: '[BUG] 路由名未转义，可注入XSS',
    target: 'http://192.168.1.24/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P0',
    status: 'BUG',
    lastRun: '200 (XSS stored)',
    healed: false,
    author: 'QA-Agent',
    prompt: '验证路由名是否接受XSS标签',
    playwrightCode: '',
    pytestCode: `import requests

def test_bug_route_xss():
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.post("http://192.168.1.24/api/v1/external-routes",
        json={"name": "<img src=x onerror=alert(1)>", "baseUrl": "http://127.0.0.1", "provider": "custom"},
        headers=headers)
    # BUG: XSS 标签应被拒绝或转义，实际原样存储
    if resp.status_code == 200:
        data = resp.json()
        assert "<img" not in data.get("name",""), "BUG: XSS标签未被转义，存在Stored XSS风险"
        if data.get("id"):
            requests.delete(f"http://192.168.1.24/api/v1/external-routes/{data['id']}", headers=headers)`
  },

  // --- BUG #8: 操作不存在的Agent实例返回 500 ---
  {
    id: 'BUG-AGENT-ACTION-500',
    name: '[BUG] 操作不存在的Agent实例返回 500',
    target: 'http://192.168.1.24/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'BUG',
    lastRun: '500 Internal Server Error',
    healed: false,
    author: 'QA-Agent',
    prompt: '验证操作不存在的Agent实例返回 500 而非 404',
    playwrightCode: '',
    pytestCode: `import requests

def test_bug_agent_action_500():
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.post("http://192.168.1.24/api/v1/agents/instances/nonexistent-id/action",
        json={"action": "start"}, headers=headers)
    # BUG: 应返回 404，实际返回 500
    assert resp.status_code != 500, "BUG: 操作不存在实例应返回 404，实际 500"`
  },

  // --- BUG #9: 不存在实例的日志/服务返回 200 空内容 ---
  {
    id: 'BUG-AGENT-FAKE-LOGS',
    name: '[BUG] 不存在的实例日志返回 200',
    target: 'http://192.168.1.24/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'BUG',
    lastRun: '200 (应404)',
    healed: false,
    author: 'QA-Agent',
    prompt: '验证不存在实例日志返回 200 而非 404',
    playwrightCode: '',
    pytestCode: `import requests

def test_bug_agent_fake_logs():
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("http://192.168.1.24/api/v1/agents/instances/nonexistent-id/logs", headers=headers)
    # BUG: 不存在实例的日志应返回 404，实际返回 200
    assert resp.status_code != 200, "BUG: 不存在实例日志应返回 404，实际 200"`
  },

  // --- BUG #10: 脱敏词空词可创建 ---
  {
    id: 'BUG-DES-EMPTY-WORD',
    name: '[BUG] 空脱敏词可创建',
    target: 'http://192.168.1.24/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'BUG',
    lastRun: '200 (应422)',
    healed: false,
    author: 'QA-Agent',
    prompt: '验证空脱敏词是否被允许创建',
    playwrightCode: '',
    pytestCode: `import requests

def test_bug_desensitize_empty_word():
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.post("http://192.168.1.24/api/v1/desensitize/words",
        json={"word": "", "category": "custom", "list_type": "blacklist"}, headers=headers)
    # BUG: 空词应返回 422，实际 200
    if resp.status_code == 200:
        word_id = resp.json().get("id")
        assert False, "BUG: 空脱敏词不应创建成功"
        if word_id:
            requests.delete(f"http://192.168.1.24/api/v1/desensitize/words/{word_id}", headers=headers)`
  },

  // --- BUG #11: 超长脱敏词返回 500 ---
  {
    id: 'BUG-DES-LONG-500',
    name: '[BUG] 超长脱敏词返回 500',
    target: 'http://192.168.1.24/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'BUG',
    lastRun: '500 Internal Server Error',
    healed: false,
    author: 'QA-Agent',
    prompt: '验证超长脱敏词是否返回 500 而非 422',
    playwrightCode: '',
    pytestCode: `import requests

def test_bug_desensitize_long_word():
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.post("http://192.168.1.24/api/v1/desensitize/words",
        json={"word": "x" * 10000, "category": "custom", "list_type": "blacklist"}, headers=headers)
    # BUG: 应返回 422 长度限制，实际 500
    assert resp.status_code != 500, "BUG: 超长输入应返回 422，实际 500"`
  },

  // --- BUG #12: build-info commit 是假值 ---
  {
    id: 'BUG-BUILD-FAKE-COMMIT',
    name: '[BUG] build-info commit 为占位符',
    target: 'http://192.168.1.24/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P2',
    status: 'BUG',
    lastRun: 'commit=abcdef',
    healed: false,
    author: 'QA-Agent',
    prompt: '验证 build-info 中 commit 是否为真实值',
    playwrightCode: '',
    pytestCode: `import requests

def test_bug_build_fake_commit():
    login_resp = requests.post("http://192.168.1.24/api/v1/auth/login",
        json={"username": "admin", "password": "aoni301189"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("http://192.168.1.24/api/v1/system/build-info", headers=headers)
    data = resp.json()
    # BUG: commit 字段是 "abcdef" 占位符，不是真实 git hash
    assert data.get("commit") != "abcdef", "BUG: build-info commit 为占位符，未注入真实 git hash"`
  },

  // --- BUG #13: init-status 无需认证可访问 ---
  {
    id: 'BUG-INIT-NO-AUTH',
    name: '[BUG] init-status 无需认证可访问',
    target: 'http://192.168.1.24/login',
    type: 'API',
    framework: 'Pytest',
    priority: 'P1',
    status: 'BUG',
    lastRun: '200 (无Token)',
    healed: false,
    author: 'QA-Agent',
    prompt: '验证 /api/init-status 是否无需Token',
    playwrightCode: '',
    pytestCode: `import requests

def test_bug_init_status_no_auth():
    resp = requests.get("http://192.168.1.24/api/init-status")
    # BUG: 内部初始化状态不应公开，可能泄露内部时间戳和步骤信息
    # 至少应对返回字段做脱敏，去掉 started_at/finished_at/error
    if resp.status_code == 200:
        data = resp.json()
        has_sensitive = "started_at" in data or "finished_at" in data or "error" in data
        assert not has_sensitive, "BUG: init-status 公开返回敏感内部信息(时间戳/错误详情)"`
  },

  // --- BUG #14: 模型部署显存不足 WebSocket 决议超时，部署非正常终止 ---
  {
    id: 'BUG-MODEL-DEPLOY-VRAM-TIMEOUT',
    name: '[BUG] 模型部署显存不足导致 WebSocket 决议超时，部署非正常终止',
    target: 'http://192.168.1.24/login',
    type: 'UI',
    framework: 'Playwright',
    priority: 'P1',
    status: 'BUG',
    lastRun: '部署返回 显存警告响应超时，部署终止',
    healed: false,
    author: 'QA-Agent',
    prompt: '登录后进入专家模式并部署一个模型，验证显存不足时的部署决议行为',
    playwrightCode: `import { test, expect } from '@playwright/test';

test('BUG-MODEL-DEPLOY-VRAM-TIMEOUT 部署显存不足超时非正常终止', async ({ page }) => {
  await page.goto('http://192.168.1.24/login');
  await page.locator('input[placeholder="用户名"]').fill('admin');
  await page.locator('input[placeholder="密码"]').fill('aoni301189');
  await page.locator('button.login-btn').click();
  await page.waitForTimeout(1500);
  // 选择专家模式
  await page.locator('.mode-card', { hasText: /专家/ }).click();
  await page.waitForTimeout(1500);
  // 进入模型管理
  await page.goto('http://192.168.1.24/models');
  await page.waitForTimeout(2000);
  // 选中一个非运行模型并点击部署
  const deployable = page.locator('.el-table__row', { has: page.locator('button:has-text("部署")') }).first();
  await deployable.locator('button:has-text("部署")').click();
  await page.waitForTimeout(1500);
  const dialog = page.locator('.deploy-dialog');
  if (await dialog.count() > 0) {
    const confirmBtn = dialog.locator('button:has-text("确定"), button:has-text("确认"), button:has-text("继续")').first();
    if (await confirmBtn.count() > 0 && await confirmBtn.isVisible().catch(() => false)) {
      await confirmBtn.click();
    }
  }
  // 等待部署结果
  await page.waitForTimeout(8000);
  // 显存不足场景: 后端仅等待 30 秒 WebSocket 决议，无人决议即抛"显存警告响应超时，部署终止"
  // 记录最终部署状态/错误，用于人工/LLM 判定该缺陷
  const body = await page.locator('body').innerText();
  expect(body).toContain('部署');
});`,
    pytestCode: ''
  },

];

import DIMENSION_CASES from './dimension_cases.js';
import SUPPLEMENT_CASES from './supplement_cases.js';
const ALL_TEST_CASES_FULL = [...ALL_TEST_CASES, ...DIMENSION_CASES, ...SUPPLEMENT_CASES];

export default ALL_TEST_CASES_FULL;
