// =============================================================================
// AI-Agent-OS 测试用例全集（汇总入口）
// 用例按模块拆分至 ./modules/ 目录，此文件统一汇总导出。
// 外部引用（App.jsx / BugReportView.jsx）继续从这里 import 默认导出，接口不变。
// 模块文件: agents.js, app_types.js, audit_logs.js, auth.js, bugs.js, desensitize.js, e2e.js, external_routes.js, gpu_slices.js, hardware.js, health.js, models.js, routes.js, system.js, token_usage.js, users.js
// =============================================================================
import AGENTS_CASES from './modules/agents.js';
import APP_TYPES_CASES from './modules/app_types.js';
import AUDIT_LOGS_CASES from './modules/audit_logs.js';
import AUTH_CASES from './modules/auth.js';
// 预置 BUG 用例已移除：Bug 提交中心只展示"用例跑失败时由大模型自动生成"的真实 bug
// import BUGS_CASES from './modules/bugs.js';
import DESENSITIZE_CASES from './modules/desensitize.js';
import E2E_CASES from './modules/e2e.js';
import EXTERNAL_ROUTES_CASES from './modules/external_routes.js';
import GPU_SLICES_CASES from './modules/gpu_slices.js';
import HARDWARE_CASES from './modules/hardware.js';
import HEALTH_CASES from './modules/health.js';
import MODELS_CASES from './modules/models.js';
import ROUTES_CASES from './modules/routes.js';
import SYSTEM_CASES from './modules/system.js';
import TOKEN_USAGE_CASES from './modules/token_usage.js';
import USERS_CASES from './modules/users.js';
import DIMENSION_CASES from './dimension_cases.js';
import SUPPLEMENT_CASES from './supplement_cases.js';
import API_CASES from './api_cases.js';

const ALL_TEST_CASES_FULL = [
  ...AGENTS_CASES,
  ...APP_TYPES_CASES,
  ...AUDIT_LOGS_CASES,
  ...AUTH_CASES,
  // ...BUGS_CASES,
  ...DESENSITIZE_CASES,
  ...E2E_CASES,
  ...EXTERNAL_ROUTES_CASES,
  ...GPU_SLICES_CASES,
  ...HARDWARE_CASES,
  ...HEALTH_CASES,
  ...MODELS_CASES,
  ...ROUTES_CASES,
  ...SYSTEM_CASES,
  ...TOKEN_USAGE_CASES,
  ...USERS_CASES,
  ...DIMENSION_CASES,
  ...SUPPLEMENT_CASES,
  ...API_CASES
];

export default ALL_TEST_CASES_FULL;
