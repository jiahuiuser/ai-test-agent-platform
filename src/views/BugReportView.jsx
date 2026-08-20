import React, { useState, useCallback, useEffect } from 'react';
import ALL_TEST_CASES from '../test_cases/all_test_cases';
import { Icon } from '../components/Icons';
import { bugGrade, bugLabels } from './bugDetails';

const GITLAB_BASE = import.meta.env.VITE_GITLAB_BASE || 'http://127.0.0.1';
const GITLAB_PROJECT = 'aoniclaw/ai-agent-os';
// Runner Server 代理：GitLab 请求全部经本机 8891 转发，规避浏览器 CORS 限制
const RUNNER_BASE = `${window.location.protocol}//${window.location.hostname}:8891`;

const SEV_COLOR = {
  致命: 'bg-red-600/20 text-red-400 border-red-600/30',
  严重: 'bg-amber-500/20 text-amber-400 border-amber-500/30',
  一般: 'bg-slate-500/20 text-slate-400 border-slate-500/30'
};
const PRI_COLOR = {
  高: 'bg-red-600/20 text-red-400 border-red-600/30',
  中: 'bg-cyan-500/20 text-cyan-400 border-cyan-500/30',
  低: 'bg-slate-500/20 text-slate-400 border-slate-500/30'
};

function BugCardView({ bug, selected, onSelect, submitted, detail }) {
  const g = bugGrade(detail?.severity);
  return (
    <button onClick={onSelect}
      className={`w-full text-left p-4 rounded-lg border transition-all ${selected ? 'border-cyan-500/60 bg-cyan-500/5' : 'border-slate-800 hover:border-slate-600 bg-slate-900/40'}`}>
      <div className="flex items-center gap-2 mb-1">
        <span className={`px-2.5 py-1 rounded text-xs font-mono font-bold border ${SEV_COLOR[g.severityLabel]}`}>{g.severityLabel}</span>
        <span className={`px-2.5 py-1 rounded text-xs font-mono font-bold border ${PRI_COLOR[g.priorityLabel]}`}>优先级:{g.priorityLabel}</span>
        <span className="text-sm text-slate-400 font-mono">{bug.id}</span>
        {submitted && <span className="ml-auto px-2.5 py-1 rounded text-xs bg-green-500/20 text-green-400 border border-green-500/30 font-mono">已提交</span>}
      </div>
      <div className="text-sm font-medium text-slate-200">{detail?.title || bug.name}</div>
      <div className="text-sm text-slate-400 mt-1">{detail?.module} · {detail?.endpoint}</div>
    </button>
  );
}

