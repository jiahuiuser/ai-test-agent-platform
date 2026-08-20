import React from 'react';
import { Icon } from './Icons';

export const Sidebar = ({
  activeTab,
  setActiveTab,
  isCollapsed,
  setIsCollapsed,
  activeTarget,
  onOpenTargetManager,
  llmConfig,
  onOpenLlmConfig
}) => {
  const menuGroups = [
    {
      title: '概览与监控',
      items: [
        { id: 'dashboard', label: '全局测试概览', icon: 'activity', badge: '系统' }
      ]
    },
    {
      title: '智能 Agent 引擎',
      items: [
        { id: 'inspector', label: '源码/DOM 拆解', icon: 'fileCode', badge: 'AST' },
        { id: 'planner', label: 'AI 用例规划中心', icon: 'sparkles', badge: 'NLP' }
      ]
    },
    {
      title: '测试套件与套件管理',
      items: [
        { id: 'cases', label: '测试用例管理库', icon: 'layers' },
        { id: 'runner', label: '实时跑测与自愈', icon: 'play', badge: 'E2E' },
        { id: 'report', label: '测试报告与归因', icon: 'bug' }
      ]
    },
    {
      title: '问题与工单追踪',
      items: [
        { id: 'bugreport', label: 'Bug 提交中心', icon: 'shieldCheck' }
      ]
    }
  ];

  const isLlmConfigured = Boolean(llmConfig?.baseUrl && llmConfig?.apiKey && llmConfig?.modelName);

  return (
    <aside
      className={`h-screen bg-[#070a12] border-r border-slate-800/80 flex flex-col justify-between select-none z-30 transition-all duration-300 shrink-0 relative ${
        isCollapsed ? 'w-16' : 'w-64'
      }`}
    >
      {/* Top Section: Brand Logo */}
      <div className="flex items-center justify-between px-3.5 py-3.5 border-b border-slate-800/80 h-14 shrink-0">
        <div className="flex items-center gap-3 overflow-hidden">
          <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-cyan-500 via-indigo-500 to-purple-600 p-[1px] shrink-0 shadow-lg shadow-indigo-500/20">
            <div className="w-full h-full bg-slate-950 rounded-[11px] flex items-center justify-center">
              <Icon name="bot" size={18} className="text-cyan-400 animate-pulse" />
            </div>
          </div>
          {!isCollapsed && (
            <div className="flex flex-col truncate">
              <span className="font-bold text-sm text-slate-100 tracking-tight leading-tight truncate">
                AI-Agent-OS
              </span>
              <span className="text-[10px] text-slate-400 font-mono flex items-center gap-1.5">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-ping"></span>
                <span>v2.5 Platform</span>
              </span>
            </div>
          )}
        </div>

        {/* Toggle Collapse Button */}
        <button
          onClick={() => setIsCollapsed(!isCollapsed)}
          className="p-1 rounded-lg text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 transition shrink-0"
          title={isCollapsed ? '展开侧边栏' : '折叠侧边栏'}
        >
          <Icon name={isCollapsed ? 'chevronRight' : 'chevronLeft'} size={16} />
        </button>
      </div>

      {/* Middle Section: Navigation Menu */}
      <div className="flex-1 overflow-y-auto py-3 px-2 space-y-5 custom-scrollbar">
        {menuGroups.map((group, idx) => (
          <div key={idx} className="space-y-1">
            {!isCollapsed && (
              <div className="px-2.5 text-[10px] font-mono font-bold tracking-wider text-slate-400 uppercase">
                {group.title}
              </div>
            )}
            <div className="space-y-0.5">
              {group.items.map((item) => {
                const isActive = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    onClick={() => setActiveTab(item.id)}
                    title={isCollapsed ? item.label : undefined}
                    className={`w-full flex items-center gap-2.5 px-3 py-2.5 rounded-xl text-xs font-semibold transition relative group ${
                      isActive
                        ? 'bg-gradient-to-r from-indigo-600/20 via-cyan-500/10 to-transparent text-cyan-300 border border-indigo-500/30 shadow-md shadow-indigo-500/5'
                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900/60 border border-transparent'
                    }`}
                  >
                    {/* Active Left Indicator Pill */}
                    {isActive && (
                      <span className="absolute left-0 top-2 bottom-2 w-1 rounded-r-full bg-cyan-400 shadow-[0_0_8px_#06b6d4]"></span>
                    )}

                    <Icon
                      name={item.icon}
                      size={17}
                      className={`shrink-0 transition ${
                        isActive ? 'text-cyan-400 scale-110' : 'text-slate-400 group-hover:text-slate-300'
                      }`}
                    />

                    {!isCollapsed && (
                      <span className="truncate flex-1 text-left">{item.label}</span>
                    )}

                    {!isCollapsed && item.badge && (
                      <span
                        className={`px-1.5 py-0.5 rounded text-[10px] font-mono font-medium shrink-0 ${
                          isActive
                            ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                            : 'bg-slate-900 text-slate-400 border border-slate-800/80'
                        }`}
                      >
                        {item.badge}
                      </span>
                    )}
                  </button>
                );
              })}
            </div>
          </div>
        ))}
      </div>

      {/* Bottom Section: Target & Status Widgets */}
      <div className="p-2 border-t border-slate-800/80 space-y-1.5 shrink-0 bg-slate-950/60">
        {/* Target Platform Pill */}
        <button
          onClick={onOpenTargetManager}
          title={isCollapsed ? `目标: ${activeTarget?.name || '未选择'}` : undefined}
          className={`w-full p-2 rounded-xl bg-slate-900/80 hover:bg-slate-800/80 border border-slate-800 flex items-center gap-2 text-xs transition text-left ${
            isCollapsed ? 'justify-center' : ''
          }`}
        >
          <span className={`w-2 h-2 rounded-full shrink-0 ${activeTarget ? 'bg-emerald-400' : 'bg-amber-400'} animate-pulse`}></span>
          {!isCollapsed && (
            <div className="flex-1 min-w-0">
              <div className="text-[10px] text-slate-400 font-mono">目标平台</div>
              <div className="text-xs font-bold text-slate-200 truncate">{activeTarget?.name || '未选择'}</div>
            </div>
          )}
          {!isCollapsed && <Icon name="chevronRight" size={14} className="text-slate-400 shrink-0" />}
        </button>

        {/* LLM Status Pill */}
        <button
          onClick={onOpenLlmConfig}
          title={isCollapsed ? `LLM: ${isLlmConfigured ? '已配置' : '未配置'}` : undefined}
          className={`w-full p-2 rounded-xl bg-slate-900/80 hover:bg-slate-800/80 border border-slate-800 flex items-center gap-2 text-xs transition text-left ${
            isCollapsed ? 'justify-center' : ''
          }`}
        >
          <Icon name="cpu" size={14} className={isLlmConfigured ? 'text-indigo-400' : 'text-amber-400'} />
          {!isCollapsed && (
            <div className="flex-1 min-w-0">
              <div className="text-[10px] text-slate-400 font-mono">LLM 模型</div>
              <div className="text-xs font-bold text-slate-200 truncate">
                {llmConfig?.modelName || '未配置 Model'}
              </div>
            </div>
          )}
          {!isCollapsed && (
            <span className={`px-1.5 py-0.5 rounded text-[9px] font-mono ${
              isLlmConfigured ? 'bg-emerald-500/20 text-emerald-300' : 'bg-amber-500/20 text-amber-300'
            }`}>
              {isLlmConfigured ? 'Ready' : 'Setup'}
            </span>
          )}
        </button>
      </div>
    </aside>
  );
};
