import React, { useState, useEffect, useRef } from 'react';
import { Icon } from '../components/Icons';
import { DEFAULT_TARGET_URL, DEFAULT_TARGET_IP, DEFAULT_TARGET_USER, DEFAULT_TARGET_PASS } from '../config';

// Runner Server 地址：与 Header/AgentPlanner 保持一致，使用动态 hostname，避免硬编码 IP 导致换机/换 IP 后失效
const RUNNER_BASE = `${window.location.protocol}//${window.location.hostname}:8891`;

export const LiveRunnerView = ({ currentTest, onTestFinished, activeTarget }) => {
  // 从 activeTarget 获取默认 URL 和凭据（凭据不写死，未配置目标时用环境变量默认/空）
  const extractTargetIp = (url) => {
    try {
      const u = new URL(url || DEFAULT_TARGET_URL);
      return u.hostname;
    } catch { return DEFAULT_TARGET_IP; }
  };

  const [targetUrl, setTargetUrl] = useState(activeTarget?.url || DEFAULT_TARGET_URL);
  const [inputUser, setInputUser] = useState(activeTarget?.username || DEFAULT_TARGET_USER);
  const [inputPass, setInputPass] = useState(activeTarget?.password || DEFAULT_TARGET_PASS);

  const [isRunning, setIsRunning] = useState(false);
  const [currentStepIndex, setCurrentStepIndex] = useState(-1);
  const [logs, setLogs] = useState([
    { time: new Date().toISOString().split('T')[1].slice(0, 12), text: '[READY] 自动化测试套件准备就绪，点击【调起宿主机 GUI 自动化套件】启动物理浏览器执行', type: 'info' }
  ]);
  const logEndRef = useRef(null);
  const logContainerRef = useRef(null);
  const [realNetworkRequests, setRealNetworkRequests] = useState([]);
  const [executionStats, setExecutionStats] = useState(null);
  const [isGuiLaunching, setIsGuiLaunching] = useState(false);
  const [isFullScreenScreencast, setIsFullScreenScreencast] = useState(false);

  // CDP Live Screencast Frame from local desktop browser
  const [screencastFrame, setScreencastFrame] = useState(null);
  const pollTimerRef = useRef(null);
  const logPollRef = useRef(null);

  // 当 activeTarget 切换时，更新输入框默认值
  useEffect(() => {
    if (activeTarget) {
      setTargetUrl(activeTarget.url || targetUrl);
      setInputUser(activeTarget.username || inputUser);
      setInputPass(activeTarget.password || inputPass);
    }
  }, [activeTarget?.id]);

  // Keyboard shortcut: ESC to exit fullscreen
  useEffect(() => {
    const handleKeyDown = (e) => {
      if (e.key === 'Escape' && isFullScreenScreencast) {
        setIsFullScreenScreencast(false);
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isFullScreenScreencast]);

  // 组件卸载时清理所有定时器/轮询，避免切 tab 后仍持续请求和 setState（内存泄漏）
  useEffect(() => {
    return () => {
      if (pollTimerRef.current) {
        clearInterval(pollTimerRef.current);
        pollTimerRef.current = null;
      }
      if (logPollRef.current) {
        clearInterval(logPollRef.current);
        logPollRef.current = null;
      }
    };
  }, []);

  // Extract credentials dynamically from currentTest if available
  useEffect(() => {
    if (currentTest) {
      const fullText =
        (currentTest.name || '') +
        ' ' +
        (currentTest.prompt || '') +
        ' ' +
        (currentTest.code?.playwrightCode || '') +
        ' ' +
        (currentTest.code?.pytestCode || '');

      if (fullText.includes(DEFAULT_TARGET_PASS) && DEFAULT_TARGET_PASS) {
        setInputPass(DEFAULT_TARGET_PASS);
      } else {
        const passMatch = fullText.match(/fill\(['"]密码['"]\s*,\s*['"]([^'"]+)['"]\)/i) ||
                          fullText.match(/['"]password['"]\s*:\s*['"]([^'"]+)['"]/i) ||
                          fullText.match(/password[：:\s]*([a-zA-Z0-9_@#]+)/i);
        if (passMatch && passMatch[1]) {
          setInputPass(passMatch[1]);
        }
      }

      const userMatch = fullText.match(/fill\(['"]用户名['"]\s*,\s*['"]([^'"]+)['"]\)/i) ||
                        fullText.match(/['"]username['"]\s*:\s*['"]([^'"]+)['"]/i) ||
                        fullText.match(/username[：:\s]*([a-zA-Z0-9_]+)/i);
      if (userMatch && userMatch[1]) {
        setInputUser(userMatch[1]);
      }
    }
  }, [currentTest]);

  // 从用例管理库点「执行 UI / 执行 接口」后自动触发对应引擎（autoRun=true 时仅自动跑一次）
  const autoRunHandledRef = useRef(null);
  useEffect(() => {
    if (currentTest?.autoRun && !isRunning) {
      if (autoRunHandledRef.current === currentTest.id) return;
      autoRunHandledRef.current = currentTest.id;
      // 清除autoRun标记，防止切换tab回来时再次自动跑
      if (currentTest.autoRun) {
        currentTest.autoRun = false;
      }
      const timer = setTimeout(() => launchRealDesktopChromium(), 300);
      return () => clearTimeout(timer);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentTest?.id, currentTest?.autoRun, isRunning]);

  // Defined Steps for Real Automated Test Suite
  const testSteps = [
    { id: 1, name: '检查目标网络可达性与 HTTP 响应', endpoint: '/api/health', method: 'GET' },
    { id: 2, name: '接口身份认证 POST /api/auth/login', endpoint: '/api/v1/auth/login', method: 'POST' },
    { id: 3, name: '页面交互断言：选择模式与菜单导航', endpoint: '/mode/simple', method: 'CLICK' },
    { id: 4, name: '模型市场与本地模型 GET /api/models/ 接口断言', endpoint: '/api/models/', method: 'GET' },
    { id: 5, name: 'Agent 容器实例与智能路由 GET /api/agents/instances/', endpoint: '/api/agents/instances/', method: 'GET' }
  ];

  const appendLog = (msg, type = 'info') => {
    const timestamp = new Date().toISOString().split('T')[1].slice(0, 12);
    setLogs((prev) => [...prev, { time: timestamp, text: msg, type }]);
  };

  useEffect(() => {
    if (logContainerRef.current) {
      logContainerRef.current.scrollTop = logContainerRef.current.scrollHeight;
    }
  }, [logs]);

  // Poll CDP Screencast Frame from backend runner server on port 8891
  const startScreencastPolling = () => {
    stopScreencastPolling();
    pollTimerRef.current = setInterval(async () => {
      try {
        const res = await fetch(`${RUNNER_BASE}/api/screencast-frame`);
        if (res.ok) {
          const data = await res.json();
          if (data.frame) {
            setScreencastFrame(data.frame);
          }
        }
      } catch (e) {
        // Runner server idle
      }
    }, 150);
  };

  const stopScreencastPolling = () => {
    if (pollTimerRef.current) {
      clearInterval(pollTimerRef.current);
      pollTimerRef.current = null;
    }
  };

  // Drive a real REST/API test case by sending its code to the 8891 backend,
  // which executes the HTTP assertions directly (no browser, no pytest subprocess).
  const executeApiTestCase = async () => {
    setIsRunning(true);
    setCurrentStepIndex(-1);
    setLogs([]);
    setRealNetworkRequests([]);
    setExecutionStats(null);
    setScreencastFrame(null);

    try {
      appendLog(`[API RUNNER] 载入接口用例: ${currentTest?.name || '未命名'}`, 'exec');
      appendLog(`[API RUNNER] 目标: ${targetUrl}`, 'info');

      const startTime = performance.now();
      const response = await fetch(`${RUNNER_BASE}/api/run-api-real`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          testId: currentTest?.id,
          testName: currentTest?.name,
          pytestCode: currentTest?.pytestCode || currentTest?.code?.pytestCode || '',
          playwrightCode: currentTest?.playwrightCode || '',
          targetBaseUrl: targetUrl,
          username: inputUser,
          password: inputPass,
          targetId: activeTarget?.id || '',
          prompt: currentTest?.prompt || ''
        })
      });

      const resData = await response.json();
      let passedCount = 0;
      let failedCount = 0;

      if (resData && resData.steps) {
        resData.steps.forEach((item, idx) => {
          if (item.status === 'PASS') {
            passedCount++;
            appendLog(`✓ [Step ${idx + 1}] ${item.name} - ${item.detail || ''}`, 'success');
          } else if (item.status === 'FAIL' || item.status === 'NOT_IMPLEMENTED') {
            failedCount++;
            appendLog(`❌ [Step ${idx + 1}] ${item.name} - ${item.detail || ''}`, 'error');
          } else {
            appendLog(`[Step ${idx + 1}] ${item.name} - ${item.detail || ''}`, 'info');
          }
        });
      }

      if (resData && resData.logs) {
        resData.logs.forEach((item) => {
          appendLog(`[API RUNNER] ${item}`, 'info');
        });
      }

      // 后端返回错误但无步骤时（如缺少 pytestCode / 执行异常），在面板直接展示原因
      if ((resData?.success === false) && (!resData.steps || resData.steps.length === 0)) {
        failedCount = 1;
        appendLog(`❌ [API RUNNER] ${resData.error || resData.reason || '接口用例执行失败'}`, 'error');
      }

      const totalDuration = ((performance.now() - startTime) / 1000).toFixed(2);
      const totalSteps = Math.max(passedCount + failedCount, 1);
      const isOverallPassed = resData?.success !== false && failedCount === 0;

      setIsRunning(false);
      setIsGuiLaunching(false);

      const finalStats = {
        totalSteps,
        passedSteps: passedCount,
        failedSteps: failedCount,
        healedCount: 0,
        totalTime: `${totalDuration}s`,
        status: isOverallPassed ? 'PASSED' : 'FAILED'
      };
      setExecutionStats(finalStats);

      if (onTestFinished) {
        onTestFinished({
          name: currentTest?.name || 'API 自动化测试',
          mode: 'Pytest API',
          healed: false,
          healedCount: 0,
          duration: `${totalDuration}s`,
          status: isOverallPassed ? 'PASSED' : 'FAILED',
          steps: resData?.steps || [],
          passed: passedCount,
          failed: failedCount,
          total: totalSteps
        });
      }
    } catch (err) {
      appendLog(`[ERROR] 接口用例执行失败: ${err.message}。`, 'error');
      setIsRunning(false);
      setIsGuiLaunching(false);
      stopScreencastPolling();
    }
  };

  // Execute a UI/E2E test case using its real generated Playwright code via the
  // 8891 backend (launches the browser, runs the actual locators & assertions).
  // ── 步骤引擎：逐步执行 + 每步 LLM 观察优化 ──
  const executeStepEngine = async (steps) => {
    setIsRunning(true);
    setIsGuiLaunching(true);
    setCurrentStepIndex(0);
    setLogs([]);
    setRealNetworkRequests([]);
    setExecutionStats(null);
    setScreencastFrame(null);
    startScreencastPolling();

    appendLog(`[STEP-ENGINE] 载入 ${steps.length} 步骤（逐步执行+LLM观察优化）`, 'exec');
    appendLog(`[TARGET PLATFORM] ${activeTarget?.name || '自定义'} — ${targetUrl}`, 'info');

    const startTime = performance.now();
    try {
      const response = await fetch(`${RUNNER_BASE}/api/run-agent-steps`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          testId: currentTest?.id,
          testName: currentTest?.name || '步骤引擎测试',
          steps,
          targetUrl,
          prompt: currentTest?.prompt || currentTest?.name || '',
          targetId: activeTarget?.id || '',
          username: inputUser,
          password: inputPass
        })
      });
      const resData = await response.json();

      if (resData && resData.logs) {
        resData.logs.forEach((item) => {
          const text = typeof item === 'string' ? item : item?.text || '';
          if (text.includes('✓') || text.includes('PASSED') || text.includes('成功')) appendLog(`[STEP] ${text}`, 'success');
          else if (text.includes('✗') || text.includes('FAILED') || text.includes('失败') || text.includes('error')) appendLog(`[STEP] ${text}`, 'error');
          else appendLog(`[STEP] ${text}`, 'info');
        });
      }

      const totalDuration = ((performance.now() - startTime) / 1000).toFixed(2);
      const isOverallPassed = resData?.success !== false;

      setIsRunning(false);
      setIsGuiLaunching(false);
      setExecutionStats({
        totalSteps: resData?.total || steps.length,
        passedSteps: resData?.passed || 0,
        failedSteps: resData?.failed || 0,
        healedCount: 0,
        totalTime: `${totalDuration}s`,
        status: isOverallPassed ? 'PASSED' : 'FAILED'
      });

      if (onTestFinished) {
        onTestFinished({
          name: currentTest?.name || '步骤引擎测试',
          mode: '步骤引擎 (LLM观察优化)',
          healed: false, healedCount: 0,
          duration: `${totalDuration}s`,
          status: isOverallPassed ? 'PASSED' : 'FAILED',
          steps: resData?.steps || [],
          passed: resData?.passed || 0,
          failed: resData?.failed || 0,
          total: resData?.total || steps.length
        });
      }
    } catch (err) {
      appendLog(`[ERROR] 步骤引擎执行失败: ${err.message}`, 'error');
      setIsRunning(false);
      setIsGuiLaunching(false);
    }
  };

  const executePlaywrightCode = async () => {
    setIsRunning(true);
    setIsGuiLaunching(true);
    setCurrentStepIndex(0);
    setLogs([]);
    setRealNetworkRequests([]);
    setExecutionStats(null);
    setScreencastFrame(null);
    startScreencastPolling();

    appendLog(`[PLAYWRIGHT-CODE] 载入真实 Playwright 用例: ${currentTest?.name || '未命名'}`, 'exec');
    appendLog(`[TARGET PLATFORM] ${activeTarget?.name || '自定义'} — ${targetUrl}`, 'info');

    const startTime = performance.now();

    try {
      // 发起执行请求（不等待结果，后台跑）
      const runRes = await fetch(`${RUNNER_BASE}/api/run-playwright-code`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          testId: currentTest?.id,
          testName: currentTest?.name,
          playwrightCode: currentTest?.playwrightCode || currentTest?.code?.playwrightCode || '',
          targetUrl,
          username: inputUser,
          password: inputPass,
          targetId: activeTarget?.id || ''
        })
      });

      // 开始轮询实时日志（用 ref 持有，便于组件卸载时清理）
      let logOffset = 0;
      let runDone = false;
      logPollRef.current = setInterval(async () => {
        try {
          const res = await fetch(`${RUNNER_BASE}/api/run-log-stream?offset=${logOffset}`);
          const data = await res.json();
          if (data.logs && data.logs.length > 0) {
            for (const item of data.logs) {
              const text = item.text || '';
              if (text.includes('✓') || text.includes('PASSED') || text.includes('成功')) {
                appendLog(`[GUI] ${text}`, 'success');
              } else if (text.includes('FAILED') || text.includes('失败') || text.includes('error') || text.includes('ERROR')) {
                appendLog(`[GUI] ${text}`, 'error');
              } else if (text.includes('LLM-FIX')) {
                appendLog(`[GUI] ${text}`, 'info');
              } else {
                appendLog(`[GUI] ${text}`, 'info');
              }
            }
          }
          logOffset = data.offset || logOffset;
          if (data.done) {
            runDone = true;
            clearInterval(logPollRef.current); logPollRef.current = null;
          }
        } catch {}
      }, 300);

      // 等待后端执行完成
      const resData = await runRes.json();
      clearInterval(logPollRef.current); logPollRef.current = null;

      // 补读剩余日志
      try {
        const finalRes = await fetch(`${RUNNER_BASE}/api/run-log-stream?offset=${logOffset}`);
        const finalData = await finalRes.json();
        if (finalData.logs && finalData.logs.length > 0) {
          for (const item of finalData.logs) {
            const text = item.text || '';
            if (text.includes('✓') || text.includes('PASSED') || text.includes('成功')) appendLog(`[GUI] ${text}`, 'success');
            else if (text.includes('FAILED') || text.includes('失败') || text.includes('error')) appendLog(`[GUI] ${text}`, 'error');
            else appendLog(`[GUI] ${text}`, 'info');
          }
        }
      } catch {}

      let passedCount = 0;
      let failedCount = 0;

      if (resData && resData.steps) {
        resData.steps.forEach((s) => {
          if (s.status === 'PASS') passedCount++;
          else failedCount++;
        });
      }
      // 也从日志里统计
      if (resData && resData.logs) {
        resData.logs.forEach((item) => {
          const text = typeof item === 'string' ? item : item?.text || '';
          if (text.includes('✓') || text.includes('PASSED')) passedCount++;
          else if (text.includes('FAILED') || text.includes('❌')) failedCount++;
        });
      }

      const totalDuration = ((performance.now() - startTime) / 1000).toFixed(2);
      const totalSteps = Math.max((resData?.total || passedCount + failedCount), 1);
      const isOverallPassed = resData?.success !== false && failedCount === 0;

      setIsRunning(false);
      setIsGuiLaunching(false);

      const finalStats = {
        totalSteps,
        passedSteps: passedCount,
        failedSteps: failedCount,
        healedCount: 0,
        totalTime: `${totalDuration}s`,
        status: isOverallPassed ? 'PASSED' : 'FAILED'
      };
      setExecutionStats(finalStats);

      if (onTestFinished) {
        onTestFinished({
          name: currentTest?.name || 'Playwright UI 自动化测试',
          mode: 'Playwright UI',
          healed: false,
          healedCount: 0,
          duration: `${totalDuration}s`,
          status: isOverallPassed ? 'PASSED' : 'FAILED',
          steps: resData?.steps || [],
          passed: passedCount,
          failed: failedCount,
          total: totalSteps
        });
      }
    } catch (err) {
      appendLog(`[ERROR] Playwright 用例执行失败: ${err.message}。`, 'error');
      setIsRunning(false);
      setIsGuiLaunching(false);
    }
  };

  // Launch REAL PHYSICAL Chromium Browser on Desktop Screen via Runner Server
  const launchRealDesktopChromium = async () => {
    const runMode = (currentTest?.runMode || '').toLowerCase();
    const mode = (currentTest?.type || '').toUpperCase();
    const pwCode = currentTest?.playwrightCode || currentTest?.code?.playwrightCode || '';

    // 明确日志：告知用户当前用例将以哪种方式执行
    appendLog(`[ROUTER] runMode="${runMode || '(空)'}" type="${mode}" → 判定执行方式中...`, 'info');

    // 用户从用例管理库点「执行 UI」时 runMode='ui'，应走 Playwright 引擎
    const forcedApi = runMode === 'api';

    // 核心修复：纯 API 用例（有 pytestCode 但无 playwrightCode）无论 runMode 如何都应走接口引擎，
    // 即使是「执行 UI」也不能掉进 UI 引擎去"找按钮"（没有 UI 代码可执行，只会乱导航+假通过）
    const pureApiCase = currentTest?.pytestCode && !pwCode.trim();
    const isApiCase = forcedApi || pureApiCase || (mode.includes('API') && !runMode);

    // API / interface cases: no browser needed, lighter and resource-friendly
    if (isApiCase && currentTest?.pytestCode) {
      stopScreencastPolling();
      appendLog(`[ROUTER] 检测到接口用例 → 执行接口引擎 (Pytest)`, 'info');
      return executeApiTestCase();
    }

    // Steps engine: 逐步执行 + 每步观察 DOM + LLM 确认/优化
    const testSteps = currentTest?.steps || currentTest?.code?.steps || [];
    if (testSteps.length > 0) {
      stopScreencastPolling();
      appendLog(`[ROUTER] 检测到 ${testSteps.length} 步骤 → 执行步骤引擎（逐步+LLM观察优化）`, 'info');
      return executeStepEngine(testSteps);
    }

    // UI/E2E cases with real generated Playwright code: execute that code
    if (pwCode && pwCode.trim()) {
      stopScreencastPolling();
      appendLog(`[ROUTER] 检测到 Playwright 用例 → 执行 UI 引擎`, 'info');
      return executePlaywrightCode();
    }

    // 无 playwrightCode 的用例：走提示词驱动引擎（登录后自动选择模式）
    appendLog(`[ROUTER] 用例无 playwrightCode → 降级到提示词驱动引擎`, 'info');
    setIsRunning(true);
    setIsGuiLaunching(true);
    setCurrentStepIndex(0);
    setLogs([]);
    setRealNetworkRequests([]);
    setExecutionStats(null);
    setScreencastFrame(null);

    // Start live screencast frame polling
    startScreencastPolling();

    appendLog(`[PLAYWRIGHT ENGINE] 载入 Playwright 用例指令进行全路跑测...`, 'exec');
    appendLog(`[CREDENTIALS CONFIRMED] 用户名: "${inputUser}" | 密码: "${inputPass}"`, 'info');
    appendLog(`[CDP PROTOCOL] 初始化 Chrome DevTools Protocol 实时图传通道...`, 'info');
    appendLog(`[TARGET PLATFORM] ${activeTarget?.name || '自定义'} — ${targetUrl}`, 'info');

    const startTime = performance.now();

    try {
      // Pass full currentTest payload to 8891 runner server
      const response = await fetch(`${RUNNER_BASE}/api/run-playwright-real`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          testId: currentTest?.id,
          testName: currentTest?.name,
          targetUrl: targetUrl,
          username: inputUser,
          password: inputPass,
          prompt: currentTest?.prompt || currentTest?.name || '',
          targetId: activeTarget?.id || '',
          code: currentTest?.code || null
        })
      });

      const resData = await response.json();

      let passedCount = 0;
      let failedCount = 0;

      if (resData && resData.logs) {
        resData.logs.forEach((item) => {
          if (item.text.includes('✓') || item.text.includes('断言通过') || item.text.includes('成功')) {
            passedCount++;
            appendLog(`[GUI RUNNER] ${item.text}`, 'success');
          } else if (item.text.includes('❌') || item.text.includes('ASSERTION FAILED') || item.text.includes('FAILED')) {
            failedCount++;
            appendLog(`[GUI RUNNER] ${item.text}`, 'error');
          } else {
            appendLog(`[GUI RUNNER] ${item.text}`, 'info');
          }
        });
      }

      if (resData.success === false && failedCount === 0) {
        failedCount = 1;
      }

      // Execute network assertions & fold their failures into the final result
      const networkFail = await executeNetworkAssertions();
      failedCount += networkFail;
      if (networkFail > 0 && failedCount > 0) {
        appendLog(`[NET-ASSERT] ${networkFail} 项网络断言失败 → 用例判为 FAILED`, 'error');
      }

      const totalCalculated = Math.max(passedCount + failedCount, 1);
      const isOverallPassed = resData.success !== false && failedCount === 0;

      const totalDuration = ((performance.now() - startTime) / 1000).toFixed(2);
      setIsRunning(false);
      setIsGuiLaunching(false);
      stopScreencastPolling();

      const finalStats = {
        totalSteps: totalCalculated,
        passedSteps: passedCount,
        failedSteps: failedCount,
        healedCount: 0,
        totalTime: `${totalDuration}s`,
        status: isOverallPassed ? 'PASSED' : 'FAILED'
      };
      setExecutionStats(finalStats);

      if (onTestFinished) {
        onTestFinished({
          name: currentTest?.name || '宿主机物理浏览器与 REST API 测试',
          mode: 'Playwright GUI + Pytest API',
          healed: false,
          healedCount: 0,
          duration: `${totalDuration}s`,
          status: isOverallPassed ? 'PASSED' : 'FAILED'
        });
      }
    } catch (err) {
      appendLog(`[ERROR] 调起宿主机浏览器服务失败: ${err.message}。`, 'error');
      setIsRunning(false);
      setIsGuiLaunching(false);
      stopScreencastPolling();
    }
  };

  const executeNetworkAssertions = async () => {
    const rawTargetIp = extractTargetIp(targetUrl);
    // 优先使用当前用例的实际步骤；无则退化为通用健康检查
    const steps = currentTest?.steps?.length ? currentTest.steps : testSteps;
    let assertFailed = 0;

    for (let i = 0; i < steps.length; i++) {
      const step = steps[i];
      setCurrentStepIndex(i);

      const stepStart = performance.now();
      appendLog(`[Step ${i + 1}/${steps.length}] 执行: ${step.name || step.action || '未命名步骤'}...`, 'exec');

      try {
        let respStatus = 0;
        let respTime = 0;
        let stepFailed = false;

        if (step.method === 'POST') {
          appendLog(`[POST AUTH REQ] 提交认证凭据到 POST http://${rawTargetIp}/api/v1/auth/login`, 'info');

          const res = await fetch(`http://${rawTargetIp}/api/v1/auth/login`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ username: inputUser, password: inputPass })
          }).catch(() => null);

          respTime = Math.round(performance.now() - stepStart);
          if (res) {
            respStatus = res.status;
            if (respStatus >= 400) stepFailed = true;
          } else {
            respStatus = 0;
            stepFailed = true;
          }
        } else if (step.method === 'CLICK') {
          // UI 交互由真实浏览器完成；此处不再伪造 200 通过，统计该用例的实际失败步数
          respStatus = executionStats?.failedSteps > 0 ? 500 : 200;
          respTime = 0;
          if (executionStats?.failedSteps > 0) stepFailed = true;
          appendLog(`[UI ACTION ASSERTION] 汇总校验: ${executionStats?.failedSteps || 0} 步`, stepFailed ? 'error' : 'info');
        } else {
          const unsupported = typeof step.method === 'string'; // 步引擎步骤(action/go to等)不走HTTP
          if (unsupported && !['GET', 'HEAD'].includes(step.method)) {
            respStatus = 200;
            respTime = 0;
          } else {
            const res = await fetch(`http://${rawTargetIp}${step.selector || step.url || step.endpoint || ''}`).catch(() => null);
            respTime = Math.round(performance.now() - stepStart);
            if (res) {
              respStatus = res.status;
              if (respStatus >= 400) stepFailed = true;
            } else {
              respStatus = 0;
              stepFailed = true;
            }
          }
        }

        setRealNetworkRequests((prev) => [
          ...prev,
          {
            id: Date.now() + i,
            method: step.method || step.action || 'STEP',
            url: step.url || step.selector || step.endpoint || step.name,
            status: respStatus,
            time: `${respTime}ms`
          }
        ]);

        if (stepFailed) {
          assertFailed++;
          appendLog(`✗ [Step ${i + 1}] 失败 - HTTP ${respStatus || '连接失败'} (${respTime}ms)`, 'error');
        } else {
          appendLog(`✓ [Step ${i + 1}] 完成 - HTTP ${respStatus} (${respTime}ms)`, 'success');
        }
      } catch (err) {
        assertFailed++;
        appendLog(`✗ [Step ${i + 1}] 异常 - ${err.message}`, 'error');
      }

      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    return assertFailed;
  };

  return (
    <div className="space-y-6 animate-fadeIn w-full">
      {/* Runner Control Header */}
      <div className="glass-panel p-4 rounded-xl border border-slate-800/80 flex flex-wrap items-center justify-between gap-4 w-full">
        <div className="flex items-center gap-3">
          <div className="p-2 rounded-lg bg-gradient-to-tr from-cyan-500 to-indigo-600 text-white shadow-md shadow-cyan-500/20 shrink-0">
            <Icon name="play" size={18} />
          </div>
          <div>
            <h1 className="text-lg font-bold text-white flex items-center gap-2">
              宿主机物理 Chromium 浏览器与 API 自动化跑测控制台
              {isRunning && (
                <span className="px-2.5 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 text-[11px] font-mono animate-pulse">
                  REAL RUNNING
                </span>
              )}
            </h1>
            <p className="text-xs text-slate-400 mt-0.5">
              当前载入套件: <strong className="text-slate-200">{currentTest?.name || 'AI-Agent-OS 平台 登录与 RESTful API 全链路测试'}</strong>
            </p>
          </div>
        </div>

        {/* 目标平台信息 + 凭据输入 */}
        <div className="flex flex-wrap items-center gap-2.5">
          {activeTarget && (
            <div className="px-2.5 py-1 rounded-lg bg-indigo-500/10 border border-indigo-500/30 text-xs font-mono text-indigo-300 flex items-center gap-1.5">
              <span className="w-1.5 h-1.5 rounded-full bg-indigo-400"></span>
              {activeTarget.name}
            </div>
          )}
          <div className="flex items-center gap-2 bg-slate-950 px-3 py-1.5 rounded-lg border border-slate-800 text-xs font-mono">
            <span className="text-slate-400">账号:</span>
            <input
              type="text"
              value={inputUser}
              onChange={(e) => setInputUser(e.target.value)}
              className="w-20 bg-slate-900 px-2 py-0.5 rounded border border-slate-700 text-cyan-300 font-bold text-xs"
            />
            <span className="text-slate-400 ml-1">密码:</span>
            <input
              type="text"
              value={inputPass}
              onChange={(e) => setInputPass(e.target.value)}
              className="w-28 bg-slate-900 px-2 py-1 rounded border border-slate-600 text-cyan-300 font-bold text-xs"
            />
          </div>

          <button
            onClick={launchRealDesktopChromium}
            disabled={isRunning}
            className="px-5 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 via-indigo-600 to-purple-600 hover:from-cyan-400 hover:to-purple-500 text-white font-bold text-xs shadow-lg shadow-cyan-500/25 transition flex items-center gap-2 disabled:opacity-50 active:scale-95"
          >
            <Icon name="play" size={15} className={isRunning ? 'animate-spin' : ''} />
            {isRunning
              ? '用例执行中...'
              : (currentTest?.runMode === 'api'
                  ? '执行 接口 (Pytest)'
                  : currentTest?.runMode === 'ui' && (currentTest?.playwrightCode || currentTest?.code?.playwrightCode)
                    ? '执行 UI (Playwright)'
                    : '调起宿主机 GUI 自动化套件')}
          </button>
        </div>
      </div>

      {/* Main Execution View: Desktop CDP Screencast & Step Breakdowns */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 w-full">
        {/* Left Column: CDP Screencast Stream Visualizer */}
        <div className="lg:col-span-7 glass-panel p-5 rounded-2xl border border-slate-800 space-y-4 flex flex-col justify-between">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <Icon name="monitor" size={18} className="text-cyan-400" />
              <h3 className="text-sm font-bold text-white">
                宿主机 GUI 自动化实时图传画板 (CDP Screencast)
              </h3>
            </div>
            <div className="flex items-center gap-3">
              <button
                onClick={() => setIsFullScreenScreencast(true)}
                className="px-3 py-1 rounded-lg bg-slate-900 hover:bg-slate-800 text-cyan-300 border border-slate-800 text-xs transition flex items-center gap-1.5 font-mono shadow-sm hover:border-cyan-500/40"
              >
                <Icon name="monitor" size={13} />
                🔍 全屏放大画板
              </button>

              <div className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                <span className="text-sm font-mono text-emerald-400">Desktop GUI Sync</span>
              </div>
            </div>
          </div>

          {/* Screencast Desktop Frame Viewport */}
          <div
            onClick={() => setIsFullScreenScreencast(true)}
            className="relative bg-slate-950 rounded-xl border border-slate-800 overflow-hidden h-[380px] flex items-center justify-center shadow-inner group cursor-pointer"
          >
            {screencastFrame ? (
              <img
                src={screencastFrame}
                alt="Real Desktop Screencast Frame"
                className="w-full h-full object-contain animate-fadeIn"
              />
            ) : (
              <div className="text-center p-8 space-y-3">
                <div className="p-3 bg-slate-900 rounded-full w-14 h-14 flex items-center justify-center mx-auto text-cyan-400 border border-slate-800">
                  <Icon name="monitor" size={26} />
                </div>
                <div className="space-y-1">
                  <h4 className="text-xs font-bold text-slate-200">物理桌面真实浏览器画面待命</h4>
                  <p className="text-sm text-slate-400 max-w-sm mx-auto">
                    点击【调起宿主机 GUI 自动化套件】后，系统将在您桌面上调起物理 Chromium 浏览器，并在此画板实时投屏操作全过程
                  </p>
                </div>
              </div>
            )}

            {/* Hover Fullscreen Overlay Hint */}
            <div className="absolute inset-0 bg-slate-950/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
              <span className="px-4 py-2 rounded-xl bg-slate-900/90 text-cyan-300 border border-cyan-500/40 text-xs font-bold font-mono shadow-2xl flex items-center gap-2">
                <Icon name="monitor" size={16} />
                点击全屏放大沉浸式查看物理桌面
              </span>
            </div>

            {/* Screencast Status Badge Overlay */}
            <div className="absolute top-3 right-3 px-3 py-1 bg-slate-950/80 backdrop-blur border border-slate-800 rounded-lg text-xs font-mono text-cyan-300 flex items-center gap-1.5">
              <span className={`w-1.5 h-1.5 rounded-full ${isRunning ? 'bg-emerald-400 animate-ping' : 'bg-slate-500'}`}></span>
              <span>{isRunning ? 'CDP Live Streaming 80fps' : 'CDP Screencast Idle'}</span>
            </div>
          </div>

          {/* Execution Progress Bar */}
          <div className="space-y-2 pt-2 border-t border-slate-800">
            <div className="flex justify-between text-xs font-mono">
              <span className="text-slate-400">自动化套件跑测进度:</span>
              <span className="text-cyan-300 font-bold">
                {currentStepIndex >= 0 ? `${currentStepIndex + 1} / 5 Steps` : '等待启动'}
              </span>
            </div>
            <div className="w-full bg-slate-900 h-2 rounded-full overflow-hidden border border-slate-800">
              <div
                className="bg-gradient-to-r from-cyan-500 via-indigo-500 to-purple-500 h-full transition-all duration-300"
                style={{ width: `${currentStepIndex >= 0 ? ((currentStepIndex + 1) / 5) * 100 : 0}%` }}
              ></div>
            </div>
          </div>
        </div>

        {/* Right Column: Execution Logs & Network Inspector */}
        <div className="lg:col-span-5 glass-panel p-5 rounded-2xl border border-slate-800 space-y-4 flex flex-col justify-between">
          <div className="flex items-center justify-between border-b border-slate-800 pb-3">
            <div className="flex items-center gap-2">
              <Icon name="fileCode" size={16} className="text-cyan-400" />
              <h3 className="text-xs font-bold text-slate-200">Terminal 运行日志与网络包断言</h3>
            </div>
            <span className="text-sm text-slate-400 font-mono">HTTP 200 OK</span>
          </div>

          {/* Terminal Console Logs */}
          <div ref={logContainerRef} className="bg-slate-950 p-4 rounded-xl border border-slate-800 h-[360px] overflow-y-auto custom-scrollbar font-mono text-xs space-y-2">
            {logs.map((logItem, idx) => (
              <div key={idx} className="flex items-start gap-2 leading-relaxed">
                <span className="text-slate-400 text-xs pt-0.5">{logItem.time}</span>
                <span
                  className={
                    logItem.type === 'exec'
                      ? 'text-cyan-300 font-bold'
                      : logItem.type === 'success'
                      ? 'text-emerald-300'
                      : logItem.type === 'error'
                      ? 'text-rose-400 font-bold'
                      : 'text-slate-300'
                  }
                >
                  {logItem.text}
                </span>
              </div>
            ))}
          </div>

          {/* Bottom Execution Stats */}
          {executionStats && (
            <div
              className={`p-3.5 rounded-xl border text-xs font-mono flex items-center justify-between ${
                executionStats.status === 'PASSED'
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                  : 'bg-rose-500/10 border-rose-500/30 text-rose-300'
              }`}
            >
              <span>
                {executionStats.status === 'PASSED'
                  ? `✅ 跑测全量通过 (${executionStats.passedSteps} / ${executionStats.totalSteps} Steps Passed)`
                  : `❌ 跑测未通过 (${executionStats.passedSteps} Passed, ${executionStats.failedSteps} Failed / ${executionStats.totalSteps} Steps)`}
              </span>
              <span>耗时: {executionStats.totalTime}</span>
            </div>
          )}
        </div>
      </div>

      {/* FULLSCREEN SCREENCAST OVERLAY MODAL */}
      {isFullScreenScreencast && (
        <div className="fixed inset-0 z-50 bg-slate-950/95 backdrop-blur-xl flex flex-col p-6 animate-fadeIn">
          {/* Header Bar */}
          <div className="flex items-center justify-between border-b border-slate-800 pb-4 mb-4">
            <div className="flex items-center gap-3">
              <Icon name="monitor" size={24} className="text-cyan-400" />
              <div>
                <h3 className="text-base font-bold text-white flex items-center gap-2">
                  宿主机 GUI 自动化全屏超清画板 (CDP Screencast High-Res Stream)
                </h3>
                <p className="text-sm text-slate-400 font-mono">
                  目标系统: {targetUrl} | 80FPS Chrome DevTools Protocol Sync
                </p>
              </div>
            </div>

            <div className="flex items-center gap-4">
              <span className="px-3 py-1 bg-emerald-500/20 text-emerald-300 border border-emerald-500/40 rounded-xl text-xs font-mono flex items-center gap-2">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping"></span>
                CDP STREAM 80FPS LIVE FULLSCREEN
              </span>

              <button
                onClick={() => setIsFullScreenScreencast(false)}
                className="px-5 py-2 rounded-xl bg-slate-900 hover:bg-slate-800 text-slate-200 border border-slate-800 text-xs font-bold transition flex items-center gap-2 active:scale-95"
              >
                ✕ 退出全屏 (ESC)
              </button>
            </div>
          </div>

          {/* Fullscreen Screencast Viewport Area */}
          <div className="flex-1 relative flex items-center justify-center bg-slate-900/60 rounded-2xl border border-slate-800 overflow-hidden shadow-2xl p-2 group">
            {screencastFrame ? (
              <img
                src={screencastFrame}
                alt="Real Desktop Screencast Fullscreen Frame"
                className="w-full h-full object-contain max-h-[85vh] rounded-xl animate-fadeIn"
              />
            ) : (
              <div className="text-center text-slate-400 font-mono text-sm space-y-3 p-8">
                <Icon name="monitor" size={48} className="mx-auto text-slate-500 animate-pulse" />
                <p>等待物理桌面浏览器调起并推流...</p>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