export function BugReportView() {
  // 只展示"真实跑出来的 bug"（用例失败时由大模型自动生成并关联用例）
  const [autoBugs, setAutoBugs] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [gitlabUrl, setGitlabUrl] = useState(GITLAB_BASE);
  const [gitlabProject, setGitlabProject] = useState(GITLAB_PROJECT);
  const [gitlabUser, setGitlabUser] = useState('');
  const [gitlabPass, setGitlabPass] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [submittedIds, setSubmittedIds] = useState(() => {
    try { return JSON.parse(localStorage.getItem('submitted_bugs') || '[]'); } catch { return []; }
  });
  const [log, setLog] = useState([]);
  const [status, setStatus] = useState('idle');
  const [llmState, setLlmState] = useState('loading');

  // 拉取自动生成的 bug（关联用例，由大模型写出）
  const refreshAutoBugs = useCallback(async () => {
    try {
      const r = await fetch(`${RUNNER_BASE}/api/bugs`);
      const d = await r.json();
      setAutoBugs(Array.isArray(d.bugs) ? d.bugs : []);
      setLlmState('ok');
    } catch (e) {
      setLlmState('error');
      setAutoBugs([]);
    }
  }, []);
  useEffect(() => { refreshAutoBugs(); }, [refreshAutoBugs]);

  // 展示列表：仅真实跑出来的自动生成 bug
  const bugCaseList = autoBugs.map(b => ({ id: b.id, name: b.title || b.name, target: b.endpoint || '', type: 'API', source: 'auto' }));

  const selectedBug = bugCaseList.find(b => b.id === selectedId);
  const selectedAuto = selectedBug?.source === 'auto' ? autoBugs.find(b => b.id === selectedId) : null;
  const selectedDetail = selectedAuto || null;

  const addLog = (msg, type = 'info') => {
    setLog(prev => [...prev, { msg, type, time: new Date().toLocaleTimeString() }]);
  };
  const addLogRef = addLog;

  const gitlabLogin = useCallback(async (user, pass, url, log) => {
    log(`[GITLAB] 正在登录 ${url}...`, 'exec');
    try {
      const r = await fetch(`${RUNNER_BASE}/api/gitlab/login`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ baseUrl: url, username: user, password: pass })
      });
      const d = await r.json();
      if (d.success && d.user) {
        log(`[GITLAB] 登录成功: ${d.user.name} (${d.user.username})${d.cached ? ' [缓存]' : ''}`, 'info');
        return { cookie: true, baseUrl: url };
      }
      log(`[ERROR] GitLab 登录失败: ${d.error || '未知错误'}`, 'error');
      return null;
    } catch (e) {
      log(`[ERROR] GitLab 代理连接失败: ${e.message}`, 'error');
      return null;
    }
  }, []);

  const buildDescription = (d) => {
    const g = bugGrade(d.severity);
    return [
    `## Bug 描述\n\n${d.title}`,
    `| 属性 | 值 |\n|---|---|\n| 严重程度 | ${g.severityLabel} |\n| 优先级 | 优先级：${g.priorityLabel} |\n| 所属模块 | ${d.module} |\n| 接口端点 | \`${d.endpoint}\` |\n| 发现时间 | ${new Date().toLocaleString()} |`,
    `## 复现步骤\n\n${d.steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}`,
    `## 期望结果\n\n${d.expected}`,
    `## 实际结果\n\n**${d.actual}**`,
    `## UI 操作步骤\n\n${d.steps.map((s, i) => `${i + 1}. ${s}`).join('\n')}`,
    `## 影响范围\n\n${d.impact}`,
    `## 接口截图/日志\n\n\`${d.screenshot}\``,
    `## 源码定位\n\n**可能出错文件**: \`${d.sourceFile}\`\n\n**原因分析**: ${d.sourceHint}`,
    '## 修复建议\n',
    '```python',
    d.codeSnippet,
    '```',
    '---',
    '*此 Issue 由 AI-Agent-OS 测试平台自动化测试发现并提交*'
    ].join('\n\n');
  };

  const submitSingle = async () => {
    if (!selectedBug || !selectedDetail) return;
    setSubmitting(true); setStatus('submitting');
    try {
      const session = await gitlabLogin(gitlabUser, gitlabPass, gitlabUrl, addLogRef);
      if (!session) { setSubmitting(false); setStatus('error'); return; }
      addLogRef(`[GITLAB] 创建 Issue: ${selectedDetail.title}`, 'exec');
      const r = await fetch(`${RUNNER_BASE}/api/gitlab/issues`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ baseUrl: gitlabUrl, project: gitlabProject, title: selectedDetail.title, description: buildDescription(selectedDetail), labels: bugLabels(selectedDetail.severity).join(',') })
      });
      const data = await r.json();
      if (data.success) {
        addLogRef(`[GITLAB] Issue 创建成功! #${data.iid} — ${data.web_url}`, 'info');
        setSubmittedIds(prev => { const next = [...prev, selectedId]; localStorage.setItem('submitted_bugs', JSON.stringify(next)); return next; });
        setStatus('success');
      } else {
        addLogRef(`[ERROR] 创建失败: ${data.error || '未知错误'}`, 'error');
        setStatus('error');
      }
    } catch (e) {
      addLogRef(`[ERROR] ${e.message}`, 'error'); setStatus('error');
    }
    setSubmitting(false);
  };

  const submitAll = async () => {
    const unsubmitted = bugCaseList.filter(b => !submittedIds.includes(b.id));
    if (!unsubmitted.length) { addLogRef('[INFO] 所有 Bug 已提交', 'info'); return; }
    const session = await gitlabLogin(gitlabUser, gitlabPass, gitlabUrl, addLogRef);
    if (!session) return;
    for (const bug of unsubmitted) {
      const detail = autoBugs.find(b => b.id === bug.id);
      if (!detail) { addLogRef(`SKIP ${bug.id}: 无详情`, 'error'); continue; }
      setSelectedId(bug.id);
      try {
        const r = await fetch(`${RUNNER_BASE}/api/gitlab/issues`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ baseUrl: gitlabUrl, project: gitlabProject, title: detail.title, description: buildDescription(detail), labels: bugLabels(detail.severity).join(',') })
        });
        const data = await r.json();
        if (data.success) {
          addLogRef(`OK ${bug.id} -> Issue #${data.iid}`, 'info');
          setSubmittedIds(prev => { const next = [...prev, bug.id]; localStorage.setItem('submitted_bugs', JSON.stringify(next)); return next; });
        } else {
          addLogRef(`FAIL ${bug.id}: ${data.error || '未知错误'}`, 'error');
        }
      } catch (e) {
        addLogRef(`FAIL ${bug.id}: ${e.message}`, 'error');
      }
    }
    addLogRef('[DONE] 批量提交完毕', 'exec');
  };

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between flex-wrap gap-4 glass-panel p-4 rounded-xl border border-slate-800/80">
        <div>
          <h1 className="text-lg font-bold text-slate-100 flex items-center gap-2">
            <Icon name="bug" size={20} className="text-rose-400" />
            Bug 提交中心
            <span className="text-xs text-slate-400 font-mono ml-1 font-normal">GitLab Issue 同步</span>
          </h1>
          <p className="text-xs text-slate-400 mt-0.5">审查已发现的 Bug 详情，确认无误后提交到 GitLab Issue Tracker</p>
        </div>
        <div className="flex items-center gap-2.5">
          <span className="text-xs font-mono text-slate-400">{submittedIds.length}/{bugCaseList.length} 已提交</span>
          {llmState === 'ok' && autoBugs.length > 0 && (
            <span className="text-xs font-mono text-cyan-400">{autoBugs.length} 条为用例自动生成</span>
          )}
          <button onClick={submitAll} disabled={submitting || submittedIds.length === bugCaseList.length}
            className="px-4 py-2 bg-gradient-to-r from-cyan-600 to-indigo-600 hover:from-cyan-500 hover:to-indigo-500 text-white text-xs font-bold rounded-lg disabled:opacity-40 transition">一键全部提交</button>
        </div>
      </div>

      <div className="bg-slate-900/50 border border-slate-800 rounded-xl p-4 grid grid-cols-1 md:grid-cols-4 gap-3 text-sm">
        <label className="flex flex-col gap-1"><span className="text-sm text-slate-400 font-mono">GitLab 地址</span>
          <input value={gitlabUrl} onChange={e => setGitlabUrl(e.target.value)} className="bg-slate-950 border border-slate-600 rounded px-2 py-1 text-xs" /></label>
        <label className="flex flex-col gap-1"><span className="text-sm text-slate-400 font-mono">项目路径</span>
          <input value={gitlabProject} onChange={e => setGitlabProject(e.target.value)} className="bg-slate-950 border border-slate-600 rounded px-2 py-1 text-xs" /></label>
        <label className="flex flex-col gap-1"><span className="text-sm text-slate-400 font-mono">用户名</span>
          <input value={gitlabUser} onChange={e => setGitlabUser(e.target.value)} className="bg-slate-950 border border-slate-600 rounded px-2 py-1 text-xs" /></label>
        <label className="flex flex-col gap-1"><span className="text-sm text-slate-400 font-mono">密码</span>
          <input type="password" value={gitlabPass} onChange={e => setGitlabPass(e.target.value)} className="bg-slate-950 border border-slate-600 rounded px-2 py-1 text-xs" /></label>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-4 gap-6">
        <div className="lg:col-span-1 space-y-2 max-h-[78vh] overflow-y-auto custom-scrollbar pr-1">
          {bugCaseList.map(bug => (
            <BugCardView key={bug.id} bug={bug}
              detail={autoBugs.find(b => b.id === bug.id)}
              selected={selectedId === bug.id}
              onSelect={() => setSelectedId(bug.id)} submitted={submittedIds.includes(bug.id)} />
          ))}
        </div>

        <div className="lg:col-span-3">
          {selectedDetail ? (
            <div className="bg-slate-900/60 border border-slate-800 rounded-xl p-5 space-y-4">
              <div className="flex items-start justify-between flex-wrap gap-3">
                <div className="min-w-0">
                  <h3 className="text-lg font-bold text-slate-100">{selectedDetail.title}</h3>
                  <div className="flex items-center gap-2 mt-1 flex-wrap">
                    <span className={`px-2.5 py-1 rounded text-xs font-mono font-bold border ${
                      SEV_COLOR[bugGrade(selectedDetail.severity).severityLabel]}`}>{bugGrade(selectedDetail.severity).severityLabel}</span>
                    <span className={`px-2.5 py-1 rounded text-xs font-mono font-bold border ${
                      PRI_COLOR[bugGrade(selectedDetail.severity).priorityLabel]}`}>优先级:{bugGrade(selectedDetail.severity).priorityLabel}</span>
                    <span className="text-sm text-slate-400">{selectedDetail.module}</span>
                    <span className="text-sm text-slate-500 font-mono">{selectedDetail.endpoint}</span>
                  </div>
                </div>
                <button onClick={submitSingle} disabled={submitting || submittedIds.includes(selectedId)}
                  className={`px-4 py-2 rounded-lg text-xs font-bold transition ${
                    submittedIds.includes(selectedId) ? 'bg-green-500/20 text-green-400 border border-green-500/30'
                    : 'bg-gradient-to-r from-red-600 to-amber-600 hover:from-red-500 hover:to-amber-500 text-white'}`}>
                  {submittedIds.includes(selectedId) ? '已提交' : '提交到 GitLab'}
                </button>
                {selectedAuto && (
                  <button
                    onClick={async () => {
                      try {
                        await fetch(`${RUNNER_BASE}/api/bugs/${encodeURIComponent(selectedAuto.id)}`, { method: 'DELETE' });
                        await refreshAutoBugs();
                        setSelectedId(null);
                      } catch (e) {}
                    }}
                    className="px-3 py-2 rounded-lg text-xs font-bold bg-slate-900 hover:bg-slate-800 text-slate-400 border border-slate-800 transition"
                  >删除</button>
                )}
              </div>

              {selectedAuto && (
                <div className="bg-cyan-950/40 border border-cyan-800/40 rounded-lg p-3 text-xs mb-1">
                  <span className="text-cyan-400 font-mono">🔗 关联用例:</span>{' '}
                  <span className="text-slate-200 font-mono">{selectedAuto.testName || selectedAuto.testId || '未知'}</span>
                  <span className="text-slate-500 ml-2">({selectedAuto.testId})</span>
                  <span className="text-slate-500 ml-2">· 由大模型自动生成</span>
                </div>
              )}

              <div className="grid grid-cols-2 gap-4 text-sm">
                <div className="bg-slate-950/60 rounded-lg p-3 border border-slate-800/50">
                  <div className="text-sm text-slate-400 font-mono mb-1">期望结果</div>
                  <div className="text-green-400 text-xs">{selectedDetail.expected}</div>
                </div>
                <div className="bg-slate-950/60 rounded-lg p-3 border border-slate-800/50">
                  <div className="text-sm text-slate-400 font-mono mb-1">实际结果</div>
                  <div className="text-red-400 text-xs">{selectedDetail.actual}</div>
                </div>
              </div>

              <div className="bg-slate-950/60 rounded-lg p-3 border border-slate-800/50">
                <div className="text-sm text-slate-400 font-mono mb-2">复现步骤 / UI 操作</div>
                <ol className="text-sm text-slate-300 space-y-1">
                  {selectedDetail.steps.map((s, i) => (<li key={i} className="flex gap-2"><span className="text-cyan-500 font-mono">{i + 1}.</span>{s}</li>))}
                </ol>
              </div>

              <div className="bg-slate-950/60 rounded-lg p-3 border border-slate-800/50">
                <div className="text-sm text-slate-400 font-mono mb-1">影响范围</div>
                <div className="text-amber-400 text-xs">{selectedDetail.impact}</div>
              </div>

              <div className="bg-slate-950/60 rounded-lg p-3 border border-slate-800/50">
                <div className="text-sm text-slate-400 font-mono mb-2">源码定位</div>
                <div className="text-sm text-slate-300 mb-2">
                  <span className="text-slate-400">可能出错文件:</span>{' '}
                  <code className="text-cyan-400 bg-cyan-500/10 px-1 rounded">{selectedDetail.sourceFile}</code>
                </div>
                <div className="text-sm text-slate-400 mb-2">{selectedDetail.sourceHint}</div>
                <pre className="bg-slate-950 rounded p-3 text-sm text-green-400 font-mono overflow-x-auto border border-slate-800/50">{selectedDetail.codeSnippet}</pre>
              </div>

              <div className="bg-slate-950/60 rounded-lg p-3 border border-slate-800/50">
                <div className="text-sm text-slate-400 font-mono mb-1">接口截图 / 日志</div>
                <div className="text-sm text-slate-400 font-mono bg-slate-950 rounded p-2 border border-slate-800/30">{selectedDetail.screenshot}</div>
              </div>
            </div>
          ) : (
            <div className="flex items-center justify-center h-64 text-slate-500 text-sm">← 选择左侧 Bug 查看详情</div>
          )}

          <div className="mt-4 bg-slate-900/40 border border-slate-800/50 rounded-xl p-4">
            <div className="flex items-center justify-between mb-2">
              <span className="text-sm text-slate-400 font-mono">提交日志</span>
              {log.length > 0 && <button onClick={() => setLog([])} className="text-sm text-slate-500 hover:text-slate-400">清空</button>}
            </div>
            <div className="max-h-48 overflow-y-auto custom-scrollbar space-y-1">
              {log.length === 0 ? (<div className="text-xs text-slate-500">暂无日志</div>)
                : log.map((l, i) => (<div key={i} className={`text-sm font-mono ${l.type === 'error' ? 'text-red-400' : l.type === 'exec' ? 'text-cyan-400' : 'text-slate-400'}`}>
                  <span className="text-slate-500 mr-2">{l.time}</span>{l.msg}
                </div>))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
