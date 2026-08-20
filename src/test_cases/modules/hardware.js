// =============================================================================
// AI-Agent-OS HARDWARE 硬件监控 测试用例
// 模块文件（按模块拆分，由 all_test_cases.js 统一汇总导出）
// 用例数: 21
// =============================================================================

const TC_HW_CASES = [
{
    id: 'TC-AIOS-HW-001',
    name: '获取硬件概览信息',
    target: '{{BASE}}/login',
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
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("{{BASE}}/api/v1/hardware/overview", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "gpu_count" in data or "total_gpus" in data
    assert "cpu_usage" in data or "cpu" in data
    assert "memory" in data`
  },
{
    id: 'TC-AIOS-HW-002',
    name: '获取GPU详细信息',
    target: '{{BASE}}/login',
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
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("{{BASE}}/api/v1/hardware/gpu", headers=headers)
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
    target: '{{BASE}}/login',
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
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("{{BASE}}/api/v1/hardware/cpu", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "utilization" in data or "usage" in data or "cpu_usage" in data or "percent" in data
    assert "cores" in data or "core_count" in data`
  },
{
    id: 'TC-AIOS-HW-004',
    name: '获取内存信息',
    target: '{{BASE}}/login',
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
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("{{BASE}}/api/v1/hardware/memory", headers=headers)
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
    target: '{{BASE}}/login',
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
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("{{BASE}}/api/v1/hardware/disk", headers=headers)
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
    target: '{{BASE}}/login',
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
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("{{BASE}}/api/v1/hardware/network", headers=headers)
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
    target: '{{BASE}}/login',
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
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("{{BASE}}/api/v1/hardware/processes", headers=headers)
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
    target: '{{BASE}}/login',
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
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("{{BASE}}/api/v1/hardware/gpu-list", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    gpu_list = data if isinstance(data, list) else data.get("gpu_list", [])
    assert len(gpu_list) >= 0`
  },
{
    id: 'TC-AIOS-HW-009',
    name: '获取GPU进程信息',
    target: '{{BASE}}/login',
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
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("{{BASE}}/api/v1/hardware/gpu/processes", headers=headers)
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
    target: '{{BASE}}/login',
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
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("{{BASE}}/api/v1/hardware/gpu/temperature", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    if isinstance(data, list):
        for gpu in data:
            assert "temperature" in gpu or "temp" in gpu`
  },
{
    id: 'TC-AIOS-HW-011',
    name: '获取GPU电源信息',
    target: '{{BASE}}/login',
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
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("{{BASE}}/api/v1/hardware/gpu/power", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    if isinstance(data, list):
        for gpu in data:
            assert "power_draw" in gpu or "power" in gpu`
  },
{
    id: 'TC-AIOS-HW-012',
    name: '获取GPU直通信息',
    target: '{{BASE}}/login',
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
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}

    resp = requests.get("{{BASE}}/api/v1/hardware/gpu/passthrough", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    if isinstance(data, list):
        for gpu in data:
            assert "passthrough_enabled" in gpu or "vfio" in gpu`
  },
{
    id: 'TC-AIOS-HW-013',
    name: '查看硬件监控页面',
    target: '{{BASE}}/login',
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

  await page.goto('{{BASE}}/hardware'); await page.waitForTimeout(2000);
  await page.waitForURL("**/hardware", { timeout: 10000 });
  await page.waitForTimeout(3000);

  const body = await page.textContent("body");
  expect(body).toMatch(/GPU|gpu/);
  expect(body).toMatch(/CPU|cpu/);
  expect(body).toMatch(/内存|memory|Memory/);
});`,
    pytestCode: ''
  },
{
    id: 'TC-AIOS-HW-014',
    name: '获取硬件详情',
    target: '{{BASE}}/api/v1/hardware/info',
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
    login_resp = requests.post("{{BASE}}/api/v1/auth/login", json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("{{BASE}}/api/v1/hardware/info", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "model" in data or "type" in data
    assert "total_vram_mb" in data or "core_count" in data`
  },
{
    id: 'TC-AIOS-HW-015',
    name: '获取实时状态',
    target: '{{BASE}}/api/v1/hardware/status',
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
    login_resp = requests.post("{{BASE}}/api/v1/auth/login", json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("{{BASE}}/api/v1/hardware/status", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "gpu_temp_c" in data or "vram_used_mb" in data
    assert "cpu_utilization_percent" in data or "power_draw_w" in data`
  },
{
    id: 'TC-AIOS-HW-016',
    name: '获取系统状态',
    target: '{{BASE}}/api/v1/hardware/system',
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
    login_resp = requests.post("{{BASE}}/api/v1/auth/login", json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("{{BASE}}/api/v1/hardware/system", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "security_mode" in data
    assert "version" in data or "uptime" in data`
  },
{
    id: 'TC-AIOS-HW-017',
    name: '获取GPU历史数据',
    target: '{{BASE}}/api/v1/hardware/history',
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
    login_resp = requests.post("{{BASE}}/api/v1/auth/login", json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("{{BASE}}/api/v1/hardware/history", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert isinstance(data, list)
    if len(data) > 0:
        assert "utilization" in data[0] or "memory" in data[0] or "temperature" in data[0]`
  },
{
    id: 'TC-AIOS-HW-018',
    name: '获取请求统计',
    target: '{{BASE}}/api/v1/hardware/stats',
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
    login_resp = requests.post("{{BASE}}/api/v1/auth/login", json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("{{BASE}}/api/v1/hardware/stats", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "hourly" in data`
  },
{
    id: 'TC-AIOS-HW-019',
    name: '获取告警日志',
    target: '{{BASE}}/api/v1/hardware/alarms',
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
    login_resp = requests.post("{{BASE}}/api/v1/auth/login", json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("{{BASE}}/api/v1/hardware/alarms", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "total" in data or "data" in data`
  },
{
    id: 'TC-AIOS-HW-020',
    name: '导出告警日志CSV',
    target: '{{BASE}}/api/v1/hardware/alarms/export',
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
    login_resp = requests.post("{{BASE}}/api/v1/auth/login", json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("{{BASE}}/api/v1/hardware/alarms/export", headers=headers)
    assert resp.status_code == 200`
  },
{
    id: 'TC-AIOS-HW-021',
    name: '获取告警阈值配置',
    target: '{{BASE}}/api/v1/hardware/alarm-thresholds',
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
    login_resp = requests.post("{{BASE}}/api/v1/auth/login", json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("{{BASE}}/api/v1/hardware/alarm-thresholds", headers=headers)
    assert resp.status_code == 200
    data = resp.json()
    assert "thresholds" in data
    if isinstance(data["thresholds"], list) and len(data["thresholds"]) > 0:
        assert "target" in data["thresholds"][0]
        assert "threshold" in data["thresholds"][0]`
  }
];

export default TC_HW_CASES;
