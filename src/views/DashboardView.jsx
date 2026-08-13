import React from 'react';
import { Icon } from '../components/Icons';

export const DashboardView = ({ onNavigate, onStartTest, historicalTasks }) => {
  const metrics = [
    {
      title: '自动化测试用例总数',
      value: '248',
      change: '+18 今日生成',
      icon: 'fileCode',
      color: 'text-cyan-400',
      bgColor: 'bg-cyan-500/10 border-cyan-500/20'
    },
    {
      title: '用例平均通过率',
      value: '98.4%',
      change: '比昨日 +1.2%',
      icon: 'checkCircle',
      color: 'text-emerald-400',
      bgColor: 'bg-emerald-500/10 border-emerald-500/20'
    },
    {
      title: 'Agent 元素自愈 (Healing)',
      value: '14 次',
      change: '节省手动修改选择器 3.5h',
      icon: 'shieldCheck',
      color: 'text-indigo-400',
      bgColor: 'bg-indigo-500/10 border-indigo-500/20'
    },
    {
      title: '平均 UI/API 执行时延',
      value: '3.8 秒',
      change: 'Playwright 并发加速 x4',
      icon: 'zap',
      color: 'text-purple-400',
      bgColor: 'bg-purple-500/10 border-purple-500/20'
    }
  ];

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Top Banner / Hero */}
      <div className="glass-panel rounded-2xl p-6 relative overflow-hidden border border-slate-800">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 bg-gradient-to-l from-indigo-600/10 via-cyan-500/5 to-transparent pointer-events-none" />
        <div className="relative z-10 flex flex-col md:flex-row items-start md:items-center justify-between gap-6">
          <div className="space-y-2 max-w-2xl">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/30 text-indigo-300 text-xs font-semibold">
              <Icon name="sparkles" size={14} className="text-indigo-400" />
              <span>AI 软件测试 Agent 平台 v2.5 已准备就绪</span>
            </div>
            <h2 className="text-2xl font-bold text-white tracking-tight">
              自然语言驱动 Web UI 与 Restful API 全自动化测试
            </h2>
            <p className="text-slate-400 text-xs leading-relaxed">
              支持上传源码 AST 扫描、包含 Swagger 接口分析与 DOM 可视化提取。仅需输入一句话需求，即刻完成 Agent 用例规划、Playwright 自动化代码生成、端到端实时执行与 AI 根因诊断报告。
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <button
              onClick={() => onNavigate('inspector')}
              className="px-4 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-slate-200 text-xs font-semibold transition flex items-center gap-2"
            >
              <Icon name="search" size={15} className="text-cyan-400" />
              扫描 DOM / 源码
            </button>
            <button
              onClick={() => onNavigate('planner')}
              className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 via-indigo-600 to-purple-600 hover:from-cyan-400 hover:to-purple-500 text-white text-xs font-bold shadow-lg shadow-indigo-500/25 transition flex items-center gap-2"
            >
              <Icon name="bot" size={16} />
              自然语言创建测试
            </button>
          </div>
        </div>
      </div>

      {/* Metrics Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        {metrics.map((m, idx) => (
          <div
            key={idx}
            className="glass-panel p-5 rounded-xl border border-slate-800/80 hover:border-slate-700 transition"
          >
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400 font-medium">{m.title}</span>
              <div className={`p-2 rounded-lg border ${m.bgColor}`}>
                <Icon name={m.icon} size={18} className={m.color} />
              </div>
            </div>
            <div className="mt-3 flex items-baseline justify-between">
              <span className="text-2xl font-extrabold text-white tracking-tight">{m.value}</span>
              <span className="text-[11px] text-slate-400">{m.change}</span>
            </div>
          </div>
        ))}
      </div>

      {/* Architecture & Recent Runs Grid */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {/* Left 2 Cols: Recent Agent Test Runs */}
        <div className="lg:col-span-2 glass-panel p-5 rounded-2xl border border-slate-800 space-y-4">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <Icon name="activity" size={18} className="text-cyan-400" />
              <h3 className="font-bold text-sm text-slate-100">近期 Agent 测试执行记录</h3>
            </div>
            <button
              onClick={() => onNavigate('runner')}
              className="text-xs text-cyan-400 hover:underline flex items-center gap-1"
            >
              进入实时执行看板 <Icon name="arrowRight" size={12} />
            </button>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead>
                <tr className="text-slate-400 border-b border-slate-800/60 font-semibold">
                  <th className="pb-3">测试用例/目标需求</th>
                  <th className="pb-3">测试模式</th>
                  <th className="pb-3">元素选择器修复</th>
                  <th className="pb-3">耗时</th>
                  <th className="pb-3">状态</th>
                  <th className="pb-3 text-right">操作</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/40">
                {historicalTasks.map((t) => (
                  <tr key={t.id} className="hover:bg-slate-900/40 transition">
                    <td className="py-3 font-medium text-slate-200">
                      <div className="flex items-center gap-2">
                        <span className="w-2 h-2 rounded-full bg-cyan-400"></span>
                        <span>{t.name}</span>
                      </div>
                    </td>
                    <td className="py-3 text-slate-400">
                      <span className="px-2 py-0.5 rounded bg-slate-800 text-slate-300 font-mono text-[10px]">
                        {t.mode}
                      </span>
                    </td>
                    <td className="py-3">
                      {t.healed ? (
                        <span className="px-2 py-0.5 rounded bg-indigo-500/10 text-indigo-300 border border-indigo-500/30 text-[10px] flex items-center gap-1 w-max">
                          <Icon name="shieldCheck" size={12} className="text-indigo-400" />
                          已自动自愈 ({t.healedCount})
                        </span>
                      ) : (
                        <span className="text-slate-500 text-[11px]">保持原貌</span>
                      )}
                    </td>
                    <td className="py-3 font-mono text-slate-300">{t.duration}</td>
                    <td className="py-3">
                      <span
                        className={`px-2 py-0.5 rounded-full text-[10px] font-semibold ${
                          t.status === 'PASSED'
                            ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                            : 'bg-rose-500/10 text-rose-400 border border-rose-500/30'
                        }`}
                      >
                        {t.status}
                      </span>
                    </td>
                    <td className="py-3 text-right">
                      <button
                        onClick={() => onStartTest(t)}
                        className="px-2.5 py-1 rounded bg-slate-800 hover:bg-slate-700 text-cyan-300 font-medium transition text-[11px]"
                      >
                        重放用例
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>

        {/* Right 1 Col: Platform Knowledge & Engine Status */}
        <div className="glass-panel p-5 rounded-2xl border border-slate-800 space-y-4">
          <div className="flex items-center gap-2 border-b border-slate-800 pb-3">
            <Icon name="network" size={18} className="text-indigo-400" />
            <h3 className="font-bold text-sm text-slate-100">知识库与链路健康度</h3>
          </div>

          <div className="space-y-3">
            <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800/80 space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-slate-300 font-medium">DOM 语义节点索引 (Milvus Vector)</span>
                <span className="text-cyan-400 font-mono">1,420 / 1,500</span>
              </div>
              <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                <div className="bg-gradient-to-r from-cyan-500 to-indigo-500 h-full w-[94.6%]"></div>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800/80 space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-slate-300 font-medium">Swagger OpenAPI 接口匹配率</span>
                <span className="text-emerald-400 font-mono">100%</span>
              </div>
              <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                <div className="bg-emerald-500 h-full w-full"></div>
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800/80 space-y-1.5">
              <div className="flex justify-between text-xs">
                <span className="text-slate-300 font-medium">Playwright Browser Sandbox 线程</span>
                <span className="text-purple-400 font-mono">Active (4 Idle)</span>
              </div>
              <div className="w-full bg-slate-800 h-1.5 rounded-full overflow-hidden">
                <div className="bg-purple-500 h-full w-[70%]"></div>
              </div>
            </div>
          </div>

          {/* Preset Capabilities List */}
          <div className="pt-2">
            <h4 className="text-xs font-semibold text-slate-400 mb-2">已支持能力与调度层:</h4>
            <div className="grid grid-cols-2 gap-2 text-[11px]">
              <div className="p-2 rounded bg-slate-900 border border-slate-800 text-slate-300 flex items-center gap-1.5">
                <Icon name="check" size={13} className="text-emerald-400" />
                <span>Web DOM 选择器提取</span>
              </div>
              <div className="p-2 rounded bg-slate-900 border border-slate-800 text-slate-300 flex items-center gap-1.5">
                <Icon name="check" size={13} className="text-emerald-400" />
                <span>React/Vue 源码 AST 扫描</span>
              </div>
              <div className="p-2 rounded bg-slate-900 border border-slate-800 text-slate-300 flex items-center gap-1.5">
                <Icon name="check" size={13} className="text-emerald-400" />
                <span>Playwright 代码生成</span>
              </div>
              <div className="p-2 rounded bg-slate-900 border border-slate-800 text-slate-300 flex items-center gap-1.5">
                <Icon name="check" size={13} className="text-emerald-400" />
                <span>Pytest API 自动化</span>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
