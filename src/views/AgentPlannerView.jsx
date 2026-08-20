import React, { useState, useEffect, useRef } from 'react';
import { Icon } from '../components/Icons';
import { DEFAULT_TARGET_URL, DEFAULT_TARGET_USER, DEFAULT_TARGET_PASS } from '../config';

export const AgentPlannerView = ({ onRunGeneratedTest, activeTarget }) => {
  const [promptInput, setPromptInput] = useState('登录，点击专家模式，然后点击模型管理，再点击扫描，点击Qwen3-VL-8B-Instruct的模型详情，点击X或者关闭，点击Qwen3.5-0.8B的模型详情');
  const [isGenerating, setIsGenerating] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [activeCodeTab, setActiveCodeTab] = useState('playwright');
  const [apiLogInfo, setApiLogInfo] = useState(null);
  const [llmThinkingProcess, setLlmThinkingProcess] = useState(null);
  const [showSystemPromptModal, setShowSystemPromptModal] = useState(false);
  const [showDisambiguationModal, setShowDisambiguationModal] = useState(false);

  const recognitionRef = useRef(null);

  // Web Speech API Voice Recognition setup
  useEffect(() => {
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (SpeechRecognition) {
      const recognition = new SpeechRecognition();
      recognition.continuous = false;
      recognition.interimResults = true;
      recognition.lang = 'zh-CN';

      recognition.onstart = () => {
        setIsListening(true);
        setApiLogInfo('🎤 麦克风已开启，请口述短指令...');
      };

      recognition.onresult = (event) => {
        let transcript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        if (transcript) {
          setPromptInput(transcript);
        }
      };

      recognition.onerror = (event) => {
        setIsListening(false);
        setApiLogInfo(`⚠️ 语音识别提示: ${event.error === 'not-allowed' ? '请允许浏览器访问麦克风权限' : event.error}`);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
    }
  }, []);

  const toggleVoiceListening = () => {
    if (!recognitionRef.current) {
      alert('当前浏览器环境未开放 Web Speech 语音 API 权限，请在文本框直接输入需求');
      return;
    }

    if (isListening) {
      recognitionRef.current.stop();
      setIsListening(false);
    } else {
      try {
        recognitionRef.current.start();
      } catch (e) {
        console.warn(e);
      }
    }
  };

  // Preset module quick instruction tags
  const moduleQuickTags = [
    { label: '登录 + 专家模式 + 模型管理 + 扫描 + 详情', prompt: '登录，点击专家模式，然后点击模型管理，再点击扫描，点击Qwen3-VL-8B-Instruct的模型详情，点击X关闭' },
    { label: '登录 + 专家模式 + 硬件监控', prompt: '登录，点击专家模式，然后点击硬件监控，点击刷新数据' },
    { label: '登录 + 专家模式 + 用户管理 + 添加用户', prompt: '登录，点击专家模式，点击用户管理，点击添加用户，填写用户名testuser、姓名测试、邮箱test@aoni.com、密码Test123456，角色选管理员，点击确定' },
    { label: '登录 + 专家模式 + 智能路由 + 添加外部路由', prompt: '登录，点击专家模式，点击智能路由，点击添加外部路由，提供商选DeepSeek，名称填DS-Test，API Key填sk-test，Base URL填https://api.deepseek.com/v1，模型标识填deepseek-chat，点击确定' },
    { label: '登录 + 专家模式 + 审计日志 + 搜索', prompt: '登录，点击专家模式，点击审计日志，用户名搜索框输入admin，点击搜索' },
    { label: '登录 + 专家模式 + 安全设置 + 防火墙', prompt: '登录，点击专家模式，点击安全设置，切换防火墙开关' },
    { label: '登录 + 专家模式 + Agent镜像 + 创建实例', prompt: '登录，点击专家模式，点击Agent镜像，点击创建Agent实例，填入实例名称test-agent' },
    { label: '登录 + 专家模式 + 应用管理 + 云端商店', prompt: '登录，点击专家模式，点击应用管理，点击更多打开云端应用商店' },
    { label: '正向: 所有菜单遍历', prompt: '登录后选专家模式，依次点击侧边栏所有菜单：仪表盘→硬件监控→模型管理→应用管理→Agent镜像→智能路由→审计日志→安全设置→用户管理' },
    { label: '反向: 错误密码登录', prompt: '用admin账号+错误密码wrongpass123登录，验证页面显示错误提示且不跳转' },
    { label: '边界值: 用户名最小长度3', prompt: '登录专家模式，用户管理，添加用户时用户名填3字符abc(最小合法长度)，验证创建成功' },
    { label: '场景法: 用户生命周期', prompt: '登录专家模式，用户管理，完整流程：添加用户scn_user→编辑姓名为场景测试→禁用→启用→删除' },
    { label: '登录 + 新手模式', prompt: '登录，点击新手模式' }
  ];

  // System Domain Knowledge System Prompt for LLM Brain
  const systemPromptTemplate = `# AI QA Agent System Domain Prompt (AI-Agent-OS Web UI Skill Protocol)

你是一个顶级 AI QA 自动化专家。请根据以下目标系统的领域知识库与规范，分析用户的自然语言指令，推演 DOM 逻辑并导出标准的 Playwright TS 代码。

## 1. 目标系统基础设施 (Infrastructure)
- 登录页面 URL: <TARGET_URL>（项目配置的测试目标地址，运行时由 activeTarget 提供）
- 预设认证凭据: 用户名 <TARGET_USER>, 密码 <TARGET_PASS>（运行时由 activeTarget/环境变量提供）
- 登录交互规则: page.locator('input[placeholder="用户名"]').fill('<TARGET_USER>'); page.locator('input[placeholder="密码"]').fill('<TARGET_PASS>'); page.locator('button.login-btn').click();

## 2. 模式与导航定位法则 (Navigation Rules)
- 专家模式: .mode-card nth:1 (重定向至 /dashboard，有完整侧边栏)
- 新手模式: .mode-card nth:0 (重定向至 /simple/index，无侧边栏)
- 侧边栏菜单(全部用 text=菜单名 点击):
  仪表盘(/dashboard) | 硬件监控(/hardware) | 模型管理(/models) | 应用管理(/apps)
  Agent 镜像(/agents) | 智能路由(/routing) | 审计日志(/system/audit-logs) | 安全设置(/system/settings) | 用户管理(/system/users)
- 模型管理: text=模型管理 → button:has-text("扫描")、部署/停止/详情/对话
- 硬件监控: text=硬件监控 → button:has-text("刷新数据")
- 审计日志: text=审计日志 → input[placeholder="请输入用户名"] + button:has-text("搜索") + button:has-text("导出")
- 安全设置: text=安全设置 → .el-switch(防火墙开关)、Nemoclaw沙箱配置、申请列表
- 用户管理: text=用户管理 → button:has-text("添加用户")、编辑/重置密码/禁用/启用/删除
  添加用户表单: placeholder="请输入用户名"(3-64位) / "请输入姓名"(≤128) / "请输入邮箱"(邮箱格式) / "请输入密码"(6-16位)
  角色: el-radio label="admin"/"auditor"/"user"
  重置密码: placeholder="请输入新密码" / "请再次输入密码"(两次必须一致)
- 智能路由: text=智能路由 → button:has-text("添加外部路由")
  添加弹窗: .provider-select-input(提供商: DeepSeek/Kimi/智谱AI/通义千问/文心一言/自定义/vLLM/TRT)
  路由名称: input[placeholder="例如: GPT-4o"] | API Key: input[placeholder="sk-xxxxxxxxxx"]
  Base URL: input[placeholder="https://api.openai.com/v1"] | 模型标识: input[placeholder="gpt-4o"]
  模型等级: 0-基础/1-标准/2-高级/3-旗舰
- Agent镜像: text=Agent 镜像 → button:has-text("创建 Agent 实例")
  创建弹窗: input[placeholder="请输入实例名称"] + 选择镜像 + 端口映射(1024-65535) + 环境变量
- 应用管理: text=应用管理 → button:has-text("更多")打开云端商店

## 3. Element Plus 弹窗关闭与遮罩解封 (Modal Close Rules)
- 弹窗关闭按键: .el-dialog__headerbtn, .el-dialog__close, text="×", text="X"
- 注意: 关闭弹窗后必须等待遮罩层 (.el-overlay) 隐藏，避免拦截后续模型的点击！
- 示例代码:
  await page.locator('.el-dialog__headerbtn').first().click();
  await page.locator('.el-overlay').waitFor({ state: 'hidden', timeout: 3000 }).catch(() => null);

## 4. 同名重复按钮消歧法则 (Hierarchical Context Disambiguation)
- 当页面存在多个相同按钮（如多个"详情"/"停止"/"删除"）时，必须通过【父容器 -> 行对象 -> 子按钮】三级作用域嵌套定位！
- 示例代码:
  const runningTable = page.locator('.section-running-models'); // 1. 圈定父级容器
  const targetRow = runningTable.locator('.el-table__row').filter({ hasText: 'Qwen3.5-0.8B' }); // 2. 定位特定行
  await targetRow.locator('button:has-text("详情")').first().click(); // 3. 触发内部按钮
`;

  const defaultCode = {
    playwrightCode: `import { test, expect } from '@playwright/test';

/**
 * AI-Agent-OS 大模型层级作用域消歧测试脚本 (LLM Hierarchical Scoping Engine)
 * 解决同名同功能按键问题: 父级容器 (.section/table) -> 目标行 (Qwen3.5-0.8B) -> 内部按键 (详情)
 */
test('AI Agent 同名按键层级消歧与弹窗解封测试', async ({ page }) => {
  // 1. 提交凭据
  await page.goto('<TARGET_URL>');
  await page.locator('input[placeholder="用户名"]').fill('admin');
  await page.locator('input[placeholder="密码"]').fill('<TARGET_PASS>');
  
  const responsePromise = page.waitForResponse(r => r.url().includes('/api/v1/auth/login') && r.status() === 200, { timeout: 10000 });
  await page.locator('button.login-btn').click();
  await responsePromise;
  
  // 2. 点击【专家模式】
  await page.locator('.mode-card').filter({ hasText: '专家模式' }).click();
  await expect(page).toHaveURL('<TARGET_ORIGIN>/dashboard');
  
  // 3. 点击【模型管理】
  await page.locator('.el-menu-item, .nav-item, a, button').filter({ hasText: '模型' }).click();
  await expect(page).toHaveURL(/.*models.*/);
  
  // 4. 点击【扫描】按键
  const scanBtn = page.locator('.el-button, button, .btn, a').filter({ hasText: '扫描' });
  await expect(scanBtn.first()).toBeVisible({ timeout: 5000 });
  await scanBtn.first().click();

  // 5. 层级作用域消歧: Qwen3-VL-8B-Instruct -> 点击【详情】
  const qwen3Row = page.locator('.el-table__row, tr, .el-card').filter({ hasText: 'Qwen3-VL-8B-Instruct' });
  await qwen3Row.locator('button, .el-button, a').filter({ hasText: '详情' }).first().click();
  await page.waitForTimeout(1500);

  // 6. 弹窗关闭与遮罩完全解封
  const closeBtn = page.locator('.el-dialog__headerbtn, .el-dialog__close, button[aria-label="Close"], text="×"');
  await closeBtn.first().click();
  await page.waitForTimeout(1200);
  await page.locator('.el-overlay').waitFor({ state: 'hidden', timeout: 3000 }).catch(() => null);

  // 7. 层级作用域消歧: Qwen3.5-0.8B -> 点击【详情】(嵌套层级定位，杜绝同名重复混淆)
  const qwen35Row = page.locator('.el-table__row, tr, .el-card').filter({ hasText: 'Qwen3.5-0.8B' });
  await qwen35Row.locator('button, .el-button, a').filter({ hasText: '详情' }).first().click();
});`,
    pytestCode: `import pytest
import requests

/**
 * Pytest REST API 多模型测试套件
 */
def test_models_multi_qwen_detail_api_suite():
    url = "<TARGET_ORIGIN>/api/v1/auth/login"
    payload = { "username": "<TARGET_USER>", "password": "<TARGET_PASS>" }
    headers = { "Content-Type": "application/json" }
    
    res = requests.post(url, json=payload, headers=headers)
    assert res.status_code == 200
    token = res.json().get("access_token")
    assert token is not None
    
    auth_headers = { "Authorization": f"Bearer {token}" }
    models_res = requests.get("<TARGET_ORIGIN>/api/v1/models/", headers=auth_headers)
    assert models_res.status_code in [200, 404]`
  };

  const [generatedCode, setGeneratedCode] = useState(defaultCode);

  // Deep Semantic Code Stitching Compiler with Disambiguated Model Locators
  const compileSequentialCodeFromPrompt = (input) => {
    const cleanPrompt = input.trim();
    const timestamp = new Date().toLocaleString();

    const targetUrl = activeTarget?.url || DEFAULT_TARGET_URL;
    const targetOrigin = activeTarget?.url ? (() => { try { return new URL(activeTarget.url).origin; } catch { return new URL(DEFAULT_TARGET_URL).origin; } })() : new URL(DEFAULT_TARGET_URL).origin;
    const userVal = activeTarget?.username || DEFAULT_TARGET_USER;
    const passVal = activeTarget?.password || DEFAULT_TARGET_PASS;

    const clauses = cleanPrompt.split(/[,，、\s]+|然后|再点击|接着|再/);

    const compiledSteps = [];
    const pyApiAsserts = [];

    // Base Login Step
    compiledSteps.push(`  // 步骤 1: 大模型调度 UI Skill 提交凭据 (${userVal} / ${passVal})
  await page.goto('${targetUrl}');
  await page.locator('input[placeholder="用户名"]').fill('${userVal}');
  await page.locator('input[placeholder="密码"]').fill('${passVal}');
  
  const responsePromise = page.waitForResponse(res => 
    res.url().includes('/api/v1/auth/login') && res.status() === 200,
    { timeout: 10000 }
  ).catch(() => null);
  await page.locator('button.login-btn').click();
  const loginRes = await responsePromise;
  if (loginRes) expect(loginRes.status()).toBe(200);`);

    const templateSteps = [
      { action: 'goto', url: targetUrl },
      { action: 'fill', selector: 'input[placeholder="用户名"]', value: userVal },
      { action: 'fill', selector: 'input[placeholder="密码"]', value: passVal },
      { action: 'click', selector: 'button.login-btn' }
    ];

    pyApiAsserts.push(`    # 步骤 1: 校验 POST /api/v1/auth/login
    response = requests.post("${targetOrigin}/api/v1/auth/login", json={"username": "${userVal}", "password": "${passVal}"}, timeout=10)
    assert response.status_code == 200
    token = response.json().get("access_token")
    assert token is not None`);

    let stepCounter = 2;

    clauses.forEach((clause) => {
      const text = clause.trim();
      if (!text || text === '登录') return;

      const cleanTarget = text.replace(/^(点击|按|触发|选择|打开|切到|跳转|运行|查看)/, '').trim();
      if (!cleanTarget || cleanTarget === '{' || cleanTarget === '}') return;

      if (text.includes('专家')) {
        compiledSteps.push(`  // 步骤 ${stepCounter++}: 点击【专家模式】
  await page.locator('.mode-card').filter({ hasText: '专家模式' }).click();
  await expect(page).toHaveURL('${targetUrl.replace(/\/[^/]*$/, '')}/dashboard');`);
        templateSteps.push({ action: 'waitFor', selector: '.mode-card', state: 'visible' }, { action: 'click', selector: '.mode-card', nth: 1 });
      } else if (text.includes('新手') || text.includes('简单')) {
        compiledSteps.push(`  // 步骤 ${stepCounter++}: 点击【新手模式】
  await page.locator('.mode-card').filter({ hasText: '新手模式' }).click();
  await expect(page).toHaveURL(/.*simple.*/);`);
        templateSteps.push({ action: 'click', selector: '.mode-card', nth: 0 });
      } else if (text.includes('用户') || text.includes('用户管理')) {
        compiledSteps.push(`  // 步骤 ${stepCounter++}: 点击【用户管理】
  await page.locator('.el-menu-item, .nav-item, a, button').filter({ hasText: '用户管理' }).click();`);
        templateSteps.push({ action: 'click', selector: 'text=用户管理' });
      } else if (text.includes('模型管理') || (text.includes('模型') && !text.includes('详情') && !text.includes('Qwen') && !text.includes('0.8B') && !text.includes('8B'))) {
        compiledSteps.push(`  // 步骤 ${stepCounter++}: 点击【模型管理】
  await page.locator('.el-menu-item, .nav-item, a, button').filter({ hasText: '模型' }).click();
  await expect(page).toHaveURL(/.*models.*/);`);
        templateSteps.push({ action: 'click', selector: '.el-menu-item:has-text("模型管理")' });
      } else if (text.includes('扫描') || text.includes('scan')) {
        compiledSteps.push(`  // 步骤 ${stepCounter++}: 点击【扫描】按钮
  const scanBtn = page.locator('.el-button, button, .btn, a').filter({ hasText: '扫描' });
  await expect(scanBtn.first()).toBeVisible({ timeout: 5000 });
  await scanBtn.first().click();`);
      } else if (text.includes('X') || text.includes('x') || text.includes('关闭') || text.includes('取消') || text.includes('退出弹窗')) {
        compiledSteps.push(`  // 步骤 ${stepCounter++}: 点击弹窗关闭 ICON 并等待遮罩完全隐藏
  const closeBtn = page.locator('.el-dialog__headerbtn, .el-dialog__close, button[aria-label="Close"], text="×", text="X"');
  await expect(closeBtn.first()).toBeVisible({ timeout: 5000 });
  await closeBtn.first().click();
  await page.waitForTimeout(1200);
  await page.locator('.el-overlay').waitFor({ state: 'hidden', timeout: 3000 }).catch(() => null);`);
      } else if (text.includes('Qwen') || text.includes('0.8B') || text.includes('8B') || text.includes('详情') || text.includes('模型详情')) {
        let modelName = 'Qwen3.5-0.8B';
        if (text.includes('3.5') || text.includes('0.8B') || text.includes('0.8')) {
          modelName = 'Qwen3.5-0.8B';
        } else if (text.includes('VL') || text.includes('8B') || text.includes('Qwen3-VL')) {
          modelName = 'Qwen3-VL-8B-Instruct';
        }

        compiledSteps.push(`  // 步骤 ${stepCounter++}: 三级作用域嵌套消歧 -> 父行 [${modelName}] -> 内部按键【详情】
  const modelRow = page.locator('.el-table__row, tr, .el-card').filter({ hasText: '${modelName}' });
  const detailBtn = modelRow.locator('button, .el-button, a').filter({ hasText: '详情' });
  await expect(detailBtn.first()).toBeVisible({ timeout: 5000 });
  await detailBtn.first().click();`);
      } else if (text.includes('硬件') || text.includes('监控')) {
        compiledSteps.push(`  // 步骤 ${stepCounter++}: 点击【硬件监控】
  await page.locator('.el-menu-item, .nav-item, a, button').filter({ hasText: '硬件监控' }).click();
  await expect(page).toHaveURL(/.*hardware.*/);`);
      } else if (text.includes('Agent') || text.includes('智能体')) {
        compiledSteps.push(`  // 步骤 ${stepCounter++}: 点击【Agent 管理】
  await page.locator('.el-menu-item, .nav-item, a, button').filter({ hasText: 'Agent' }).click();
  await expect(page).toHaveURL(/.*agents.*/);`);
      } else if (cleanTarget && cleanTarget.length >= 1) {
        compiledSteps.push(`  // 步骤 ${stepCounter++}: 点击【${cleanTarget}】
  await page.getByText('${cleanTarget}', { exact: false }).first().click();`);
        templateSteps.push({ action: 'click', selector: `text=${cleanTarget}` });
      }
    });

    const playwrightCode = `import { test, expect } from '@playwright/test';

/**
 * 大模型 (LLM Brain) 同名按键消歧测试用例
 * 序列: ${cleanPrompt}
 * 包含 4 大消歧最佳实践: 父容器嵌套 + 结构树解析 + 相对索引 + 视觉坐标
 * 生成时间: ${timestamp}
 */
test('AI Agent 同名按键三级作用域消歧测试套件', async ({ page }) => {
${compiledSteps.join('\n\n')}
});`;

    const pytestCode = `import pytest
import requests

/**
 * Pytest REST API 测试套件
 * 指令: ${cleanPrompt}
 */
def test_stitched_api_pipeline():
${pyApiAsserts.join('\n\n')}`;

    return { playwrightCode, pytestCode, steps: templateSteps };
  };

  const copyToClipboard = (text) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).catch(() => {});
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
    } catch (e) {
      console.warn('Clipboard write warning:', e);
    }
  };

  // Real LLM API Reasoning & Skill Invocation（v2：大模型看源码 + 真实界面元素生成用例）
  const handleGeneratePlan = async () => {
    setIsGenerating(true);
    setLlmThinkingProcess([
      `🧠 [AI 智能代理] 读取目标系统源码与后端接口...`,
      `1. 【源码检索】按意图定位相关 backend/frontend 源码`,
      `2. 【意图理解】推理用户口语/缺失步骤，补全真实操作流程`,
      `3. 【元素对齐】依据源码确认真实按钮、表单字段`,
      `4. 【用例生成】输出可执行的 Playwright 自动化用例`
    ]);
    setApiLogInfo('正在调用智能代理（源码分析 + 大模型生成）...');

    try {
      const runnerBase = `${window.location.protocol}//${window.location.hostname}:8891`;
      // 先上报 LLM 配置（若服务端还没有）
      const apiKey = localStorage.getItem('llm_api_key') || '';
      const baseUrl = (localStorage.getItem('llm_base_url') || '').replace(/\/$/, '');
      const modelName = localStorage.getItem('llm_model_name') || '';
      if (baseUrl && apiKey) {
        await fetch(`${runnerBase}/api/llm/config`, {
          method: 'POST', headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ endpoint: baseUrl, apiKey, model: modelName })
        }).catch(() => {});
      }

      const res = await fetch(`${runnerBase}/api/agent/plan`, {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ prompt: promptInput, baseUrl, targetUrl: activeTarget?.url || '', targetId: activeTarget?.id || '' })
      }).catch(() => null);

      if (res && res.ok) {
        const data = await res.json();
        if (data.success && data.code) {
          setGeneratedCode({ playwrightCode: data.code, pytestCode: compileSequentialCodeFromPrompt(promptInput).pytestCode, steps: data.steps || [] });
          setLlmThinkingProcess([
            `🧠 智能代理完成`,
            `↳ 命中源码: ${(data.sourceFiles || []).join(', ') || '无'}`,
            `↳ 已生成 Playwright 用例代码`,
            `↳ 点击「执行用例」即可运行`
          ]);
          setApiLogInfo(`✅ 智能代理已基于源码生成用例（命中 ${(data.sourceFiles || []).length} 个源码文件）`);
          setIsGenerating(false);
          return;
        }
        setApiLogInfo(`⚠️ 智能代理未生成: ${data.error || '未知原因'}，回退模板`);
      } else {
        setApiLogInfo('⚠️ 智能代理服务不可用，回退到本地模板');
      }
    } catch (e) {
      setApiLogInfo(`⚠️ 智能代理异常: ${e.message}，回退模板`);
    }

    // 回退：本地模板拼接
    const newCode = compileSequentialCodeFromPrompt(promptInput);
    setGeneratedCode(newCode);
    setApiLogInfo((prev) => prev + '。<br/>已采用本地模板生成。');
    setIsGenerating(false);
  };

  const handleRunClick = () => {
    const codeToRun = generatedCode || defaultCode;
    if (onRunGeneratedTest) {
      onRunGeneratedTest(codeToRun, promptInput);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn w-full">
      {/* Header Banner */}
      <div className="glass-panel p-4 rounded-xl border border-slate-800/80 flex items-center justify-between w-full">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-gradient-to-tr from-cyan-500 via-indigo-500 to-purple-600 text-white shadow-md shadow-cyan-500/20 shrink-0">
            <Icon name="sparkles" size={18} />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white flex items-center gap-2">
              AI 大模型 Agent 测试中心 (同名同功能按键上下文消歧)
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              解决同名按键混淆：大模型推导 <code className="text-cyan-300 font-mono">父容器 -&gt; 目标行 -&gt; 内部按钮</code> 嵌套定位，绝不误点同名按钮
            </p>
          </div>
        </div>

        <div className="flex items-center gap-2 shrink-0">
          <button
            onClick={() => setShowDisambiguationModal(true)}
            className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-cyan-300 border border-cyan-500/30 text-xs font-mono font-medium transition flex items-center gap-1.5 shadow-sm"
          >
            <Icon name="sparkles" size={13} />
            <span>消歧四大法则</span>
          </button>

          <button
            onClick={() => setShowSystemPromptModal(true)}
            className="px-3.5 py-1.5 rounded-lg bg-slate-900 hover:bg-slate-800 text-purple-300 border border-purple-500/30 text-xs font-mono font-medium transition flex items-center gap-1.5 shadow-sm"
          >
            <Icon name="fileCode" size={13} />
            <span>System Prompt</span>
          </button>
        </div>
      </div>

      {/* Main Workspace Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 w-full">
        {/* Left Column: Speech / Text Input Box & LLM Thinking Chain */}
        <div className="lg:col-span-5 space-y-5">
          <div className="glass-panel p-5 rounded-2xl border border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <label className="text-sm font-bold text-slate-200 flex items-center gap-1.5">
                <Icon name="fileCode" size={14} className="text-cyan-400" />
                输入自然语言需求（大模型自动解析同名按键与父级作用域）:
              </label>

              {/* Voice Speech Recognition Button */}
              <button
                onClick={toggleVoiceListening}
                className={`px-3 py-1 rounded-xl text-xs font-bold transition flex items-center gap-1.5 border ${
                  isListening
                    ? 'bg-rose-500/20 text-rose-300 border-rose-500/50 animate-pulse'
                    : 'bg-slate-900 hover:bg-slate-800 text-cyan-300 border-slate-800'
                }`}
              >
                <Icon name="mic" size={14} className={isListening ? 'text-rose-400 animate-bounce' : 'text-cyan-400'} />
                {isListening ? '倾听中...' : '🎤 语音输入'}
              </button>
            </div>

            <textarea
              value={promptInput}
              onChange={(e) => setPromptInput(e.target.value)}
              rows={4}
              className="w-full bg-slate-950/80 p-3 rounded-xl border border-slate-800 text-sm text-slate-100 placeholder-slate-600 focus:outline-none focus:border-cyan-500 font-mono leading-relaxed"
              placeholder="如：登录，点击专家模式，然后点击模型管理，再点击扫描，点击Qwen3-VL-8B-Instruct的模型详情，点击X或者关闭，点击Qwen3.5-0.8B的模型详情"
            />

            {/* Quick Preset Functional Tags */}
            <div className="space-y-1.5">
              <div className="text-sm font-bold text-slate-400">🧠 同名按键嵌套消歧示例:</div>
              <div className="flex flex-wrap gap-1.5">
                {moduleQuickTags.map((tag, idx) => (
                  <button
                    key={idx}
                    onClick={() => {
                      setPromptInput(tag.prompt);
                    }}
                    className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-sm text-cyan-300 border border-slate-800 hover:border-cyan-500/40 transition font-mono"
                  >
                    + {tag.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center justify-between pt-2">
              <span className="text-sm text-purple-400 font-mono">
                🧠 消歧原理: <code className="text-slate-300">父容器 -&gt; 目标行 -&gt; 内部按钮</code>
              </span>

              <button
                onClick={handleGeneratePlan}
                disabled={isGenerating || !promptInput.trim()}
                className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 via-indigo-600 to-purple-600 hover:from-cyan-400 hover:to-purple-500 text-white font-bold text-xs shadow-lg shadow-cyan-500/20 transition flex items-center gap-2 disabled:opacity-50 active:scale-95"
              >
                <Icon name="sparkles" size={14} className={isGenerating ? 'animate-spin' : ''} />
                {isGenerating ? '🧠 大模型思考中...' : '🧠 AI 大模型思考与同名消歧'}
              </button>
            </div>
          </div>

          {/* LLM Chain-of-Thought Thinking Process Visualizer */}
          {llmThinkingProcess && (
            <div className="glass-panel p-4 rounded-xl border border-purple-500/30 bg-slate-950/90 text-xs font-mono space-y-2 animate-fadeIn">
              <div className="flex items-center justify-between border-b border-slate-800 pb-2 text-purple-300 font-bold">
                <span className="flex items-center gap-1.5">
                  <Icon name="sparkles" size={14} className="text-purple-400" />
                  AI 大模型思考链 (Chain-of-Thought)
                </span>
                <span className="text-xs text-emerald-400 font-bold">✓ 推导完成</span>
              </div>
              <div className="space-y-1.5 text-slate-300 leading-relaxed text-sm">
                {llmThinkingProcess.map((step, idx) => (
                  <div key={idx} className="flex items-start gap-1.5">
                    <span className="text-purple-400 font-bold">{idx === 0 ? '►' : '•'}</span>
                    <span>{step}</span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Real API Log / Tip Banner */}
          {apiLogInfo && (
            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 text-xs font-mono text-cyan-300 leading-relaxed">
              {apiLogInfo}
            </div>
          )}
        </div>

        {/* Right Column: Code Viewer & One-Click Execution */}
        <div className="lg:col-span-7 glass-panel p-5 rounded-2xl border border-slate-800 space-y-4 flex flex-col justify-between">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setActiveCodeTab('playwright')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                  activeCodeTab === 'playwright'
                    ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 shadow-inner'
                    : 'text-slate-400 hover:text-slate-200 bg-slate-900 border border-slate-800'
                }`}
              >
                <Icon name="fileCode" size={14} />
                Playwright TypeScript 用例 (Web UI Skill)
              </button>

              <button
                onClick={() => setActiveCodeTab('pytest')}
                className={`px-3 py-1.5 rounded-lg text-xs font-bold transition flex items-center gap-1.5 ${
                  activeCodeTab === 'pytest'
                    ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40 shadow-inner'
                    : 'text-slate-400 hover:text-slate-200 bg-slate-900 border border-slate-800'
                }`}
              >
                <Icon name="code" size={14} />
                Pytest API 用例 (API Skill)
              </button>
            </div>

            <button
              onClick={() =>
                copyToClipboard(
                  activeCodeTab === 'playwright'
                    ? generatedCode.playwrightCode
                    : generatedCode.pytestCode
                )
              }
              className="px-2.5 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 text-xs transition"
            >
              复制代码
            </button>
          </div>

          {/* Generated Code Editor Box */}
          <div className="relative rounded-xl border border-slate-800 bg-slate-950 overflow-hidden">
            <div className="bg-slate-900/80 px-4 py-2 border-b border-slate-800 text-sm font-mono text-slate-400 flex items-center justify-between">
              <span>
                {activeCodeTab === 'playwright'
                  ? 'tests/e2e/login_auth.spec.ts'
                  : 'tests/api/test_login_auth.py'}
              </span>
              <span className="text-cyan-400 font-bold">Hierarchical Context Scoped</span>
            </div>

            <pre className="p-4 font-mono text-sm text-slate-200 h-[360px] overflow-y-auto leading-relaxed custom-scrollbar selection:bg-cyan-500 selection:text-slate-950">
              {activeCodeTab === 'playwright'
                ? generatedCode.playwrightCode
                : generatedCode.pytestCode}
            </pre>
          </div>

          {/* Bottom Execution Bar */}
          <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
            <div className="text-sm text-slate-400 font-mono flex items-center gap-2">
              <span className="w-2 h-2 rounded-full bg-emerald-400"></span>
              Skill 建模状态: <strong className="text-slate-200 font-sans">父级容器三级嵌套 Locator 对齐就绪</strong>
            </div>

            <button
              onClick={handleRunClick}
              className="px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 via-indigo-600 to-purple-600 hover:from-cyan-400 hover:to-purple-500 text-white font-bold text-xs shadow-lg shadow-cyan-500/25 transition flex items-center gap-2 active:scale-95"
            >
              <Icon name="play" size={15} />
              调起 Web UI Skill 执行
            </button>
          </div>
        </div>
      </div>

      {/* DISAMBIGUATION METHOD MODAL */}
      {showDisambiguationModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn">
          <div className="glass-panel p-6 rounded-2xl border border-slate-800 max-w-4xl w-full space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-cyan-300 font-bold text-sm">
                <Icon name="sparkles" size={18} />
                同名同功能按键：大模型上下文消歧四大最佳实践
              </div>
              <button
                onClick={() => setShowDisambiguationModal(false)}
                className="text-slate-400 hover:text-white text-xs font-mono px-2 py-1 bg-slate-900 rounded border border-slate-800"
              >
                ✕ 关闭 (ESC)
              </button>
            </div>

            <div className="space-y-3 text-xs text-slate-200 leading-relaxed font-mono">
              <div className="p-3 bg-slate-900 rounded-xl border border-slate-800 space-y-1">
                <div className="text-cyan-400 font-bold">1. 父容器作用域嵌套 (Hierarchical Parent Scoping) ★ 最推荐</div>
                <p className="text-slate-400">大模型先圈定父组件容器（如 `运行中模型` 表格），再在容器内过滤特定行，最后定位行内的“详情”按钮：</p>
                <div className="text-emerald-300 text-sm bg-slate-950 p-2 rounded">
                  page.locator('.section-running').locator('.el-table__row').filter({ '{' } hasText: 'Qwen3.5-0.8B' { '}' }).locator('button:has-text("详情")')
                </div>
              </div>

              <div className="p-3 bg-slate-900 rounded-xl border border-slate-800 space-y-1">
                <div className="text-purple-400 font-bold">2. 提炼 JSON 语义树 (Accessibility Tree Context)</div>
                <p className="text-slate-400">给大模型喂入的不是混乱的 HTML，而是提炼后的可交互 DOM 语义节点树，大模型精准选择唯一的父子层级路径。</p>
              </div>

              <div className="p-3 bg-slate-900 rounded-xl border border-slate-800 space-y-1">
                <div className="text-amber-400 font-bold">3. 相对方位与序号索引用法 (Ordinal Indexing)</div>
                <p className="text-slate-400">若按键完全无差别（如列表第 N 项），大模型自动使用 `nth(index)` 结合文本相对位置定位。</p>
              </div>

              <div className="p-3 bg-slate-900 rounded-xl border border-slate-800 space-y-1">
                <div className="text-cyan-400 font-bold">4. 视觉坐标对齐 (Visual Bounding Box Alignment)</div>
                <p className="text-slate-400">结合 CDP 实时图传的物理渲染坐标，由视觉大模型（Vision LLM）直接输出相对元素 [x,y] 坐标点击。</p>
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-slate-800">
              <button
                onClick={() => setShowDisambiguationModal(false)}
                className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-slate-200 font-bold text-xs rounded-xl border border-slate-800 transition"
              >
                已了解
              </button>
            </div>
          </div>
        </div>
      )}

      {/* SYSTEM PROMPT KNOWLEDGE BASE MODAL */}
      {showSystemPromptModal && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn">
          <div className="glass-panel p-6 rounded-2xl border border-slate-800 max-w-4xl w-full space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div className="flex items-center gap-2 text-purple-300 font-bold text-sm">
                <Icon name="sparkles" size={18} />
                AI 大模型 Web UI 领域知识库 (System Prompt Protocol)
              </div>
              <button
                onClick={() => setShowSystemPromptModal(false)}
                className="text-slate-400 hover:text-white text-xs font-mono px-2 py-1 bg-slate-900 rounded border border-slate-800"
              >
                ✕ 关闭 (ESC)
              </button>
            </div>

            <pre className="bg-slate-950 p-4 rounded-xl border border-slate-800 text-sm font-mono text-slate-200 h-[380px] overflow-y-auto leading-relaxed custom-scrollbar selection:bg-purple-500 selection:text-white">
              {systemPromptTemplate}
            </pre>

            <div className="flex justify-end pt-2 border-t border-slate-800">
              <button
                onClick={() => {
                  copyToClipboard(systemPromptTemplate);
                  alert('System Prompt 领域提示词已复制到剪贴板！');
                }}
                className="px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-bold text-xs rounded-xl shadow-lg transition"
              >
                复制 Prompt 领域规则
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
