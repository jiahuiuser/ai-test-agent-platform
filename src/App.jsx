import React, { useState, useEffect, Component } from 'react';
import { Header } from './components/Header';
import { Navigation } from './components/Navigation';
import { TargetManager } from './components/TargetManager';
import { DashboardView } from './views/DashboardView';
import { InspectorStudioView } from './views/InspectorStudioView';
import { AgentPlannerView } from './views/AgentPlannerView';
import { LiveRunnerView } from './views/LiveRunnerView';
import { ReportView } from './views/ReportView';
import { TestCaseManagerView } from './views/TestCaseManagerView';
import { BugReportView } from './views/BugReportView';
import ALL_TEST_CASES from './test_cases/all_test_cases.js';
import { Icon } from './components/Icons';

// ── localStorage 帮助函数 ──
function loadFromStorage(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch (e) {
    console.warn(`[Storage] 读取 ${key} 失败:`, e);
  }
  return fallback;
}

function saveToStorage(key, data) {
  try {
    localStorage.setItem(key, JSON.stringify(data));
  } catch (e) {
    console.warn(`[Storage] 写入 ${key} 失败:`, e);
  }
}

// ── 默认目标平台 ──
const DEFAULT_TARGETS = [
  { id: 'target-default', name: '主控系统', url: 'http://192.168.1.24/login', username: 'admin', password: 'aoni301189' }
];

const DEFAULT_TEST_CASES = ALL_TEST_CASES;

class ErrorBoundary extends Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, errorInfo) {
    console.error("ErrorBoundary caught an error:", error, errorInfo);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="p-8 text-center space-y-4 glass-panel rounded-2xl border border-rose-500/40 bg-rose-500/10 max-w-2xl mx-auto my-12 animate-fadeIn">
          <div className="p-3 bg-rose-500/20 rounded-full w-12 h-12 flex items-center justify-center mx-auto text-rose-400">
            <Icon name="alertTriangle" size={24} />
          </div>
          <h2 className="text-lg font-bold text-rose-300">界面组件防崩溃保护 (ErrorBoundary Enforced)</h2>
          <p className="text-xs text-slate-300 font-mono bg-slate-950 p-3 rounded-xl border border-slate-800 overflow-x-auto">
            {this.state.error ? this.state.error.toString() : 'An unexpected rendering error occurred.'}
          </p>
          <button
            onClick={() => {
              this.setState({ hasError: false, error: null });
              window.location.reload();
            }}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 to-indigo-600 hover:from-cyan-400 hover:to-indigo-500 text-white font-bold text-xs shadow-lg transition active:scale-95"
          >
            恢复并刷新控制台
          </button>
        </div>
      );
    }
    return this.props.children;
  }
}

