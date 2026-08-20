# AI 软件测试 Agent 平台 (AI Test Agent Platform)

面向企业级 Web 应用（AI-Agent OS）的智能化自动化测试平台。通过大模型（LLM）理解业务语义与目标系统源码，自动规划测试步骤、生成并执行 Playwright / REST API 用例，实现「意图 → 用例 → 执行 → 定位 Bug → 自动报单」的端到端 AI 测试闭环。

## ✨ 核心功能

### 1. LLM 驱动的智能用例生成（Agent Planner）
- 支持自然语言 / 语音（Web Speech API）录入测试意图；
- 大模型结合**目标系统源码 + 真实界面元素 + 领域知识系统提示词**，推理补全操作步骤，编译产出可执行的 Playwright 自动化用例与 Pytest REST API 测试套件；
- 内置 20+ 功能模块测试用例库（auth / users / models / agents / bugs / GPU slices / hardware / audit-logs / e2e 等），与 AI-Agent-OS 平台路由/接口强绑定。

### 2. Playwright 执行引擎（runner_server.js）
- 自研 Playwright-Test 风格断言库，带**自动重试**（默认 5s 超时、200ms 轮询），解决异步渲染导致的 flaky / 误报；
- **三级作用域嵌套定位器**消歧（父容器 → 行对象 → 子按钮），解决页面同名按钮 / 重复元素点击错乱；
- **REST API 真实执行器**（api_executor.mjs）：轻量解析 pytest 代码为真实 HTTP 调用，运行时注入 `{{BASE}} / {{PASS}} / {{USER}}` 占位符、自动改写 URL、校验接口响应。

### 3. 多源用例执行与实时流
- 同时支持 **Playwright UI 用例**与**真实 REST API 用例**执行，支持屏幕实时取帧（screencast-frame）；
- SSE 实时流推送执行日志（run-log-stream），前端 LiveRunner 实时展示步骤 / 断言 / 结果，杜绝「排队中」假卡死。

### 4. Bug 管理与 GitLab 集成
- Bug 分级可视化，一键将失败用例**自动创建 GitLab Issue**（支持 GitLab 登录 / 凭证管理）；
- 源码克隆 → 扫描流程，供大模型读取目标代码生成更精准用例。

### 5. 报表与安全
- 基于真实执行结果渲染测试报告（含步骤明细）；
- 全量安全脱密处理，不泄露目标系统源码与敏感信息。

## 🏗️ 技术栈

| 层 | 技术 |
| --- | --- |
| 前端 | React 19 + Vite + TailwindCSS |
| 后端 | Node.js 原生 HTTP 服务（端口 8891） |
| 自动化 | Playwright（Chromium） |
| 模型 | DeepSeek / OpenAI 兼容层（内置信道 / LLM 代理） |
| 实时 | SSE 事件流 |
| 集成 | GitLab REST API |

## 🚀 快速开始

### 环境要求
- Node.js ≥ 18

### 安装依赖
```bash
npm install
```

### 配置（.env）
复制 `.env.example` 为 `.env`，按需填写：
```bash
# 默认测试目标（前端）
VITE_DEFAULT_TARGET_URL=http://127.0.0.1/login
VITE_DEFAULT_TARGET_USER=admin
VITE_DEFAULT_TARGET_PASS=

# 后端 runner_server
TARGET_URL=http://127.0.0.1/login
GITLAB_BASE=http://127.0.0.1
RUNNER_TOKEN=
```

### 启动后端 Runner Server（端口 8891）
```bash
node runner_server.js
```

### 启动前端
```bash
npm run dev
```
浏览器访问 Vite 提供的地址，进入平台各功能视图。

## 📁 目录结构

```
├── runner_server.js          # 后端执行引擎（Node 原生 HTTP）
├── api_executor.mjs          # pytest REST API 真实执行器
├── src/
│   ├── views/                # 前端功能视图
│   │   ├── AgentPlannerView.jsx   # Agent 规划 / 用例生成
│   │   ├── LiveRunnerView.jsx     # 实时执行
│   │   ├── InspectorStudioView.jsx# 检查器工作台
│   │   ├── TestCaseManagerView.jsx# 用例管理
│   │   ├── BugReportView.jsx      # Bug 报告 / GitLab
│   │   ├── ReportView.jsx         # 测试报告
│   │   ├── SandboxView.jsx        # 沙箱
│   │   └── DashboardView.jsx      # 仪表盘
│   ├── components/           # 通用组件
│   └── test_cases/           # 各模块测试用例库
├── generated_tests/          # LLM 生成的用例产物
├── outputs/                  # 执行结果 / 日志
└── public/                   # 静态资源
```

## 📄 License
© Tangjiahui <tangjiahui@aoni.com>，All rights reserved.
