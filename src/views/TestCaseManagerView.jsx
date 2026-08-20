import React, { useState } from 'react';
import { Icon } from '../components/Icons';

export const TestCaseManagerView = ({ testCases, onRunTestCase, onDeleteTestCase, onAddNewTestCase }) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState('ALL');
  const [selectedModule, setSelectedModule] = useState('ALL');
  const [selectedCaseForDetail, setSelectedCaseForDetail] = useState(null);
  const [activeCodeTab, setActiveCodeTab] = useState('playwright'); // 'playwright' | 'pytest'
  const [selectedCaseIds, setSelectedCaseIds] = useState([]);
  const [copySuccessToast, setCopySuccessToast] = useState(null);

  const initialDefaultCases = [
    {
      id: 'TC-1001',
      name: 'AI-Agent-OS admin 用户身份认证与 Token 提取测试',
      target: 'http://<TARGET_IP>/login',
      type: 'E2E',
      framework: 'Playwright + Pytest',
      priority: 'P0',
      status: 'PASSED',
      lastRun: '2026-07-31 14:40:22',
      healed: true,
      author: 'QA-Agent-Bot',
      playwrightCode: `import { test, expect } from '@playwright/test';

test('AI-Agent-OS admin 用户登录与 Token 存盘测试', async ({ page }) => {
  await page.goto('http://<TARGET_IP>/login');
  await page.locator('input[placeholder="用户名"]').fill('admin');
  await page.locator('input[placeholder="密码"]').fill('<TARGET_PASS>');
  
  const responsePromise = page.waitForResponse(r => r.url().includes('/api/auth/login'));
  await page.locator('button.login-btn').click();
  
  const res = await responsePromise;
  expect(res.status()).toBe(200);
  await expect(page).toHaveURL('http://<TARGET_IP>/dashboard');
});`,
      pytestCode: `import pytest
import requests

def test_api_auth_login():
    url = "http://<TARGET_IP>/api/auth/login"
    payload = { "username": "admin", "password": "<TARGET_PASS>" }
    res = requests.post(url, json=payload)
    assert res.status_code == 200
    assert "access_token" in res.json()`
    },
    {
      id: 'TC-1002',
      name: '硬件抽象层 GET /api/hardware/gpu 指标断言',
      target: 'http://<TARGET_IP>/api/hardware/gpu',
      type: 'API',
      framework: 'Pytest API',
      priority: 'P0',
      status: 'PASSED',
      lastRun: '2026-07-31 14:42:15',
      healed: false,
      author: 'System Agent',
      playwrightCode: `// API 专项无 UI 交互代码`,
      pytestCode: `import pytest
import requests

def test_hardware_gpu_status():
    url = "http://<TARGET_IP>/api/hardware/gpu"
    res = requests.get(url)
    assert res.status_code == 200
    data = res.json()
    assert isinstance(data, list)`
    },
    {
      id: 'TC-1003',
      name: '模型生命周期管理：GET /api/models/ 框架 Schema 校验',
      target: 'http://<TARGET_IP>/api/models/',
      type: 'API',
      framework: 'Pytest API',
      priority: 'P1',
      status: 'PASSED',
      lastRun: '2026-07-31 14:45:00',
      healed: false,
      author: 'Model-Agent',
      playwrightCode: `// API 专项无 UI 交互代码`,
      pytestCode: `import pytest
import requests

def test_models_list_schema():
    url = "http://<TARGET_IP>/api/models/"
    res = requests.get(url)
    assert res.status_code == 200
    assert isinstance(res.json(), list)`
    },
    {
      id: 'TC-1004',
      name: '异常边界校验：错误密码登录拦截与自愈机制测试',
      target: 'http://<TARGET_IP>/login',
      type: 'UI',
      framework: 'Playwright Web',
      priority: 'P1',
      status: 'PASSED',
      lastRun: '2026-07-31 14:48:30',
      healed: true,
      author: 'Self-Healing Engine',
      playwrightCode: `import { test, expect } from '@playwright/test';

test('异常登录边界与错误提示断言', async ({ page }) => {
  await page.goto('http://<TARGET_IP>/login');
  await page.locator('input[placeholder="用户名"]').fill('admin');
  await page.locator('input[placeholder="密码"]').fill('wrong_pass');
  await page.locator('button.login-btn').click();
  
  // 校验错误拦截提示
  await expect(page.locator('.el-message--error')).toBeVisible();
});`,
      pytestCode: `import pytest
import requests

def test_invalid_login():
    url = "http://<TARGET_IP>/api/auth/login"
    payload = { "username": "admin", "password": "wrong_pass" }
    res = requests.post(url, json=payload)
    assert res.status_code == 401`
    }
  ];

  const caseList = testCases && testCases.length > 0 ? testCases : initialDefaultCases;

  // 真实统计（由用例状态计算，避免硬编码假指标）
  const evaluated = caseList.filter((c) => /PASS|FAIL/.test(String(c.status).toUpperCase()));
  const passedEval = evaluated.filter((c) => String(c.status).toUpperCase().startsWith('PASS')).length;
  const passRate = evaluated.length > 0 ? Math.round((passedEval / evaluated.length) * 100) : 0;
  const healedCount = caseList.filter((c) => c.healed && /PASS|FAIL/.test(String(c.status).toUpperCase())).length;

  const moduleList = [
    { id: 'ALL', label: '全部模块' },
    { id: 'AUTH', label: '认证(AUTH)' },
    { id: 'HW', label: '硬件监控(HW)' },
    { id: 'MDL', label: '模型管理(MDL)' },
    { id: 'APP', label: '应用管理(APP)' },
    { id: 'AGI', label: 'Agent镜像(AGI)' },
    { id: 'RTE', label: '智能路由(RTE)' },
    { id: 'USR', label: '用户管理(USR)' },
    { id: 'AUD', label: '审计日志(AUD)' },
    { id: 'SET', label: '安全设置(SET)' },
    { id: 'BUG', label: '缺陷验证(BUG)' },
    { id: 'E2E', label: '端到端(E2E)' },
  ];

  const getModule = (id) => {
    const m = (id || '').match(/AUTH|HW|MDL|APP|AGI|RTE|USR|AUD|SET|BUG|E2E|POS|NEG|EQV|BND|SCN/);
    if (!m) return 'OTHER';
    if (['POS','NEG','EQV','BND','SCN'].includes(m[0])) {
      const sub = (id || '').match(/-(\w+)-/);
      return sub ? sub[1] : 'OTHER';
    }
    return m[0];
  };

  // Filter cases
  const filteredCases = caseList.filter((item) => {
    const matchesSearch =
      item.name.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.id.toLowerCase().includes(searchQuery.toLowerCase()) ||
      item.target.toLowerCase().includes(searchQuery.toLowerCase());

    const matchesCat = selectedCategory === 'ALL' || item.type === selectedCategory;
    const matchesMod = selectedModule === 'ALL' || getModule(item.id) === selectedModule;
    return matchesSearch && matchesCat && matchesMod;
  });

  const handleToggleSelectAll = (e) => {
    if (e.target.checked) {
      setSelectedCaseIds(filteredCases.map((c) => c.id));
    } else {
      setSelectedCaseIds([]);
    }
  };

  const handleToggleSelectCase = (id) => {
    if (selectedCaseIds.includes(id)) {
      setSelectedCaseIds(selectedCaseIds.filter((item) => item !== id));
    } else {
      setSelectedCaseIds([...selectedCaseIds, id]);
    }
  };

  const copyCodeToClipboard = (text) => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(text).catch(() => {});
      } else {
        const textarea = document.createElement('textarea');
        textarea.value = text;
        document.body.appendChild(textarea);
        textarea.select();
        document.execCommand('copy');
        document.body.removeChild(textarea);
      }
      setCopySuccessToast('已成功复制测试代码至剪贴板');
      setTimeout(() => setCopySuccessToast(null), 2000);
    } catch (e) {
      console.warn(e);
    }
  };

  return (
    <div className="space-y-6 animate-fadeIn">
      {/* Banner & Action Bar */}
      <div className="glass-panel p-4 rounded-xl border border-slate-800/80 flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-gradient-to-tr from-cyan-500 to-indigo-600 text-white shadow-md shadow-cyan-500/20 shrink-0">
            <Icon name="fileCode" size={18} />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white flex items-center gap-2">
              自动化测试用例管理中心
              <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/10 text-cyan-300 border border-cyan-500/30 text-[11px] font-mono">
                Total: {caseList.length} Cases
              </span>
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              支持按 UI 自动化 (Playwright) 或 接口自动化 (Pytest) 分流独立执行
            </p>
          </div>
        </div>

        {/* Filter Controls */}
        <div className="flex items-center gap-3 flex-wrap">
          <div className="flex items-center gap-2 bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800 text-xs">
            <Icon name="search" size={14} className="text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="搜索用例名称 / 编号 / 目标接口..."
              className="bg-transparent text-slate-100 focus:outline-none w-56 font-mono text-xs"
            />
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => {
                const targetCase = caseList.find((c) => selectedCaseIds.includes(c.id)) || caseList[0];
                onRunTestCase(targetCase, 'ui');
              }}
              className="px-3.5 py-1.5 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 text-xs font-semibold transition flex items-center gap-1.5"
            >
              <Icon name="play" size={13} />
              <span>执行 UI (Playwright)</span>
            </button>

            <button
              onClick={() => {
                const targetCase = caseList.find((c) => selectedCaseIds.includes(c.id)) || caseList[0];
                onRunTestCase(targetCase, 'api');
              }}
              className="px-3.5 py-1.5 rounded-lg bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 border border-purple-500/40 text-xs font-semibold transition flex items-center gap-1.5"
            >
              <Icon name="zap" size={13} />
              <span>执行 接口 (Pytest)</span>
            </button>
          </div>
        </div>
      </div>

      {/* Category Tabs & Stats Summary */}
      <div className="flex items-center justify-between flex-wrap gap-4 border-b border-slate-800/80 pb-3">
        <div className="flex items-center gap-2">
          {[
            { id: 'ALL', label: '全部用例' },
            { id: 'UI', label: 'Web UI 用例' },
            { id: 'API', label: 'REST API 用例' },
            { id: 'E2E', label: 'E2E 全链路用例' }
          ].map((cat) => (
            <button
              key={cat.id}
              onClick={() => setSelectedCategory(cat.id)}
              className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                selectedCategory === cat.id
                  ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                  : 'text-slate-400 hover:text-slate-200 bg-slate-900/60 border border-slate-800'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        <div className="text-sm text-slate-400 flex items-center gap-4 font-mono">
          <span>通过率: <strong className="text-emerald-400">{passRate}%</strong></span>
          <span>选择器自愈: <strong className="text-indigo-400">{healedCount} Cases</strong></span>
        </div>
      </div>

      {/* Module Filter */}
      <div className="flex items-center gap-1.5 py-3 flex-wrap">
        <span className="text-sm text-slate-400 mr-1">模块:</span>
        {moduleList.map((mod) => (
          <button
            key={mod.id}
            onClick={() => setSelectedModule(mod.id)}
            className={`px-2 py-1 rounded text-sm font-medium transition ${
              selectedModule === mod.id
                ? 'bg-indigo-500/20 text-indigo-300 border border-indigo-500/40'
                : 'text-slate-400 hover:text-slate-300 bg-slate-900/40 border border-transparent'
            }`}
          >
            {mod.label}
          </button>
        ))}
      </div>

      {/* Toast Notification */}
      {copySuccessToast && (
        <div className="p-3 rounded-xl bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 text-xs font-semibold flex items-center gap-2 animate-bounce">
          <Icon name="checkCircle" size={16} />
          <span>{copySuccessToast}</span>
        </div>
      )}

      {/* Test Case Table */}
      <div className="glass-panel rounded-2xl border border-slate-800 overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="bg-slate-950 border-b border-slate-800 text-sm text-slate-400 font-mono">
                <th className="p-3.5 w-10">
                  <input
                    type="checkbox"
                    onChange={handleToggleSelectAll}
                    checked={selectedCaseIds.length === filteredCases.length && filteredCases.length > 0}
                    className="rounded bg-slate-900 border-slate-600 text-cyan-500 focus:ring-0 cursor-pointer"
                  />
                </th>
                <th className="p-3.5 w-24">用例编号</th>
                <th className="p-3.5">用例名称</th>
                <th className="p-3.5">目标 URL / Endpoint</th>
                <th className="p-3.5 w-24">用例类型</th>
                <th className="p-3.5 w-20">优先级</th>
                <th className="p-3.5 w-28">执行状态</th>
                <th className="p-3.5 w-24">AI 自愈</th>
                <th className="p-3.5 w-64 text-right">用例执行模式选择</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-800/60 text-xs font-mono">
              {filteredCases.length === 0 ? (
                <tr>
                  <td colSpan={9} className="p-12 text-center text-slate-400 font-sans">
                    未检索到符合条件的测试用例
                  </td>
                </tr>
              ) : (
                filteredCases.map((item) => (
                  <tr key={item.id} className="hover:bg-slate-900/60 transition">
                    <td className="p-3.5">
                      <input
                        type="checkbox"
                        checked={selectedCaseIds.includes(item.id)}
                        onChange={() => handleToggleSelectCase(item.id)}
                        className="rounded bg-slate-900 border-slate-600 text-cyan-500 focus:ring-0 cursor-pointer"
                      />
                    </td>
                    <td className="p-3.5 font-bold text-cyan-400">{item.id}</td>
                    <td className="p-3.5 font-sans font-semibold text-slate-200">{item.name}</td>
                    <td className="p-3.5 text-slate-400 truncate max-w-[200px]">{item.target}</td>
                    <td className="p-3.5">
                      <span className="px-2.5 py-1 rounded bg-slate-900 border border-slate-800 text-slate-300 text-sm">
                        {item.type}
                      </span>
                      <span className="ml-1 px-2 py-1 rounded bg-indigo-900/40 text-indigo-300 text-xs">
                        {getModule(item.id)}
                      </span>
                    </td>
                    <td className="p-3.5">
                      <span
                        className={`px-2.5 py-1 rounded text-xs font-bold ${
                          item.priority === 'P0'
                            ? 'bg-rose-500/20 text-rose-300 border border-rose-500/40'
                            : 'bg-amber-500/20 text-amber-300 border border-amber-500/40'
                        }`}
                      >
                        {item.priority}
                      </span>
                    </td>
                    <td className="p-3.5">
                      <span className="px-2.5 py-0.5 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-xs font-semibold flex items-center gap-1 w-fit">
                        <span className="w-1.5 h-1.5 rounded-full bg-emerald-400"></span>
                        {item.status}
                      </span>
                    </td>
                    <td className="p-3.5">
                      {item.healed ? (
                        <span className="text-indigo-400 flex items-center gap-1 text-sm font-sans">
                          <Icon name="shieldCheck" size={13} /> 开启
                        </span>
                      ) : (
                        <span className="text-slate-400 text-sm font-sans">未触发</span>
                      )}
                    </td>
                    <td className="p-3.5 text-right font-sans">
                      <div className="flex items-center justify-end gap-1.5">
                        <button
                          onClick={() => {
                            // 自动选择非空的代码标签页：E2E→Playwright，API→Pytest
                            const hasPW = (item?.playwrightCode || '').trim().length > 0;
                            const hasPy = (item?.pytestCode || '').trim().length > 0;
                            const isUi = (item?.type || '').toUpperCase() === 'E2E';
                            setActiveCodeTab(hasPW && (isUi || !hasPy) ? 'playwright' : 'pytest');
                            setSelectedCaseForDetail(item);
                          }}
                          className="px-2 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 text-sm transition"
                        >
                          代码
                        </button>
                        <button
                          onClick={() => onRunTestCase(item, 'ui')}
                          className="px-2.5 py-1 rounded-lg bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 text-sm font-semibold transition"
                          title="运行 Playwright Web UI 自动化"
                        >
                          ▶ UI 执行
                        </button>
                        <button
                          onClick={() => onRunTestCase(item, 'api')}
                          className="px-2.5 py-1 rounded-lg bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 border border-purple-500/40 text-sm font-semibold transition"
                          title="运行 Pytest REST API 自动化"
                        >
                          ⚡ 接口执行
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Code Inspection & Edit Modal / Drawer */}
      {selectedCaseForDetail && (
        <div className="fixed inset-0 z-50 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center p-4 animate-fadeIn">
          <div className="glass-panel w-full max-w-4xl rounded-2xl border border-slate-800 p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <span className="text-xs font-mono text-cyan-400 font-bold">{selectedCaseForDetail.id}</span>
                <h3 className="text-base font-bold text-white">{selectedCaseForDetail.name}</h3>
              </div>
              <button
                onClick={() => setSelectedCaseForDetail(null)}
                className="p-1 rounded-lg bg-slate-900 text-slate-400 hover:text-slate-200 border border-slate-800"
              >
                <Icon name="x" size={16} />
              </button>
            </div>

            {/* Code Tabs */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setActiveCodeTab('playwright')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    activeCodeTab === 'playwright'
                      ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40'
                      : 'bg-slate-900 text-slate-400 border border-slate-800'
                  }`}
                >
                  Playwright TypeScript
                </button>
                <button
                  onClick={() => setActiveCodeTab('pytest')}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition ${
                    activeCodeTab === 'pytest'
                      ? 'bg-purple-500/20 text-purple-300 border border-purple-500/40'
                      : 'bg-slate-900 text-slate-400 border border-slate-800'
                  }`}
                >
                  Pytest Python
                </button>
              </div>

              <button
                onClick={() =>
                  copyCodeToClipboard(
                    activeCodeTab === 'playwright'
                      ? selectedCaseForDetail.playwrightCode
                      : selectedCaseForDetail.pytestCode
                  )
                }
                className="px-3 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800 text-xs"
              >
                复制代码
              </button>
            </div>

            {/* Code Viewport */}
            <pre className="p-4 bg-slate-950 rounded-xl font-mono text-sm text-cyan-300 border border-slate-800 h-80 overflow-y-auto custom-scrollbar leading-relaxed">
              {(activeCodeTab === 'playwright'
                ? selectedCaseForDetail.playwrightCode
                : selectedCaseForDetail.pytestCode) || (
                <span className="text-slate-500">
                  {activeCodeTab === 'playwright'
                    ? '// 该用例为 API 专项，无 UI(Playwright) 代码，请切换到 Pytest Python 标签查看接口断言。'
                    : '# 该用例为 UI(E2E) 专项，无 Pytest 代码，请切换到 Playwright TypeScript 标签查看。'}
                </span>
              )}
            </pre>

            <div className="flex items-center justify-between pt-2 border-t border-slate-800 text-xs">
              <span className="text-slate-400 font-mono">目标 URL: {selectedCaseForDetail.target}</span>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setSelectedCaseForDetail(null)}
                  className="px-4 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-300 border border-slate-800"
                >
                  关闭
                </button>
                <button
                  onClick={() => {
                    const c = selectedCaseForDetail;
                    setSelectedCaseForDetail(null);
                    onRunTestCase(c, 'ui');
                  }}
                  className="px-4 py-2 rounded-xl bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 font-bold"
                >
                  ▶ 运行 UI 执行 (Playwright)
                </button>
                <button
                  onClick={() => {
                    const c = selectedCaseForDetail;
                    setSelectedCaseForDetail(null);
                    onRunTestCase(c, 'api');
                  }}
                  className="px-4 py-2 rounded-xl bg-purple-500/20 hover:bg-purple-500/30 text-purple-300 border border-purple-500/40 font-bold"
                >
                  ⚡ 运行 接口执行 (Pytest)
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
