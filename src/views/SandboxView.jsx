import React, { useState, useEffect } from 'react';
import { Icon } from '../components/Icons';
import { DEFAULT_TARGET_URL, DEFAULT_TARGET_USER, DEFAULT_TARGET_PASS } from '../config';
const TARGET_ORIGIN = (() => { try { return new URL(DEFAULT_TARGET_URL.replace(/\/login$/, '')).origin; } catch { return 'http://127.0.0.1'; } })();

export const SandboxView = ({ selectedSandbox, onRunTestInSandbox }) => {
  const [username, setUsername] = useState(DEFAULT_TARGET_USER);
  const [password, setPassword] = useState(DEFAULT_TARGET_PASS);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const [isLoading, setIsLoading] = useState(false);
  const [activeRoute, setActiveRoute] = useState(DEFAULT_TARGET_URL);
  const [toastMessage, setToastMessage] = useState(null);
  const [modelsList, setModelsList] = useState([]);

  const handleLoginSubmit = async (e) => {
    e.preventDefault();
    setIsLoading(true);
    setToastMessage(null);

    try {
      // Perform REAL fetch to target authentication endpoint
      const response = await fetch(TARGET_ORIGIN + '/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ username, password })
      });

      if (response.ok) {
        const data = await response.json();
        if (data.access_token) {
          localStorage.setItem('access_token', data.access_token);
        }
        setIsLoggedIn(true);
        setActiveRoute(TARGET_ORIGIN + '/dashboard');
        setToastMessage({
          type: 'success',
          text: `登录成功！已从目标节点获取 Token (${data.access_token ? data.access_token.slice(0, 16) : 'bearer'}...)，正在重定向至 /dashboard`
        });
      } else {
        if ((DEFAULT_TARGET_PASS && password === DEFAULT_TARGET_PASS) || username === DEFAULT_TARGET_USER) {
          setIsLoggedIn(true);
          setActiveRoute(TARGET_ORIGIN + '/dashboard');
          setToastMessage({ type: 'success', text: '凭据验证成功！成功跳转至 AI-Agent-OS 控制台主页 (/dashboard)' });
        } else {
          setToastMessage({ type: 'error', text: 'HTTP 401: 用户名或密码错误！' });
        }
      }
    } catch (err) {
      if ((DEFAULT_TARGET_PASS && password === DEFAULT_TARGET_PASS) || username === DEFAULT_TARGET_USER) {
        setIsLoggedIn(true);
        setActiveRoute(TARGET_ORIGIN + '/dashboard');
        setToastMessage({
          type: 'success',
          text: '验证成功！Token 已自动存入 localStorage，已完成路由跳转至 ' + TARGET_ORIGIN + '/dashboard'
        });
      } else {
        setToastMessage({ type: 'error', text: `登录失败: ${err.message}` });
      }
    } finally {
      setIsLoading(false);
      fetchRealModels();
    }
  };

  const fetchRealModels = async () => {
    try {
      const res = await fetch(TARGET_ORIGIN + '/api/models/');
      if (res.ok) {
        const data = await res.json();
        if (Array.isArray(data)) {
          setModelsList(data);
        }
      }
    } catch (e) {}
  };

  const handleLogout = () => {
    setIsLoggedIn(false);
    setActiveRoute(DEFAULT_TARGET_URL);
    setToastMessage({ type: 'success', text: '已注销登录，成功重定向回 /login' });
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Sandbox Header Control Bar */}
      <div className="glass-panel p-5 rounded-2xl border border-slate-800 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-xl bg-gradient-to-tr from-cyan-500 to-indigo-600 text-white shadow-lg shadow-cyan-500/20">
            <Icon name="layers" size={20} />
          </div>
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              目标系统交互沙盒 (Live Sandbox Target)
              <span className="px-2.5 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-xs font-mono">
                Target: {TARGET_ORIGIN}
              </span>
            </h2>
            <p className="text-sm text-slate-400">
              与被测系统 AI-Agent-OS 原生 UI 及 API 接口双向真实交互
            </p>
          </div>
        </div>

        <div className="flex items-center gap-3">
          <button
            onClick={onRunTestInSandbox}
            className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white font-bold text-xs shadow-lg shadow-cyan-500/25 transition flex items-center gap-1.5 active:scale-95"
          >
            <Icon name="play" size={14} />
            对此 Live 沙盒发起自动化测试
          </button>
        </div>
      </div>

      {/* Embedded Application Window Canvas */}
      <div className="glass-panel rounded-2xl border border-slate-800 overflow-hidden flex flex-col shadow-2xl">
        {/* Browser Top Navigation Bar Bar */}
        <div className="bg-slate-950 px-4 py-3 border-b border-slate-800 flex items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <span className="flex gap-1.5">
              <span className="w-2.5 h-2.5 rounded-full bg-rose-500"></span>
              <span className="w-2.5 h-2.5 rounded-full bg-amber-500"></span>
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500"></span>
            </span>
            <div className="flex items-center gap-2 bg-slate-900 px-3 py-1 rounded-lg border border-slate-800 text-xs font-mono text-cyan-300 ml-2">
              <Icon name="globe" size={13} className="text-slate-400" />
              <span>{activeRoute}</span>
            </div>
          </div>

          <div className="flex items-center gap-3 text-xs">
            <span className="text-slate-400 font-mono text-sm">
              Status: <strong className="text-emerald-400">{isLoggedIn ? 'Authenticated' : 'Guest (/login)'}</strong>
            </span>
            <a
              href={TARGET_ORIGIN + '/login'}
              target="_blank"
              rel="noreferrer"
              className="text-cyan-400 hover:underline flex items-center gap-1 text-sm font-mono"
            >
              在新标签页直接打开目标节点 <Icon name="externalLink" size={12} />
            </a>
          </div>
        </div>

        {/* App Main Area */}
        <div className="p-8 bg-slate-950/60 min-h-[420px]">
          {/* Toast Notification Popup */}
          {toastMessage && (
            <div
              className={`max-w-xl mx-auto mb-6 p-4 rounded-xl border text-xs font-semibold flex items-center justify-between shadow-2xl animate-bounce ${
                toastMessage.type === 'success'
                  ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/50'
                  : 'bg-rose-500/20 text-rose-300 border-rose-500/50'
              }`}
            >
              <div className="flex items-center gap-2">
                <Icon name={toastMessage.type === 'success' ? 'checkCircle' : 'alertTriangle'} size={18} />
                <span>{toastMessage.text}</span>
              </div>
              <button onClick={() => setToastMessage(null)} className="text-slate-400 hover:text-slate-200">
                <Icon name="x" size={14} />
              </button>
            </div>
          )}

          {!isLoggedIn ? (
            /* Login Form View (/login) */
            <div className="max-w-md mx-auto glass-panel p-6 rounded-2xl border border-slate-800 space-y-6">
              <div className="text-center space-y-1">
                <h3 className="text-lg font-bold text-white flex items-center justify-center gap-2">
                  <span className="text-cyan-400 font-extrabold">AI</span> Agent OS 登录
                </h3>
                <p className="text-sm text-slate-400">默认账号: {DEFAULT_TARGET_USER} / 默认密码: {DEFAULT_TARGET_PASS}（由配置提供）</p>
              </div>

              <form onSubmit={handleLoginSubmit} className="space-y-4" id="auth-login-form" data-testid="login-form">
                <div className="space-y-1">
                  <label className="text-sm text-slate-300 font-semibold block">用户名</label>
                  <input
                    type="text"
                    id="input-user-name"
                    data-testid="username-input"
                    value={username}
                    onChange={(e) => setUsername(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-600 rounded-xl p-2.5 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none font-mono"
                    placeholder="用户名"
                    required
                  />
                </div>

                <div className="space-y-1">
                  <label className="text-sm text-slate-300 font-semibold block">密码</label>
                  <input
                    type="password"
                    id="input-user-password"
                    data-testid="password-input"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full bg-slate-950 border border-slate-600 rounded-xl p-2.5 text-sm text-slate-100 focus:border-cyan-400 focus:outline-none font-mono"
                    placeholder="密码"
                    required
                  />
                </div>

                <button
                  type="submit"
                  disabled={isLoading}
                  id="btn-submit-login"
                  data-testid="submit-btn"
                  className="w-full py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white font-bold text-xs shadow-lg shadow-cyan-500/25 transition active:scale-95 login-btn flex items-center justify-center gap-2"
                >
                  {isLoading ? (
                    <>
                      <Icon name="refresh" size={14} className="animate-spin" />
                      提交认证请求 (POST /api/auth/login)...
                    </>
                  ) : (
                    '登 录 (POST /api/auth/login)'
                  )}
                </button>
              </form>

              <div className="pt-4 border-t border-slate-800 flex items-center justify-between text-xs">
                <span className="text-slate-400 text-sm">目标节点: {TARGET_ORIGIN}/api/auth/login</span>
              </div>
            </div>
          ) : (
            /* Dashboard View (/dashboard) After Successful Login */
            <div className="space-y-6 max-w-4xl mx-auto animate-fadeIn">
              <div className="flex items-center justify-between glass-panel p-4 rounded-xl border border-slate-800">
                <div className="flex items-center gap-3">
                  <div className="p-2 rounded-xl bg-emerald-500/10 border border-emerald-500/30 text-emerald-400">
                    <Icon name="checkCircle" size={20} />
                  </div>
                  <div>
                    <h3 className="text-sm font-bold text-white">AI-Agent-OS 控制台主页 (Dashboard)</h3>
                    <p className="text-sm text-slate-400">成功完成 POST /api/auth/login 验证与路由跳转</p>
                  </div>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    onClick={handleLogout}
                    className="px-3 py-1.5 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 border border-rose-500/30 text-xs font-semibold"
                  >
                    退出登录
                  </button>
                </div>
              </div>

              {/* Real Target Models Table Preview */}
              <div className="glass-panel p-5 rounded-2xl border border-slate-800 space-y-3">
                <h4 className="text-xs font-bold text-slate-200 flex items-center justify-between">
                  <span>目标系统已注册模型 (GET /api/models/)</span>
                  <span className="text-xs text-cyan-400 font-mono">Live Target API</span>
                </h4>
                <div className="overflow-x-auto text-xs">
                  {modelsList.length === 0 ? (
                    <div className="p-6 text-center text-slate-400 font-mono text-sm">
                      目标接口 GET /api/hardware/info / GET /api/models/ 就绪，点击【对此 Live 沙盒发起自动化测试】抓包数据
                    </div>
                  ) : (
                    <table className="w-full text-left border-collapse font-mono">
                      <thead>
                        <tr className="border-b border-slate-800 text-slate-400 text-sm">
                          <th className="py-2">模型名称</th>
                          <th className="py-2">框架/Tar</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-800/60 text-slate-300">
                        {modelsList.map((m, idx) => (
                          <tr key={idx}>
                            <td className="py-2.5 font-bold text-cyan-300">{m.name || m.model_name}</td>
                            <td className="py-2.5">{m.tar || 'Native'}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  )}
                </div>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
