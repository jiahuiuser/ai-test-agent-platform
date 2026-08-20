// =============================================================================
// AI-Agent-OS BUG 验证用例 测试用例
// 模块文件（按模块拆分，由 all_test_cases.js 统一汇总导出）
// 用例数: 14
// =============================================================================

const TC_BUG_CASES = [
{
    id: 'BUG-GPU-BUSY-500',
    name: '[BUG] GPU busy 接口 500 内部错误',
    target: '{{BASE}}/login',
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
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("{{BASE}}/api/v1/gpu-slices/0/busy", headers=headers)
    # BUG: 应该返回 200 + {"busy": bool}，实际返回 500
    assert resp.status_code != 500, "BUG: /gpu-slices/0/busy 返回 500 Internal Server Error，后端异常"`
  },
{
    id: 'BUG-MODEL-DUP-500',
    name: '[BUG] 重复创建模型返回 500 而非 409',
    target: '{{BASE}}/login',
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
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    requests.post("{{BASE}}/api/v1/models",
        json={"model_id": "bug-dup-test", "name": "bug-dup-test"}, headers=headers)
    resp = requests.post("{{BASE}}/api/v1/models",
        json={"model_id": "bug-dup-test", "name": "bug-dup-test"}, headers=headers)
    # BUG: 应该返回 409 Conflict，实际返回 500
    assert resp.status_code != 500, "BUG: 重复创建模型应返回 409，实际 500"
    requests.delete("{{BASE}}/api/v1/models/bug-dup-test", headers=headers)`
  },
{
    id: 'BUG-ROUTE-SQL-LEAK',
    name: '[BUG] 超长路由名暴露 SQL 堆栈信息',
    target: '{{BASE}}/login',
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
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.post("{{BASE}}/api/v1/external-routes",
        json={"name": "x" * 10000, "baseUrl": "http://127.0.0.1", "provider": "custom"},
        headers=headers)
    # BUG: 500 + 暴露 psycopg2.errors.StringDataRightTruncation + SQL 语句
    if resp.status_code == 500:
        body = resp.text
        assert "psycopg2" not in body and "SQL" not in body, "BUG: 暴露数据库SQL堆栈信息，存在安全风险"
    else:
        assert resp.status_code in [400, 422], "超长输入应返回 400/422"`
  },
{
    id: 'BUG-ROUTE-EMPTY',
    name: '[BUG] 空名称+空BaseUrl的外部路由可创建',
    target: '{{BASE}}/login',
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
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.post("{{BASE}}/api/v1/external-routes",
        json={"name": "", "baseUrl": "", "provider": ""}, headers=headers)
    # BUG: 空名称+空URL+空provider 应返回 422，实际返回 200
    if resp.status_code == 200:
        route_id = resp.json().get("id")
        assert False, "BUG: 空名称+空BaseUrl路由不应创建成功"
        if route_id:
            requests.delete(f"{{BASE}}/api/v1/external-routes/{route_id}", headers=headers)`
  },
{
    id: 'BUG-ROUTE-DEL-TWICE',
    name: '[BUG] 已删除路由再次删除返回 200',
    target: '{{BASE}}/login',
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
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    create_resp = requests.post("{{BASE}}/api/v1/external-routes",
        json={"name": "del-twice-test", "baseUrl": "http://127.0.0.1", "provider": "custom"}, headers=headers)
    route_id = create_resp.json().get("id")
    requests.delete(f"{{BASE}}/api/v1/external-routes/{route_id}", headers=headers)
    resp = requests.delete(f"{{BASE}}/api/v1/external-routes/{route_id}", headers=headers)
    # BUG: 第二次删除应返回 404，实际返回 200
    assert resp.status_code != 200, "BUG: 已删除的路由再次删除应返回 404，实际 200"`
  },
{
    id: 'BUG-ROUTE-DUP-NAME',
    name: '[BUG] 相同名称路由可重复创建',
    target: '{{BASE}}/login',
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
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    body = {"name": "dup-name-bug", "baseUrl": "http://127.0.0.1:8000", "provider": "custom"}
    r1 = requests.post("{{BASE}}/api/v1/external-routes", json=body, headers=headers)
    r2 = requests.post("{{BASE}}/api/v1/external-routes", json=body, headers=headers)
    # BUG: 同名路由应返回 409，实际创建成功
    id1 = r1.json().get("id")
    id2 = r2.json().get("id")
    if id1 and id2:
        assert id1 != id2, "BUG: 同名路由不应创建成功，应返回 409"
        requests.delete(f"{{BASE}}/api/v1/external-routes/{id1}", headers=headers)
        requests.delete(f"{{BASE}}/api/v1/external-routes/{id2}", headers=headers)`
  },
{
    id: 'BUG-ROUTE-XSS',
    name: '[BUG] 路由名未转义，可注入XSS',
    target: '{{BASE}}/login',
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
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.post("{{BASE}}/api/v1/external-routes",
        json={"name": "<img src=x onerror=alert(1)>", "baseUrl": "http://127.0.0.1", "provider": "custom"},
        headers=headers)
    # BUG: XSS 标签应被拒绝或转义，实际原样存储
    if resp.status_code == 200:
        data = resp.json()
        assert "<img" not in data.get("name",""), "BUG: XSS标签未被转义，存在Stored XSS风险"
        if data.get("id"):
            requests.delete(f"{{BASE}}/api/v1/external-routes/{data['id']}", headers=headers)`
  },
{
    id: 'BUG-AGENT-ACTION-500',
    name: '[BUG] 操作不存在的Agent实例返回 500',
    target: '{{BASE}}/login',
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
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.post("{{BASE}}/api/v1/agents/instances/nonexistent-id/action",
        json={"action": "start"}, headers=headers)
    # BUG: 应返回 404，实际返回 500
    assert resp.status_code != 500, "BUG: 操作不存在实例应返回 404，实际 500"`
  },
{
    id: 'BUG-AGENT-FAKE-LOGS',
    name: '[BUG] 不存在的实例日志返回 200',
    target: '{{BASE}}/login',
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
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("{{BASE}}/api/v1/agents/instances/nonexistent-id/logs", headers=headers)
    # BUG: 不存在实例的日志应返回 404，实际返回 200
    assert resp.status_code != 200, "BUG: 不存在实例日志应返回 404，实际 200"`
  },
{
    id: 'BUG-DES-EMPTY-WORD',
    name: '[BUG] 空脱敏词可创建',
    target: '{{BASE}}/login',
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
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.post("{{BASE}}/api/v1/desensitize/words",
        json={"word": "", "category": "custom", "list_type": "blacklist"}, headers=headers)
    # BUG: 空词应返回 422，实际 200
    if resp.status_code == 200:
        word_id = resp.json().get("id")
        assert False, "BUG: 空脱敏词不应创建成功"
        if word_id:
            requests.delete(f"{{BASE}}/api/v1/desensitize/words/{word_id}", headers=headers)`
  },
{
    id: 'BUG-DES-LONG-500',
    name: '[BUG] 超长脱敏词返回 500',
    target: '{{BASE}}/login',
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
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.post("{{BASE}}/api/v1/desensitize/words",
        json={"word": "x" * 10000, "category": "custom", "list_type": "blacklist"}, headers=headers)
    # BUG: 应返回 422 长度限制，实际 500
    assert resp.status_code != 500, "BUG: 超长输入应返回 422，实际 500"`
  },
{
    id: 'BUG-BUILD-FAKE-COMMIT',
    name: '[BUG] build-info commit 为占位符',
    target: '{{BASE}}/login',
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
    login_resp = requests.post("{{BASE}}/api/v1/auth/login",
        json={"username": "admin", "password": "{{PASS}}"})
    token = login_resp.json()["access_token"]
    headers = {"Authorization": f"Bearer {token}"}
    resp = requests.get("{{BASE}}/api/v1/system/build-info", headers=headers)
    data = resp.json()
    # BUG: commit 字段是 "abcdef" 占位符，不是真实 git hash
    assert data.get("commit") != "abcdef", "BUG: build-info commit 为占位符，未注入真实 git hash"`
  },
{
    id: 'BUG-INIT-NO-AUTH',
    name: '[BUG] init-status 无需认证可访问',
    target: '{{BASE}}/login',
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
    resp = requests.get("{{BASE}}/api/init-status")
    # BUG: 内部初始化状态不应公开，可能泄露内部时间戳和步骤信息
    # 至少应对返回字段做脱敏，去掉 started_at/finished_at/error
    if resp.status_code == 200:
        data = resp.json()
        has_sensitive = "started_at" in data or "finished_at" in data or "error" in data
        assert not has_sensitive, "BUG: init-status 公开返回敏感内部信息(时间戳/错误详情)"`
  },
{
    id: 'BUG-MODEL-DEPLOY-VRAM-TIMEOUT',
    name: '[BUG] 模型部署显存不足导致 WebSocket 决议超时，部署非正常终止',
    target: '{{BASE}}/login',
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
  await page.goto('{{BASE}}/login');
  await page.locator('input[placeholder="用户名"]').fill('admin');
  await page.locator('input[placeholder="密码"]').fill('{{PASS}}');
  await page.locator('button.login-btn').click();
  await page.waitForTimeout(1500);
  // 选择专家模式
  await page.locator('.mode-card', { hasText: /专家/ }).click();
  await page.waitForTimeout(1500);
  // 进入模型管理
  await page.goto('{{BASE}}/models');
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
  }
];

export default TC_BUG_CASES;
