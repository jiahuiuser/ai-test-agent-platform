// 集中配置：目标/凭据默认值统一从构建期环境变量读取，避免在源码中写死敏感信息。
// 使用方式：构建时设置 VITE_DEFAULT_TARGET_URL / VITE_DEFAULT_TARGET_USER / VITE_DEFAULT_TARGET_PASS
// 未设置时使用本地占位地址与空密码（需在 TargetManager 中配置真实目标）。
export const DEFAULT_TARGET_URL = import.meta.env.VITE_DEFAULT_TARGET_URL || 'http://127.0.0.1/login';
export const DEFAULT_TARGET_IP = import.meta.env.VITE_DEFAULT_TARGET_IP || '127.0.0.1';
export const DEFAULT_TARGET_USER = import.meta.env.VITE_DEFAULT_TARGET_USER || 'admin';
export const DEFAULT_TARGET_PASS = import.meta.env.VITE_DEFAULT_TARGET_PASS || '';
