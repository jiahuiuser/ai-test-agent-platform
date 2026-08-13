import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './Icons';

export const Header = ({
  llmConfig,
  setLlmConfig,
  onQuickRun,
  activeTarget,
  onOpenTargetManager
}) => {
  const [baseUrl, setBaseUrl] = useState(() => localStorage.getItem('llm_base_url') || '');
  const [apiKey, setApiKey] = useState(() => localStorage.getItem('llm_api_key') || '');
  const [modelName, setModelName] = useState(() => localStorage.getItem('llm_model_name') || '');

  const [showConfigModal, setShowConfigModal] = useState(false);
  const [testStatus, setTestStatus] = useState(null); // null | 'testing' | 'success' | 'error'
  const [testMessage, setTestMessage] = useState('');

  useEffect(() => {
    localStorage.setItem('llm_base_url', baseUrl);
    localStorage.setItem('llm_api_key', apiKey);
    localStorage.setItem('llm_model_name', modelName);
    if (setLlmConfig) {
      setLlmConfig({ baseUrl, apiKey, modelName });
    }
    // 将 LLM 配置同步到 Runner Server，供智能自愈（LLM 分析页面元素）使用
    if (baseUrl && apiKey) {
      const runnerBase = `${window.location.protocol}//${window.location.hostname}:8891`;
      fetch(`${runnerBase}/api/llm/config`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ endpoint: baseUrl, apiKey, model: modelName })
      }).catch(() => {});
    }
  }, [baseUrl, apiKey, modelName]);

  // Test connection to OpenAI-compatible endpoint (with automatic CORS proxy fallback)
  const testOpenAiConnection = async () => {
    if (!baseUrl) {
      setTestStatus('error');
      setTestMessage('请先输入 OpenAI 协议 Base URL 地址');
      return;
    }
    if (!apiKey) {
      setTestStatus('error');
      setTestMessage('请先输入您的 API Key 密钥');
      return;
    }
    if (!modelName) {
      setTestStatus('error');
      setTestMessage('请先输入要调用的模型名称 (Model ID)');
      return;
    }

    setTestStatus('testing');
    setTestMessage('正在向 OpenAI 协议端点测试握手 (包含跨域代理)...');

    const cleanBaseUrl = baseUrl.replace(/\/$/, '');
    const endpoint = cleanBaseUrl.endsWith('/chat/completions')
      ? cleanBaseUrl
      : cleanBaseUrl.endsWith('/v1')
      ? `${cleanBaseUrl}/chat/completions`
      : `${cleanBaseUrl}/v1/chat/completions`;

    try {
      let res;
      try {
        res = await fetch(endpoint, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'Authorization': `Bearer ${apiKey}`
          },
          body: JSON.stringify({
            model: modelName,
            messages: [{ role: 'user', content: 'Ping API Test' }],
            max_tokens: 5
          })
        });
      } catch (directErr) {
        // Fallback to proxy on port 8891 to bypass browser CORS origin restrictions
        const proxyUrl = `${window.location.protocol}//${window.location.hostname}:8891/api/llm-proxy`;
        res = await fetch(proxyUrl, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            endpoint,
            apiKey,
            payload: {
              model: modelName,
              messages: [{ role: 'user', content: 'Ping API Test' }],
              max_tokens: 5
            }
          })
        });
      }

      if (res.ok) {
        const data = await res.json();
        setTestStatus('success');
        setTestMessage(`✅ OpenAI 协议 API 连通成功！模型 [${data.model || modelName}] 响应 HTTP 200 OK`);
      } else {
        const errData = await res.json().catch(() => ({}));
        setTestStatus('error');
        setTestMessage(`❌ API 握手响应 HTTP ${res.status}: ${errData.error?.message || errData.message || res.statusText || '请核对 Key 或模型名称'}`);
      }
    } catch (err) {
      setTestStatus('error');
      setTestMessage(`❌ 网络错误: ${err.message}，请核对 Base URL 地址与端口。`);
    }
  };

  const modalJSX = showConfigModal ? (
    <div className="fixed inset-0 z-[99999] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn">
      <div className="glass-panel w-full max-w-lg rounded-2xl border border-slate-700 bg-slate-950 p-6 space-y-4 shadow-[0_0_50px_rgba(0,0,0,0.8)] my-auto max-h-[92vh] overflow-y-auto custom-scrollbar">
        <div className="flex items-center justify-between border-b border-slate-800 pb-3 sticky top-0 bg-slate-950/90 backdrop-blur-sm z-10 pt-1">
          <div className="flex items-center gap-2">
            <Icon name="key" size={18} className="text-indigo-400" />
            <h3 className="text-sm font-bold text-white">AI 用例生成模型 API 配置 (OpenAI 协议标准)</h3>
          </div>
          <button
            onClick={() => setShowConfigModal(false)}
            className="p-1.5 rounded-lg bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800 transition"
          >
            <Icon name="x" size={16} />
          </button>
        </div>

        <div className="space-y-4 text-xs">
          <p className="text-slate-400">
            请配置您的真实 API 参数（完全兼容 OpenAI 接口协议标准）：
          </p>

          <div className="space-y-3 font-mono">
            {/* Endpoint Base URL */}
            <div className="space-y-1">
              <label className="text-slate-300 font-semibold block">1. OpenAI 协议 API Endpoint (Base URL):</label>
              <input
                type="text"
                value={baseUrl}
                onChange={(e) => setBaseUrl(e.target.value)}
                className="w-full bg-slate-900 px-3 py-2.5 rounded-xl border border-slate-700 text-slate-100 font-mono text-xs focus:outline-none focus:border-indigo-500"
                placeholder="例如: http://10.10.250.219/v1 或 https://api.deepseek.com/v1"
              />
            </div>

            {/* API Key */}
            <div className="space-y-1">
              <label className="text-slate-300 font-semibold block">2. API Key (Authorization Bearer Key):</label>
              <input
                type="password"
                value={apiKey}
                onChange={(e) => setApiKey(e.target.value)}
                className="w-full bg-slate-900 px-3 py-2.5 rounded-xl border border-slate-700 text-slate-100 font-mono text-xs focus:outline-none focus:border-indigo-500"
                placeholder="请输入您的 API Key (格式如 sk-xxxxxxxx)"
              />
            </div>

            {/* Model Name */}
            <div className="space-y-1">
              <label className="text-slate-300 font-semibold block">3. 调用模型名称 (Model ID Name):</label>
              <input
                type="text"
                value={modelName}
                onChange={(e) => setModelName(e.target.value)}
                className="w-full bg-slate-900 px-3 py-2.5 rounded-xl border border-slate-700 text-slate-100 font-mono text-xs focus:outline-none focus:border-indigo-500"
                placeholder="请输入您调用的模型名称 (如 DeepSeek-V4-Flash / deepseek-chat)"
              />
            </div>
          </div>

          {/* Status Box */}
          {testMessage && (
            <div
              className={`p-3.5 rounded-xl border text-xs font-mono transition leading-relaxed ${
                testStatus === 'success'
                  ? 'bg-emerald-500/10 border-emerald-500/40 text-emerald-300'
                  : testStatus === 'error'
                  ? 'bg-rose-500/10 border-rose-500/40 text-rose-300'
                  : 'bg-cyan-500/10 border-cyan-500/40 text-cyan-300 animate-pulse'
              }`}
            >
              {testMessage}
            </div>
          )}
        </div>

        <div className="flex items-center justify-between pt-3 border-t border-slate-800 sticky bottom-0 bg-slate-950/90 backdrop-blur-sm z-10">
          <button
            onClick={testOpenAiConnection}
            disabled={testStatus === 'testing'}
            className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-cyan-300 border border-slate-800 font-bold text-xs flex items-center gap-1.5 disabled:opacity-50"
          >
            <Icon name="refresh" size={14} className={testStatus === 'testing' ? 'animate-spin' : ''} />
            测试 API 协议握手
          </button>

          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowConfigModal(false)}
              className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 text-xs"
            >
              取消
            </button>
            <button
              onClick={() => {
                localStorage.setItem('llm_base_url', baseUrl);
                localStorage.setItem('llm_api_key', apiKey);
                localStorage.setItem('llm_model_name', modelName);
                // 主动上报给 Runner Server，确保智能生成/自愈立即可用（不依赖 effect 时机）
                if (baseUrl && apiKey) {
                  const runnerBase = `${window.location.protocol}//${window.location.hostname}:8891`;
                  fetch(`${runnerBase}/api/llm/config`, {
                    method: 'POST',
                    headers: { 'Content-Type': 'application/json' },
                    body: JSON.stringify({ endpoint: baseUrl, apiKey, model: modelName })
                  }).then(() => {
                    setTestStatus('success');
                    setTestMessage(`✅ LLM 配置已同步到执行引擎，模型 [${modelName || '未填'}]`);
                  }).catch(() => {
                    setTestStatus('error');
                    setTestMessage('⚠️ 配置已保存，但同步到执行引擎失败（Runner 8891 未运行？）');
                  });
                }
                setShowConfigModal(false);
              }}
              className="px-4 py-2 rounded-xl bg-gradient-to-r from-indigo-500 to-cyan-500 hover:from-indigo-400 hover:to-cyan-400 text-white font-bold text-xs shadow-lg"
            >
              保存配置
            </button>
          </div>
        </div>
      </div>
    </div>
  ) : null;

  return (
    <header className="sticky top-0 z-40 glass-panel border-b border-slate-800 px-8 py-4 flex flex-wrap items-center justify-between gap-4 w-full">
      {/* Brand & Logo */}
      <div className="flex items-center gap-3">
        <div className="w-10 h-10 rounded-xl bg-gradient-to-tr from-cyan-500 via-indigo-500 to-purple-600 p-[1px] shadow-lg shadow-cyan-500/20">
          <div className="w-full h-full bg-slate-950 rounded-[11px] flex items-center justify-center">
            <Icon name="bot" size={22} className="text-cyan-400 animate-pulse" />
          </div>
        </div>
        <div>
          <div className="flex items-center gap-2">
            <h1 className="text-lg font-bold bg-gradient-to-r from-white via-slate-200 to-cyan-300 bg-clip-text text-transparent">
              AI 自动化测试 Agent 管理平台
            </h1>

            {/* 目标平台选择器 */}
            <button
              onClick={onOpenTargetManager}
              className="group relative px-2.5 py-0.5 text-xs font-semibold rounded-full bg-indigo-500/10 text-indigo-400 border border-indigo-500/30 flex items-center gap-1.5 font-mono hover:bg-indigo-500/20 transition"
              title="点击管理目标平台"
            >
              <span className={`w-1.5 h-1.5 rounded-full ${activeTarget ? 'bg-emerald-400' : 'bg-amber-400'} ${activeTarget ? 'animate-ping' : ''}`}></span>
              <span className="max-w-[120px] truncate">{activeTarget?.name || '未选择平台'}</span>
              <svg xmlns="http://www.w3.org/2000/svg" width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="opacity-60 group-hover:opacity-100 shrink-0">
                <polyline points="6 9 12 15 18 9" />
              </svg>
            </button>
          </div>
          <p className="text-xs text-slate-400 flex items-center gap-2">
            <span>自然语言/语音需求解析 · Playwright Web UI & Pytest REST API 自动化生成与跑测</span>
            {activeTarget && (
              <span className="text-[10px] text-slate-500 font-mono hidden sm:inline">当前: {activeTarget.url}</span>
            )}
          </p>
        </div>
      </div>

      {/* OpenAI Protocol API Configurator */}
      <div className="flex items-center gap-4 flex-wrap">
        <div className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-slate-900/80 border border-slate-800 text-xs font-mono">
          <Icon name="cpu" size={14} className="text-indigo-400" />
          <span className="text-slate-400 hidden sm:inline">AI 模型:</span>
          <span className="text-slate-200 font-bold">{modelName || '未配置 Model ID'}</span>
          <button
            onClick={() => setShowConfigModal(true)}
            className={`px-3 py-1 rounded-lg text-xs font-mono font-bold transition flex items-center gap-1 border ${
              apiKey && modelName && baseUrl
                ? 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40 hover:bg-emerald-500/30'
                : 'bg-amber-500/20 text-amber-300 border-amber-500/40 hover:bg-amber-500/30 animate-pulse'
            }`}
          >
            <Icon name="key" size={12} />
            {apiKey && modelName ? 'API 已配置' : '配置 API Key & Endpoint'}
          </button>
        </div>

        {/* Right Quick Action */}
        <button
          onClick={onQuickRun}
          className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white text-xs font-bold shadow-lg shadow-cyan-500/20 transition flex items-center gap-1.5 active:scale-95"
        >
          <Icon name="play" size={15} />
          一键全链路跑测
        </button>
      </div>

      {/* Render Modal directly to document.body via Portal */}
      {modalJSX && createPortal(modalJSX, document.body)}
    </header>
  );
};
