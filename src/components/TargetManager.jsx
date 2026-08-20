import React, { useState, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { Icon } from './Icons';

/**
 * 目标平台管理弹窗
 * Props:
 *   targets        — 当前平台列表
 *   activeId       — 当前激活的平台 ID
 *   onSetActive    — 切换激活平台 (id) => void
 *   onSaveTargets  — 保存完整列表 ([...]) => void
 *   onClose        — 关闭弹窗 () => void
 */
export const TargetManager = ({ targets, activeId, onSetActive, onSaveTargets, onClose }) => {
  const [editingId, setEditingId] = useState(null); // null | 'new' | id
  const [sourceBindings, setSourceBindings] = useState({});

  useEffect(() => {
    async function loadBindings() {
      const bindings = {};
      for (const t of targets) {
        try {
          const r = await fetch(`/api/source/status?targetId=${encodeURIComponent(t.id)}`);
          const data = await r.json();
          if (data.success && data.cloned && data.entry) {
            bindings[t.id] = data.entry;
          }
        } catch {}
      }
      setSourceBindings(bindings);
    }
    loadBindings();
  }, [targets]);

  // 正在编辑的表单数据
  const [form, setForm] = useState({ name: '', url: '', username: '', password: '' });

  const openNew = () => {
    setEditingId('new');
    setForm({ name: '', url: '', username: '', password: '' });
  };

  const openEdit = (t) => {
    setEditingId(t.id);
    setForm({ name: t.name, url: t.url, username: t.username, password: t.password || '' });
  };

  const cancelEdit = () => {
    setEditingId(null);
    setForm({ name: '', url: '', username: '', password: '' });
  };

  const saveEdit = () => {
    if (!form.name.trim() || !form.url.trim()) return;
    let updated;
    if (editingId === 'new') {
      const newTarget = {
        id: `target-${Date.now()}`,
        name: form.name.trim(),
        url: form.url.trim().replace(/\/+$/, ''),
        username: form.username.trim() || 'admin',
        password: form.password.trim() || ''
      };
      updated = [...targets, newTarget];
      // 如果是第一个平台，自动设为激活
      if (targets.length === 0) {
        onSetActive(newTarget.id);
      }
    } else {
      updated = targets.map((t) =>
        t.id === editingId
          ? { ...t, name: form.name.trim(), url: form.url.trim().replace(/\/+$/, ''), username: form.username.trim() || 'admin', password: form.password.trim() || '' }
          : t
      );
    }
    onSaveTargets(updated);
    cancelEdit();
  };

  const deleteTarget = (id) => {
    if (targets.length <= 1) return; // 保留至少一个
    const updated = targets.filter((t) => t.id !== id);
    onSaveTargets(updated);
    if (activeId === id) {
      // 激活第一个剩下的
      onSetActive(updated[0]?.id || null);
    }
  };

  const isEditing = editingId !== null;

  return createPortal(
    <div className="fixed inset-0 z-[99999] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 animate-fadeIn">
      <div className="glass-panel w-full max-w-2xl rounded-2xl border border-slate-600 bg-slate-950 p-6 space-y-4 shadow-[0_0_50px_rgba(0,0,0,0.8)] my-auto max-h-[92vh] overflow-y-auto custom-scrollbar">
        {/* Header */}
        <div className="flex items-center justify-between border-b border-slate-800 pb-3 sticky top-0 bg-slate-950/90 backdrop-blur-sm z-10 pt-1">
          <div className="flex items-center gap-2">
            <Icon name="network" size={18} className="text-indigo-400" />
            <h3 className="text-sm font-bold text-white">目标平台管理</h3>
            <span className="px-2.5 py-1 rounded-full bg-slate-800 text-slate-400 text-xs font-mono">{targets.length} 个平台</span>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800 transition">
            <Icon name="x" size={16} />
          </button>
        </div>

        {/* Sub-header info */}
        <p className="text-sm text-slate-400">
          管理您的自动化测试目标平台。每项配置包含：平台名称、访问 URL、登录凭据。切换平台后，所有测试用例将自动指向新平台。
        </p>

        {/* Target List */}
        <div className="space-y-2 max-h-[320px] overflow-y-auto custom-scrollbar pr-1">
          {targets.length === 0 && (
            <div className="text-center py-8 text-slate-400 text-xs">
              还没有添加任何目标平台，点击下方按钮添加
            </div>
          )}
          {targets.map((t) => {
            const isActive = t.id === activeId;
            const isCurEditing = editingId === t.id;

            if (isCurEditing) {
              // — 编辑模式 —
              return (
                <div key={t.id} className="p-4 rounded-xl bg-slate-900/80 border border-indigo-500/40 space-y-3">
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-sm text-slate-400 font-mono">平台名称</label>
                      <input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                        className="w-full bg-slate-950 px-3 py-2 rounded-lg border border-slate-600 text-slate-100 text-xs font-mono focus:outline-none focus:border-indigo-500" placeholder="例如: 生产环境" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-sm text-slate-400 font-mono">访问 URL</label>
                      <input type="text" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })}
                        className="w-full bg-slate-950 px-3 py-2 rounded-lg border border-slate-600 text-slate-100 text-xs font-mono focus:outline-none focus:border-indigo-500" placeholder="http://example.com/login" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-sm text-slate-400 font-mono">用户名</label>
                      <input type="text" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })}
                        className="w-full bg-slate-950 px-3 py-2 rounded-lg border border-slate-600 text-slate-100 text-xs font-mono focus:outline-none focus:border-indigo-500" placeholder="admin" />
                    </div>
                    <div className="space-y-1">
                      <label className="text-sm text-slate-400 font-mono">密码</label>
                      <input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
                        className="w-full bg-slate-950 px-3 py-2 rounded-lg border border-slate-600 text-slate-100 text-xs font-mono focus:outline-none focus:border-indigo-500" placeholder="password" />
                    </div>
                  </div>
                  <div className="flex items-center justify-end gap-2 pt-1">
                    <button onClick={cancelEdit} className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-600 text-sm">取消</button>
                    <button onClick={saveEdit} className="px-4 py-1.5 rounded-lg bg-gradient-to-r from-indigo-500 to-cyan-500 hover:from-indigo-400 hover:to-cyan-400 text-white font-bold text-sm shadow-lg">保存</button>
                  </div>
                </div>
              );
            }

            // — 查看模式 —
            return (
              <div
                key={t.id}
                className={`p-3.5 rounded-xl border transition cursor-pointer ${
                  isActive
                    ? 'bg-indigo-500/10 border-indigo-500/40'
                    : 'bg-slate-900/60 border-slate-800 hover:border-slate-600'
                }`}
                onClick={() => onSetActive(t.id)}
              >
                <div className="flex items-center justify-between">
                  <div className="flex items-center gap-3 min-w-0">
                    {isActive && (
                      <span className="w-2 h-2 rounded-full bg-emerald-400 shrink-0"></span>
                    )}
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-sm font-bold text-white truncate">{t.name}</span>
                        {isActive && (
                          <span className="px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-xs font-mono shrink-0">当前平台</span>
                        )}
                      </div>
                      <div className="text-sm text-slate-400 font-mono truncate mt-0.5">
                        {t.url}
                        <span className="mx-2 text-slate-500">|</span>
                        {t.username} / {t.password ? '••••••' : '(无密码)'}
                      </div>
                      {sourceBindings[t.id] && (
                        <div className="mt-1 flex items-center gap-1.5 text-xs text-emerald-400 font-mono">
                          <Icon name="gitBranch" size={12} className="text-emerald-400" />
                          <span className="truncate">{sourceBindings[t.id].gitUrl}</span>
                          <span className="text-slate-500">({sourceBindings[t.id].branch})</span>
                        </div>
                      )}
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0 ml-3">
                    <button
                      onClick={(e) => { e.stopPropagation(); openEdit(t); }}
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-400 hover:text-slate-200 border border-slate-600 transition"
                      title="编辑"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                        <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7" />
                        <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z" />
                      </svg>
                    </button>
                    {targets.length > 1 && (
                      <button
                        onClick={(e) => { e.stopPropagation(); deleteTarget(t.id); }}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 border border-slate-600 transition"
                        title="删除"
                      >
                        <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                          <polyline points="3 6 5 6 21 6" />
                          <path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" />
                        </svg>
                      </button>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {/* 新增表单（在列表末尾） */}
          {editingId === 'new' && (
            <div className="p-4 rounded-xl bg-slate-900/80 border border-emerald-500/40 space-y-3">
              <div className="flex items-center gap-2 text-emerald-400 text-xs font-bold mb-1">
                <Icon name="checkCircle" size={14} />
                新增目标平台
              </div>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-sm text-slate-400 font-mono">平台名称</label>
                  <input type="text" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })}
                    className="w-full bg-slate-950 px-3 py-2 rounded-lg border border-slate-600 text-slate-100 text-xs font-mono focus:outline-none focus:border-emerald-500" placeholder="例如: 预发布环境" />
                </div>
                <div className="space-y-1">
                  <label className="text-sm text-slate-400 font-mono">访问 URL</label>
                  <input type="text" value={form.url} onChange={(e) => setForm({ ...form, url: e.target.value })}
                    className="w-full bg-slate-950 px-3 py-2 rounded-lg border border-slate-600 text-slate-100 text-xs font-mono focus:outline-none focus:border-emerald-500" placeholder="http://example.com/login" />
                </div>
                <div className="space-y-1">
                  <label className="text-sm text-slate-400 font-mono">用户名</label>
                  <input type="text" value={form.username} onChange={(e) => setForm({ ...form, username: e.target.value })}
                    className="w-full bg-slate-950 px-3 py-2 rounded-lg border border-slate-600 text-slate-100 text-xs font-mono focus:outline-none focus:border-emerald-500" placeholder="admin" />
                </div>
                <div className="space-y-1">
                  <label className="text-sm text-slate-400 font-mono">密码</label>
                  <input type="password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })}
                    className="w-full bg-slate-950 px-3 py-2 rounded-lg border border-slate-600 text-slate-100 text-xs font-mono focus:outline-none focus:border-emerald-500" placeholder="password" />
                </div>
              </div>
              <div className="flex items-center justify-end gap-2 pt-1">
                <button onClick={cancelEdit} className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-600 text-sm">取消</button>
                <button onClick={saveEdit} className="px-4 py-1.5 rounded-lg bg-gradient-to-r from-emerald-500 to-cyan-500 hover:from-emerald-400 hover:to-cyan-400 text-white font-bold text-sm shadow-lg">添加平台</button>
              </div>
            </div>
          )}
        </div>

        {/* Footer Actions */}
        <div className="flex items-center justify-between pt-3 border-t border-slate-800 sticky bottom-0 bg-slate-950/90 backdrop-blur-sm z-10">
          {!isEditing && (
            <button onClick={openNew} className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-cyan-300 border border-slate-800 font-bold text-sm flex items-center gap-1.5 transition">
              <Icon name="checkCircle" size={14} />
              添加新平台
            </button>
          )}
          <div className="flex-1"></div>
          <button onClick={onClose} className="px-5 py-2 rounded-xl bg-gradient-to-r from-indigo-500 to-cyan-500 hover:from-indigo-400 hover:to-cyan-400 text-white font-bold text-sm shadow-lg transition active:scale-95">
            确认关闭
          </button>
        </div>
      </div>
    </div>,
    document.body
  );
};
