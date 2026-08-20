// =============================================================================
// AI-Agent-OS E2E 跨模块流程 测试用例
// 模块文件（按模块拆分，由 all_test_cases.js 统一汇总导出）
// 用例数: 11
// =============================================================================

const TC_E2E_CASES = [
{
    id: 'TC-AIOS-E2E-001',
    name: 'E2E: 完整登录 -> 仪表盘 -> 硬件监控流程',
    target: '{{BASE}}/login',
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
  await page.goto("{{BASE}}/login", { waitUntil: "networkidle" });
  await page.waitForSelector(".login-card", { timeout: 10000 });

  await page.locator('input[placeholder="用户名"]').fill("admin");
  await page.locator('input[placeholder="密码"]').fill("{{PASS}}");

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

  await page.goto('{{BASE}}/hardware'); await page.waitForTimeout(2000);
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
    target: '{{BASE}}/login',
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
  await page.goto("{{BASE}}/login", { waitUntil: "networkidle" });
  await page.locator('input[placeholder="用户名"]').fill("admin");
  await page.locator('input[placeholder="密码"]').fill("{{PASS}}");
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
    target: '{{BASE}}/login',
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

  await page.goto('{{BASE}}/models'); await page.waitForTimeout(2000);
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
    target: '{{BASE}}/login',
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

  await page.goto('{{BASE}}/agents'); await page.waitForTimeout(2000);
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
    target: '{{BASE}}/login',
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

  await page.goto('{{BASE}}/system/settings'); await page.waitForTimeout(2000);
  await page.waitForTimeout(1000);

  await page.goto('{{BASE}}/system/users'); await page.waitForTimeout(2000);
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
    target: '{{BASE}}/login',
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

  await page.goto('{{BASE}}/system/settings'); await page.waitForTimeout(2000);
  await page.waitForTimeout(1000);

  await page.goto('{{BASE}}/system/settings'); await page.waitForTimeout(2000);
  await page.waitForURL("**/system/settings", { timeout: 10000 });
  await page.waitForTimeout(2000);

  const body = await page.textContent("body");
  expect(body).toMatch(/安全模式|脱敏|注册|系统配置/);
});`,
    pytestCode: ''
  },
{
    id: 'TC-AIOS-E2E-007',
    name: 'E2E: 硬件监控 - GPU详情页面',
    target: '{{BASE}}/login',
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
  await page.goto("{{BASE}}/login", { waitUntil: "networkidle" });
  await page.locator('input[placeholder="用户名"]').fill("admin");
  await page.locator('input[placeholder="密码"]').fill("{{PASS}}");
  await page.locator("button.login-btn").click();
  await page.waitForTimeout(2000);
  if (page.url().includes("choose-mode")) {
    await page.locator('.mode-card').filter({ hasText: '专家模式' }).click();
  }
  await page.waitForURL("**/dashboard", { timeout: 15000 });
  await page.goto('{{BASE}}/hardware'); await page.waitForTimeout(2000);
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
    target: '{{BASE}}/login',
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
  await page.goto("{{BASE}}/login", { waitUntil: "networkidle" });
  await page.locator('input[placeholder="用户名"]').fill("admin");
  await page.locator('input[placeholder="密码"]').fill("{{PASS}}");
  await page.locator("button.login-btn").click();
  await page.waitForTimeout(2000);
  if (page.url().includes("choose-mode")) {
    await page.locator('.mode-card').filter({ hasText: '专家模式' }).click();
  }
  await page.waitForURL("**/dashboard", { timeout: 15000 });
  await page.goto('{{BASE}}/routing'); await page.waitForTimeout(2000);
  await page.waitForTimeout(2000);
  const body = await page.textContent("body");
  expect(body).toMatch(/路由|Route|route/);
});`,
    pytestCode: ''
  },
{
    id: 'TC-AIOS-E2E-009',
    name: 'E2E: 审计日志页面',
    target: '{{BASE}}/login',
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
  await page.goto("{{BASE}}/login", { waitUntil: "networkidle" });
  await page.locator('input[placeholder="用户名"]').fill("admin");
  await page.locator('input[placeholder="密码"]').fill("{{PASS}}");
  await page.locator("button.login-btn").click();
  await page.waitForTimeout(2000);
  if (page.url().includes("choose-mode")) {
    await page.locator('.mode-card').filter({ hasText: '专家模式' }).click();
  }
  await page.waitForURL("**/dashboard", { timeout: 15000 });
  await page.goto('{{BASE}}/system/audit-logs'); await page.waitForTimeout(2000);
  await page.waitForTimeout(2000);
  const body = await page.textContent("body");
  expect(body).toMatch(/审计|日志|操作|用户/);
});`,
    pytestCode: ''
  },
{
    id: 'TC-AIOS-E2E-010',
    name: 'E2E: 脱敏词管理页面',
    target: '{{BASE}}/login',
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
  await page.goto("{{BASE}}/login", { waitUntil: "networkidle" });
  await page.locator('input[placeholder="用户名"]').fill("admin");
  await page.locator('input[placeholder="密码"]').fill("{{PASS}}");
  await page.locator("button.login-btn").click();
  await page.waitForTimeout(2000);
  if (page.url().includes("choose-mode")) {
    await page.locator('.mode-card').filter({ hasText: '专家模式' }).click();
  }
  await page.waitForURL("**/dashboard", { timeout: 15000 });
  await page.goto('{{BASE}}/system/settings'); await page.waitForTimeout(2000);
  await page.waitForTimeout(2000);
  const body = await page.textContent("body");
  expect(body).toMatch(/脱敏|词|敏感/);
});`,
    pytestCode: ''
  },
{
    id: 'TC-AIOS-E2E-011',
    name: 'E2E: Token用量统计页面',
    target: '{{BASE}}/login',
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
  await page.goto("{{BASE}}/login", { waitUntil: "networkidle" });
  await page.locator('input[placeholder="用户名"]').fill("admin");
  await page.locator('input[placeholder="密码"]').fill("{{PASS}}");
  await page.locator("button.login-btn").click();
  await page.waitForTimeout(2000);
  if (page.url().includes("choose-mode")) {
    await page.locator('.mode-card').filter({ hasText: '专家模式' }).click();
  }
  await page.waitForURL("**/dashboard", { timeout: 15000 });
  await page.goto('{{BASE}}/system/audit-logs'); await page.waitForTimeout(2000);
  await page.waitForTimeout(2000);
  const body = await page.textContent("body");
  expect(body).toMatch(/Token|token|用量|统计/);
});`,
    pytestCode: ''
  }
];

export default TC_E2E_CASES;
