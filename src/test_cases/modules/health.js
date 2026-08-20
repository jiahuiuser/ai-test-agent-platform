// =============================================================================
// AI-Agent-OS HEALTH 健康检查与初始化 测试用例
// 模块文件（按模块拆分，由 all_test_cases.js 统一汇总导出）
// 用例数: 2
// =============================================================================

const TC_HEL_CASES = [
{
    id: 'TC-AIOS-HEL-001',
    name: '健康检查',
    target: '{{BASE}}/api/health',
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
    resp = requests.get("{{BASE}}/api/health")
    assert resp.status_code == 200
    data = resp.json()
    assert data["status"] == "healthy"
    assert "version" in data`
  },
{
    id: 'TC-AIOS-HEL-002',
    name: '初始化状态检查',
    target: '{{BASE}}/api/init-status',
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
    resp = requests.get("{{BASE}}/api/init-status")
    assert resp.status_code == 200
    data = resp.json()
    assert "initialized" in data
    assert "progress" in data`
  }
];

export default TC_HEL_CASES;
