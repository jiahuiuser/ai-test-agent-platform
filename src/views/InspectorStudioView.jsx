import React, { useState, useEffect } from 'react';
import { Icon } from '../components/Icons';

// 后端 runner server 端口 8891（其余视图一致）；vite 无 /api 代理，必须显式指向 8891
const RUNNER_BASE = `${window.location.protocol}//${window.location.hostname}:8891`;

export const InspectorStudioView = ({ onSaveToKb, onNavigateToPlanner, activeTarget }) => {
  const [activeSubTab, setActiveSubTab] = useState('code');
  const [gitUrl, setGitUrl] = useState('');
  const [gitBranch, setGitBranch] = useState('main');
  const [isCloning, setIsCloning] = useState(false);
  const [isScanning, setIsScanning] = useState(false);
  const [statusLog, setStatusLog] = useState('');
  const [cloned, setCloned] = useState(false);
  const [fileTree, setFileTree] = useState(null);
  const [scannedResult, setScannedResult] = useState({ routes: [], elements: [], apis: [] });
  const targetId = activeTarget?.id || '';
  const targetName = activeTarget?.name || '未选择目标平台';

  useEffect(() => {
    if (targetId) loadSourceStatus();
  }, [targetId]);

  function addLog(msg) {
    setStatusLog(prev => (prev ? prev + '\n' : '') + msg);
  }

  async function loadSourceStatus() {
    try {
      const r = await fetch(`${RUNNER_BASE}/api/source/status?targetId=${encodeURIComponent(targetId)}`);
      const data = await r.json();
      if (data.success && data.cloned) {
        setCloned(true);
        setFileTree(data.fileTree);
        if (data.scanResult) setScannedResult(data.scanResult);
        addLog(`[STATUS] 目标 "${targetName}" 已绑定源码，文件树已加载`);
      } else {
        setCloned(false);
        setFileTree(null);
      }
    } catch {}
  }

  async function handleClone() {
    if (!targetId) { addLog('[ERROR] 请先选择一个测试目标平台'); return; }
    if (!gitUrl.trim()) { addLog('[ERROR] 请输入 GitLab 仓库地址'); return; }
    setIsCloning(true);
    addLog(`[CLONE] 正在从 GitLab 拉取源码到本地...`);
    try {
      const r = await fetch(`${RUNNER_BASE}/api/source/clone`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetId, gitUrl: gitUrl.trim(), branch: gitBranch.trim() || 'main' })
      });
      const data = await r.json();
      if (data.success) {
        setCloned(true);
        setFileTree(data.fileTree);
        addLog(`[CLONE] 源码已克隆到: ${data.targetDir}`);
      } else {
        addLog(`[CLONE-FAIL] ${data.error}`);
      }
    } catch (e) {
      addLog(`[CLONE-ERROR] ${e.message}`);
    }
    setIsCloning(false);
  }

  async function handleScan() {
    if (!targetId) { addLog('[ERROR] 请先选择一个测试目标平台'); return; }
    if (!cloned) { addLog('[ERROR] 请先拉取源码'); return; }
    setIsScanning(true);
    addLog(`[SCAN] 正在用大模型扫描源码，提取路由/元素/API...`);
    try {
      const r = await fetch(`${RUNNER_BASE}/api/source/scan`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ targetId })
      });
      const data = await r.json();
      if (data.success) {
        setScannedResult(data.scanResult);
        addLog(`[SCAN] 扫描完成! 路由:${data.scanResult.routes?.length || 0} 元素:${data.scanResult.elements?.length || 0} API:${data.scanResult.apis?.length || 0}`);
      } else {
        addLog(`[SCAN-FAIL] ${data.error}`);
      }
    } catch (e) {
      addLog(`[SCAN-ERROR] ${e.message}`);
    }
    setIsScanning(false);
  }

  function renderFileTree(nodes, depth = 0) {
    if (!nodes) return null;
    return nodes.map((n, i) => (
      <div key={i} style={{ paddingLeft: depth * 16 }}>
        {n.type === 'dir' ? (
          <div>
            <span className="text-cyan-400 font-mono text-sm">&#128193; {n.name}/</span>
            {n.children && renderFileTree(n.children, depth + 1)}
          </div>
        ) : (
          <span className="text-slate-400 font-mono text-sm block">&#128196; {n.name} {n.size ? <span className="text-slate-500">({(n.size / 1024).toFixed(0)}KB)</span> : null}</span>
        )}
      </div>
    ));
  }

  return (
    <div className="space-y-6 animate-fadeIn w-full">
      {/* Sub Header */}
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 glass-panel p-4 rounded-xl border border-slate-800/80 w-full">
        <div>
          <h1 className="text-lg font-bold text-white flex items-center gap-2">
            <Icon name="fileCode" size={18} className="text-cyan-400" />
            源码仓库扫描中心
          </h1>
          <p className="text-sm text-slate-400 mt-0.5">
            输入 GitLab 仓库地址自动拉取源码到本地，AI 扫描提取路由/元素/API，绑定到当前目标平台
          </p>
        </div>

        <div className="flex items-center gap-3">
          <div className={`px-3.5 py-1.5 rounded-lg text-sm font-semibold flex items-center gap-2 ${cloned ? 'bg-emerald-500/20 text-emerald-300 border border-emerald-500/30' : 'bg-slate-900 text-slate-400 border border-slate-800'}`}>
            <Icon name={cloned ? 'check' : 'circle'} size={14} />
            {cloned ? '源码已就绪' : '未拉取源码'}
          </div>
          <div className="px-3.5 py-1.5 rounded-lg bg-indigo-500/20 text-indigo-300 border border-indigo-500/30 text-sm font-semibold flex items-center gap-2">
            <Icon name="target" size={14} />
            目标: {targetName}
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 w-full">
        {/* Left: GitLab URL Input + Clone + Scan */}
        <div className="lg:col-span-5 glass-panel p-5 rounded-2xl border border-slate-800 space-y-4 flex flex-col">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <Icon name="gitBranch" size={16} className="text-cyan-400" />
              <span className="text-sm font-bold text-slate-200">1. 输入 GitLab 仓库地址并拉取</span>
            </div>
            <span className="text-sm text-cyan-300 font-mono">1:1 绑定目标</span>
          </div>

          {/* GitLab URL Input */}
          <div className="space-y-3">
            <label className="text-sm font-semibold text-slate-300 block">
              GitLab 仓库地址:
            </label>
            <input
              value={gitUrl}
              onChange={(e) => setGitUrl(e.target.value)}
              className="w-full bg-slate-950 p-3 rounded-xl border border-slate-800 font-mono text-sm text-slate-200 focus:outline-none focus:border-cyan-500"
              placeholder="http://10.10.250.218/tangjiahui/ai-agent-os.git"
            />
            <div className="flex gap-3">
              <div className="flex-1">
                <label className="text-xs text-slate-400 block mb-1">分支 (Branch)</label>
                <input
                  value={gitBranch}
                  onChange={(e) => setGitBranch(e.target.value)}
                  className="w-full bg-slate-950 p-2 rounded-lg border border-slate-800 font-mono text-sm text-slate-200 focus:outline-none focus:border-cyan-500"
                  placeholder="main"
                />
              </div>
              <div className="flex items-end">
                <button
                  onClick={handleClone}
                  disabled={isCloning || !gitUrl.trim()}
                  className="px-4 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white font-bold text-sm shadow-lg shadow-cyan-500/20 transition flex items-center gap-2 disabled:opacity-40 active:scale-95"
                >
                  <Icon name="download" size={14} className={isCloning ? 'animate-spin' : ''} />
                  {isCloning ? '拉取中...' : '拉取源码'}
                </button>
              </div>
            </div>
          </div>

          {/* Scan Button */}
          <div className="border-t border-slate-800 pt-3">
            <button
              onClick={handleScan}
              disabled={isScanning || !cloned}
              className="w-full px-5 py-2.5 rounded-xl bg-gradient-to-r from-purple-500 to-indigo-600 hover:from-purple-400 hover:to-indigo-500 text-white font-bold text-sm shadow-lg shadow-purple-500/20 transition flex items-center justify-center gap-2 disabled:opacity-40 active:scale-95"
            >
              <Icon name="sparkles" size={14} className={isScanning ? 'animate-spin' : ''} />
              {isScanning ? 'AI 扫描分析中...' : 'AI 扫描源码 (路由/元素/API)'}
            </button>
          </div>

          {/* Status Log */}
          {statusLog && (
            <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 text-sm font-mono text-cyan-300 leading-relaxed max-h-[200px] overflow-y-auto custom-scrollbar whitespace-pre-wrap">
              {statusLog}
            </div>
          )}

          {/* File Tree */}
          {fileTree && (
            <div className="space-y-2 flex-1 overflow-y-auto custom-scrollbar">
              <span className="text-sm font-bold text-slate-300 flex items-center gap-1.5">
                <Icon name="folder" size={14} className="text-amber-400" />
                文件结构 (top 3 levels)
              </span>
              <div className="p-3 rounded-xl bg-slate-950 border border-slate-800 space-y-0.5 max-h-[260px] overflow-y-auto custom-scrollbar">
                {renderFileTree(fileTree)}
              </div>
            </div>
          )}
        </div>

        {/* Right: Scan Results */}
        <div className="lg:col-span-7 glass-panel p-5 rounded-2xl border border-slate-800 space-y-4 flex flex-col">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <Icon name="layers" size={16} className="text-purple-400" />
              <span className="text-sm font-bold text-slate-200">2. AI 提取的页面路由、UI 选择器与 API 规范</span>
            </div>
            <span className="text-sm text-emerald-400 font-mono">
              {scannedResult.apis?.length > 0 ? 'AI Extracted' : '等待扫描'}
            </span>
          </div>

          <div className="space-y-4 overflow-y-auto flex-1 custom-scrollbar pr-1">
            {(!scannedResult.routes || scannedResult.routes.length === 0) && (!scannedResult.apis || scannedResult.apis.length === 0) ? (
              <div className="p-12 text-center text-slate-400 font-mono text-sm space-y-3">
                <Icon name="search" size={32} className="mx-auto text-slate-500" />
                <p>暂无扫描结果</p>
                <p className="text-xs text-slate-500">请在左侧输入 GitLab 仓库地址 → 拉取源码 → 点击 AI 扫描</p>
              </div>
            ) : (
              <>
                {scannedResult.routes?.length > 0 && (
                  <div className="space-y-2">
                    <span className="text-sm font-bold text-slate-300 flex items-center gap-1.5">
                      <Icon name="globe" size={14} className="text-cyan-400" />
                      路由分析 (Routes: {scannedResult.routes.length})
                    </span>
                    <div className="flex flex-wrap gap-1.5 font-mono text-sm">
                      {scannedResult.routes.map((r, idx) => (
                        <span key={idx} className="px-2.5 py-1 rounded bg-slate-900 border border-slate-800 text-cyan-300 font-bold">
                          {typeof r === 'string' ? r : r.path || r}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                {scannedResult.elements?.length > 0 && (
                  <div className="space-y-2">
                    <span className="text-sm font-bold text-slate-300 flex items-center gap-1.5">
                      <Icon name="mousePointer" size={14} className="text-indigo-400" />
                      UI 节点与 DOM 定位选择器 (Selectors: {scannedResult.elements.length})
                    </span>
                    <div className="space-y-1.5 font-mono text-sm">
                      {scannedResult.elements.map((el, idx) => (
                        <div key={idx} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800/80 flex items-center justify-between">
                          <div className="space-y-0.5">
                            <span className="text-slate-200 font-sans font-semibold block">{el.name}</span>
                            <span className="text-cyan-300 font-mono text-xs">{el.selector}</span>
                          </div>
                          <span className="text-sm text-slate-400 bg-slate-900 px-2.5 py-1 rounded border border-slate-800">
                            {el.type}
                          </span>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {scannedResult.apis?.length > 0 && (
                  <div className="space-y-2">
                    <span className="text-sm font-bold text-slate-300 flex items-center gap-1.5">
                      <Icon name="zap" size={14} className="text-purple-400" />
                      RESTful API 定义 (APIs: {scannedResult.apis.length})
                    </span>
                    <div className="space-y-1.5 font-mono text-sm">
                      {scannedResult.apis.map((api, idx) => (
                        <div key={idx} className="p-2.5 rounded-xl bg-slate-950 border border-slate-800/80 space-y-1">
                          <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                              <span className="px-2 py-1 rounded bg-cyan-500/20 text-cyan-300 text-xs font-bold">
                                {api.method}
                              </span>
                              <span className="text-slate-200 font-bold">{api.endpoint}</span>
                            </div>
                            {api.description && <span className="text-xs text-slate-400">{api.description}</span>}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </div>

          <div className="pt-2 border-t border-slate-800 flex items-center justify-between">
            <span className="text-sm text-slate-400 font-mono">
              {scannedResult.apis?.length > 0 ? '扫描结果已持久化' : '等待提交扫描'}
            </span>
            <button
              onClick={onNavigateToPlanner}
              className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white font-bold text-sm shadow-lg transition flex items-center gap-1.5"
            >
              <Icon name="sparkles" size={14} />
              发送到用例规划中心合成测试
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
