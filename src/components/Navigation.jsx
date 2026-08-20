import React from 'react';
import { Icon } from './Icons';

export const Navigation = ({ activeTab, setActiveTab, taskStats }) => {
  const tabs = [
    {
      id: 'dashboard',
      label: '全局测试概览',
      icon: 'activity',
      badge: '系统监控'
    },
    {
      id: 'inspector',
      label: '源码与 DOM 结构解析',
      icon: 'fileCode',
      badge: 'AST/Schema'
    },
    {
      id: 'planner',
      label: 'AI 用例规划中心',
      icon: 'sparkles',
      badge: 'NLP 用例合成'
    },
    {
      id: 'cases',
      label: '测试用例管理库',
      icon: 'layers',
      badge: '用例管理'
    },
    {
      id: 'runner',
      label: '测试套件实时执行',
      icon: 'play',
      badge: taskStats?.isRunning ? '执行中...' : 'Playwright/Pytest'
    },
    {
      id: 'report',
      label: '测试报告与根因诊断',
      icon: 'bug',
      badge: '智能归因'
    },
    {
      id: 'bugreport',
      label: 'Bug 提交中心',
      icon: 'bug',
      badge: 'GitLab Issue'
    }
  ];

  return (
    <div className="bg-slate-950/80 border-b border-slate-800/80 px-6 pt-2 flex items-center justify-center overflow-x-auto custom-scrollbar w-full">
      <div className="flex items-center gap-1 w-full max-w-screen-2xl">
        {tabs.map((tab) => {
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => setActiveTab(tab.id)}
              className={`px-4 py-3 rounded-t-xl text-xs font-bold transition flex items-center gap-2 border-t border-x border-b-0 relative ${
                isActive
                  ? 'bg-slate-900 text-cyan-400 border-slate-600 shadow-lg shadow-cyan-500/5 z-10'
                  : 'text-slate-400 hover:text-slate-200 border-transparent hover:bg-slate-900/50'
              }`}
            >
              <Icon name={tab.icon} size={15} className={isActive ? 'text-cyan-400' : 'text-slate-400'} />
              <span>{tab.label}</span>
              {tab.badge && (
                <span
                  className={`px-2.5 py-1 rounded-full text-xs font-mono ${
                    isActive
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/30'
                      : 'bg-slate-900 text-slate-400 border border-slate-800'
                  }`}
                >
                  {tab.badge}
                </span>
              )}
              {isActive && (
                <span className="absolute bottom-0 left-0 right-0 h-0.5 bg-gradient-to-r from-cyan-500 via-indigo-500 to-purple-500"></span>
              )}
            </button>
          );
        })}
      </div>
    </div>
  );
};