export function App() {
  const [activeTab, setActiveTab] = useState('dashboard');

  // ── LLM 配置 ──
  const [llmConfig, setLlmConfig] = useState({
    baseUrl: localStorage.getItem('llm_base_url') || '',
    apiKey: localStorage.getItem('llm_api_key') || '',
    modelName: localStorage.getItem('llm_model_name') || ''
  });

  // ── 多目标平台管理 ──
  const [targets, setTargets] = useState(() => {
    const saved = loadFromStorage('test_targets', null);
    if (saved && saved.length > 0) return saved;
    return DEFAULT_TARGETS;
  });

  const [activeTargetId, setActiveTargetId] = useState(() => {
    return localStorage.getItem('active_target_id') || targets[0]?.id || 'target-default';
  });

  const [showTargetManager, setShowTargetManager] = useState(false);

  // 当前激活的平台对象
  const activeTarget = targets.find(t => t.id === activeTargetId) || targets[0] || DEFAULT_TARGETS[0];

  // 持久化 targets
  useEffect(() => { saveToStorage('test_targets', targets); }, [targets]);
  useEffect(() => {
    if (activeTargetId) localStorage.setItem('active_target_id', activeTargetId);
  }, [activeTargetId]);

  // 如果激活的平台被删除了，回退到第一个
  useEffect(() => {
    if (!targets.find(t => t.id === activeTargetId) && targets.length > 0) {
      setActiveTargetId(targets[0].id);
    }
  }, [targets, activeTargetId]);

  // ── 从 localStorage 恢复数据（合并最新默认用例 + 本地运行状态） ──
  const [testCases, setTestCases] = useState(() => {
    const base = DEFAULT_TEST_CASES.map(tc => ({ ...tc }));
    try {
      const raw = localStorage.getItem('test_cases');
      if (raw) {
        const stored = JSON.parse(raw);
        if (Array.isArray(stored)) {
          const defaultIds = new Set(base.map(tc => tc.id));
          for (const st of stored) {
            const match = base.find(tc => tc.id === st.id);
            if (match) {
              match.status = st.status || 'PENDING';
              match.lastRun = st.lastRun || '未运行';
            }
          }
          const userAdded = stored.filter(st => !defaultIds.has(st.id));
          return [...base, ...userAdded];
        }
      }
    } catch (e) {
      console.warn('[Storage] 读取失败:', e);
    }
    return base;
  });
  const [historicalTasks, setHistoricalTasks] = useState(() =>
    loadFromStorage('historical_tasks', [])
  );

  const [currentTest, setCurrentTest] = useState(null);
  const [lastTestResult, setLastTestResult] = useState(null);

  // ── 数据变更时自动持久化到 localStorage ──
  useEffect(() => { saveToStorage('test_cases', testCases); }, [testCases]);
  useEffect(() => { saveToStorage('historical_tasks', historicalTasks); }, [historicalTasks]);

  const handleRunGeneratedTest = (generatedCode, promptText) => {
    if (!generatedCode) return;
    const newTest = {
      id: `TC-${Date.now().toString().slice(-4)}`,
      name: `基于 AI 规划生成的 E2E/API 测试: ${promptText ? promptText.slice(0, 20) : '自定义场景'}`,
      target: activeTarget?.url || 'http://192.168.1.24/login',
      type: 'E2E & API',
      runMode: 'UI',
      framework: 'Playwright + Pytest',
      priority: 'P1',
      status: 'PENDING',
      lastRun: '未运行',
      healed: true,
      author: 'AI Planner',
      prompt: promptText,
      code: generatedCode,
      playwrightCode: generatedCode.playwrightCode,
      pytestCode: generatedCode.pytestCode,
      steps: generatedCode.steps || []
    };

    setTestCases((prev) => [newTest, ...prev]);
    setCurrentTest(newTest);
    setActiveTab('runner');
  };

  const handleRunTestCaseFromManager = (tc, mode) => {
    setCurrentTest({
      ...tc,
      runMode: mode || tc.type || 'UI',
      autoRun: true
    });
    setActiveTab('runner');
  };

  const handleTestFinished = (result) => {
    setLastTestResult(result);
    // 保留当前用例的代码与运行模式，使得"重放用例"能真正重新执行
    const replay = currentTest || {};
    setHistoricalTasks((prev) => [
      {
        id: `TASK-${Date.now().toString().slice(-4)}`,
        name: result.name || replay.name || '自动化测试集',
        time: new Date().toLocaleString(),
        duration: result.duration || '4.2s',
        status: result.status || 'PASSED',
        type: result.mode || 'Playwright GUI',
        runMode: replay.runMode || replay.type,
        playwrightCode: replay.playwrightCode,
        pytestCode: replay.pytestCode,
        code: replay.code
      },
      ...prev
    ]);
  };

  return (
    <div className="min-h-screen bg-slate-950 text-slate-100 flex flex-col font-sans selection:bg-cyan-500 selection:text-slate-950">
      {/* Global Header Bar */}
      <Header
        llmConfig={llmConfig}
        setLlmConfig={(cfg) => {
          setLlmConfig(cfg);
          localStorage.setItem('llm_base_url', cfg.baseUrl || '');
          localStorage.setItem('llm_api_key', cfg.apiKey || '');
          localStorage.setItem('llm_model_name', cfg.modelName || '');
        }}
        onQuickRun={() => setActiveTab('runner')}
        activeTarget={activeTarget}
        onOpenTargetManager={() => setShowTargetManager(true)}
      />

      {/* Global Navigation Bar */}
      <Navigation
        activeTab={activeTab}
        setActiveTab={setActiveTab}
        taskStats={{ isRunning: false, currentTaskName: currentTest?.name }}
      />

      {/* Main Content Router Viewport */}
      <main className="flex-1 p-6 max-w-7xl mx-auto w-full">
        <ErrorBoundary>
          {activeTab === 'dashboard' && (
            <DashboardView
              onNavigate={setActiveTab}
              onStartTest={(task) => {
                setCurrentTest({ ...task, autoRun: true });
                setActiveTab('runner');
              }}
              historicalTasks={historicalTasks}
            />
          )}

          {activeTab === 'inspector' && (
            <InspectorStudioView
              onSaveToKb={(data) => {
                console.log('Saved to KB:', data);
              }}
              onNavigateToPlanner={() => setActiveTab('planner')}
            />
          )}

          {activeTab === 'planner' && (
            <AgentPlannerView onRunGeneratedTest={handleRunGeneratedTest} activeTarget={activeTarget} />
          )}

          {activeTab === 'cases' && (
            <TestCaseManagerView
              testCases={testCases}
              onRunTestCase={handleRunTestCaseFromManager}
              onDeleteTestCase={(id) => setTestCases((prev) => prev.filter((c) => c.id !== id))}
            />
          )}

          {activeTab === 'runner' && (
            <LiveRunnerView
              currentTest={currentTest}
              onTestFinished={handleTestFinished}
              activeTarget={activeTarget}
            />
          )}

          {activeTab === 'report' && (
            <ReportView
              lastTestResult={lastTestResult}
              onReRun={() => setActiveTab('runner')}
            />
          )}

          {activeTab === 'bugreport' && <BugReportView />}
        </ErrorBoundary>
      </main>

      {/* 目标平台管理弹窗（渲染在 main 外面，使用 Portal） */}
      {showTargetManager && (
        <TargetManager
          targets={targets}
          activeId={activeTargetId}
          onSetActive={setActiveTargetId}
          onSaveTargets={setTargets}
          onClose={() => setShowTargetManager(false)}
        />
      )}

      {/* Footer */}
      <footer className="border-t border-slate-800/80 bg-slate-950/80 py-4 px-6 text-center text-xs text-slate-500 flex flex-col sm:flex-row items-center justify-between gap-2 w-full">
        <div>
          Antigravity Agent OS - 基于架构设计方案参考构建的前端全功能 AI 软件测试平台
        </div>
        <div className="flex items-center gap-4 font-mono text-[11px]">
          <span>LLM Protocol: OpenAI Compatible</span>
          <span>Worker: Playwright & Pytest</span>
          {activeTarget && (
            <span className="flex items-center gap-1">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
              Target: {activeTarget.name}
            </span>
          )}
        </div>
      </footer>
    </div>
  );
}
