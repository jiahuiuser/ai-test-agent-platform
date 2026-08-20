// Lightweight pytestCode -> real HTTP executor for this project's API test snippets.

function rewriteUrls(code, origin) {
  if (!code) return '';
  const u = new URL(origin);
  const host = u.host;
  const protocol = u.protocol;
  return code.replace(/https?:\/\/[^\s"')\]]+/g, (m) => {
    try { const x = new URL(m); x.host = host; x.protocol = protocol; return x.toString(); }
    catch { return m; }
  });
}

function parsePyLiteral(src, evalExpr) {
  let js = src
    .replace(/f"([^"]*)"/g, (_, s) => {
      const resolved = s.replace(/\{([^}]+)\}/g, (_, expr) => {
        if (evalExpr) {
          const v = evalExpr(expr.trim());
          return typeof v === 'string' ? v : (v != null ? String(v) : '');
        }
        return '';
      });
      return JSON.stringify(resolved);
    })
    .replace(/f'([^']*)'/g, (_, s) => {
      const resolved = s.replace(/\{([^}]+)\}/g, (_, expr) => {
        if (evalExpr) {
          const v = evalExpr(expr.trim());
          return typeof v === 'string' ? v : (v != null ? String(v) : '');
        }
        return '';
      });
      return JSON.stringify(resolved);
    })
    .replace(/\bTrue\b/g,'true').replace(/\bFalse\b/g,'false').replace(/\bNone\b/g,'null');
  // Resolve bare variable references in dict/list values (e.g. {"key": varname})
  if (evalExpr) {
    js = js.replace(/:\s*([A-Za-z_]\w*)(?=\s*[,\}\]])/g, (match, varName) => {
      const reserved = ['true','false','null','True','False','None'];
      if (reserved.includes(varName)) return match;
      const v = evalExpr(varName);
      if (v !== undefined && v !== null) {
        return ': ' + (typeof v === 'string' ? JSON.stringify(v) : JSON.stringify(v));
      }
      return match;
    });
  }
  try { return Function('"use strict";return ('+js+')')(); } catch { return {}; }
}

async function runApiPytest(pytestCode, origin, credentials = {}) {
  const { username, password } = credentials;
  let code = rewriteUrls(pytestCode || '', origin);
  // 占位符运行时注入：{{BASE}} -> 目标 base，{{PASS}} -> 密码，{{USER}} -> 用户名
  code = code
    .split('{{BASE}}').join(origin)
    .split('{{PASS}}').join(password || '')
    .split('{{USER}}').join(username || '');
  let joined = ''; let depth = 0;
  for (const ch of code) {
    if (ch === '(' || ch === '{' || ch === '[') depth++;
    else if (ch === ')' || ch === '}' || ch === ']') depth--;
    if (ch === '\n' && depth > 0) { joined += ' '; continue; }
    joined += ch;
  }
  const env = {};
  env.random = {
    choices: (arr, k) => { const r = []; for (let i = 0; i < (k||1); i++) r.push(arr[Math.floor(Math.random()*arr.length)]); return r; }
  };
  env.string = { ascii_lowercase: 'abcdefghijklmnopqrstuvwxyz', ascii_uppercase: 'ABCDEFGHIJKLMNOPQRSTUVWXYZ', digits: '0123456789', ascii_letters: 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ' };
  const respMeta = {};
  const steps = [];
  const logs = [];

  function evaluate(expr) {
    const e = expr.trim();

    // Handle 'str'.join(iterable) and f-string variants
    let joinM = e.match(/^(["'])([^"']*)\1\.join\(([\s\S]+)\)$/);
    if (joinM) {
      const sep = joinM[2];
      const inner = evaluate(joinM[3]);
      if (Array.isArray(inner)) return inner.join(sep);
      if (typeof inner === 'string') return inner;
      return String(inner);
    }

    // Handle random.choices(population, k=n)
    let rcM = e.match(/^random\.choices\(([\s\S]+)\)$/);
    if (rcM) {
      const argStr = rcM[1];
      let pop = null; let k = 1;
      const argParts = argStr.match(/^(.+?)(?:,\s*k\s*=\s*(\d+))?$/);
      if (argParts) {
        pop = evaluate(argParts[1].trim());
        k = argParts[2] ? parseInt(argParts[2]) : 1;
      }
      if (pop) {
        const arr = typeof pop === 'string' ? pop.split('') : (Array.isArray(pop) ? pop : [pop]);
        const result = [];
        for (let i = 0; i < k; i++) result.push(arr[Math.floor(Math.random() * arr.length)]);
        return result;
      }
    }

    const splitTop = (str, sep) => {
      const parts = []; let cur = ''; let d = 0; let inStr = null;
      for (let i = 0; i < str.length; i++) {
        const c = str[i];
        if (inStr) { cur += c; if (c === inStr) inStr = null; continue; }
        if (c === '"' || c === "'") { inStr = c; cur += c; continue; }
        if (c === '(' || c === '[' || c === '{') d++;
        else if (c === ')' || c === ']' || c === '}') d--;
        if (d === 0 && str.startsWith(sep, i)) { parts.push(cur.trim()); cur = ''; i += sep.length - 1; continue; }
        cur += c;
      }
      if (cur.trim()) parts.push(cur.trim());
      return parts;
    };
    const orParts = splitTop(e, ' or ');
    if (orParts.length > 1) { for (const p of orParts) if (evaluate(p)) return true; return false; }
    const andParts = splitTop(e, ' and ');
    if (andParts.length > 1) { for (const p of andParts) if (!evaluate(p)) return false; return true; }
    if (e.startsWith('not ')) return !evaluate(e.slice(4));

    let m = e.match(/^(.+?)\s+is\s+not\s+None$/);
    if (m) return evaluate(m[1]) !== null && evaluate(m[1]) !== undefined;
    m = e.match(/^(.+?)\s+is\s+None$/);
    if (m) return evaluate(m[1]) === null || evaluate(m[1]) === undefined;

    m = e.match(/^(.+?)\s+in\s+\[\s*(.*)\]$/s);
    if (m) {
      const left = evaluate(m[1]);
      const list = parsePyLiteral(`[${m[2]}]`, evaluate);
      return Array.isArray(list) && list.some(x => String(left) === String(x));
    }
    m = e.match(/^(.+?)\s+in\s+([\w.\[\]"']+)$/);
    if (m) {
      const left = evaluate(m[1]);
      const container = evaluate(m[2]);
      if (Array.isArray(container)) return container.some(x => String(left) === String(x));
      if (container && typeof container === 'object') return Object.prototype.hasOwnProperty.call(container, left) || (typeof left === 'string' && left in container);
      return false;
    }
    m = e.match(/^isinstance\(\s*(.+?)\s*,\s*list\s*\)$/);
    if (m) return Array.isArray(evaluate(m[1]));
    m = e.match(/^isinstance\(\s*(.+?)\s*,\s*str\s*\)$/);
    if (m) return typeof evaluate(m[1]) === 'string';

    if (/^[A-Za-z_]\w*$/.test(e)) return env[e];
    if (/^["'][\s\S]*["']$/.test(e)) return e.slice(1, -1);
    if (/^[-0-9.]+$/.test(e)) return Number(e);

    m = e.match(/^len\(\s*(.+?)\s*\)\s*([><=!]+)\s*(.+)$/);
    if (m) {
      const lv = evaluate(m[1]);
      const len = (Array.isArray(lv)||typeof lv==='string') ? lv.length : (lv==null?0:(typeof lv==='object'?Object.keys(lv).length:0));
      const rv = evaluate(m[3]);
      switch(m[2]){case '>':return len>rv;case '<':return len<rv;case '>=':return len>=rv;case '<=':return len<=rv;case '==':return len===rv;case '!=':return len!==rv;}
    }

    const idxOnly = (() => { const mm = e.match(/^(.+?)\[(\d+|["'][^"']+["'])\]$/); if (!mm) return e; const base = evaluate(mm[1]); const key = /^\d+$/.test(mm[2]) ? Number(mm[2]) : mm[2].slice(1,-1); return base ? base[key] : undefined; })();
    if (idxOnly !== e) return idxOnly;

    m = e.match(/^(\w+)\.status_code$/);
    if (m) { const v = respMeta[m[1]]; return v ? v.status_code : undefined; }
    m = e.match(/^(\w+)\.get\(["']([^"']+)["'](?:\s*,\s*["'][^"']*["'])?\)$/);
    if (m) { const base = env[m[1]]; return base ? base[m[2]] : undefined; }

    let js = e;
    for (const k of Object.keys(env)) {
      const val = env[k];
      js = js.replace(new RegExp(`\\b${k}\\b`, 'g'), (typeof val==='string'?JSON.stringify(val):JSON.stringify(val)));
    }
    for (const k of Object.keys(respMeta)) {
      js = js.replace(new RegExp(`${k}\\.status_code\\b`, 'g'), String(respMeta[k].status_code));
    }
    js = js.replace(/\bTrue\b/g,'true').replace(/\bFalse\b/g,'false').replace(/\bNone\b/g,'null');
    try { return Function('"use strict";return ('+js+')')(); }
    catch (e2) { logs.push(`[warn] 断言解析失败: ${e2} [${expr}]`); return false; }
  }

  async function makeRequest(varName, method, urlExpr, argStr) {
    let url;
    // 支持 f"..." / f'...' 模板
    const fm = urlExpr.match(/^f(["'])([\s\S]*)\1$/);
    if (fm) url = fm[2].replace(/\{([^}]+)\}/g, (_,vv)=> String(evaluate(vv.trim())));
    else {
      // 支持变量拼接: B + "/path"  或  B+"/path"  (B 为 env 中已定义的基础 URL)
      const concatMatch = urlExpr.trim().match(/^([\w$]+)\s*\+\s*(["'])([\s\S]*?)\2\s*$/);
      if (concatMatch) {
        const baseVar = env[concatMatch[1]];
        let baseStr = typeof baseVar === 'string' ? baseVar : String(baseVar ?? '');
        let pathPart = concatMatch[3];
        // 处理路径部分可能包含 f-string 占位符或进一步拼接
        pathPart = pathPart.replace(/\{([^}]+)\}/g, (_,vv)=> String(evaluate(vv.trim())));
        url = baseStr + pathPart;
      } else {
        const q = String(urlExpr).trim().match(/^["']([\s\S]*?)["']$/);
        url = q ? q[1] : String(urlExpr).trim();
      }
    }
    if (!/^https?:\/\//.test(url)) url = origin + (url.startsWith('/')?'':'/') + url;

    let headers = null; let body; const methodUp = String(method).toUpperCase();
    // Parse keyword arguments with proper brace/bracket balancing
    const args = {};
    const balancedExtract = (str, startChar, endChar) => {
      if (str[0] !== startChar) return null;
      let depth = 0; let inStr = null;
      for (let i = 0; i < str.length; i++) {
        const c = str[i];
        if (inStr) { if (c === inStr && str[i-1] !== '\\\\') inStr = null; continue; }
        if (c === '"' || c === "'") { inStr = c; continue; }
        if (c === startChar) depth++;
        else if (c === endChar) { depth--; if (depth === 0) return str.slice(0, i + 1); }
      }
      return null;
    };
    const parseArgStr = (s) => {
      const result = {}; let pos = 0;
      while (pos < s.length) {
        // Skip leading whitespace and commas between arguments
        const rest = s.slice(pos).replace(/^[\s,]+/, '');
        pos = s.length - rest.length;
        if (!rest) break;
        const kwMatch = rest.match(/^([\w]+)\s*=\s*/);
        if (!kwMatch) break;
        const key = kwMatch[1];
        pos += kwMatch[0].length;
        const remaining = s.slice(pos);
        let val;
        if (remaining[0] === '{') {
          val = balancedExtract(remaining, '{', '}');
        } else if (remaining[0] === '[') {
          val = balancedExtract(remaining, '[', ']');
        } else if (remaining.match(/^f["']/)) {
          const q = remaining[1];
          const end = remaining.indexOf(q, 2);
          val = end >= 0 ? remaining.slice(0, end + 1) : remaining;
        } else if (remaining[0] === '"' || remaining[0] === "'") {
          const q = remaining[0];
          const end = remaining.indexOf(q, 1);
          val = end >= 0 ? remaining.slice(0, end + 1) : remaining;
        } else {
          const m = remaining.match(/^([\w.]+)/);
          val = m ? m[1] : remaining;
        }
        if (val) {
          pos += val.length;
          result[key] = val;
        } else break;
      }
      return result;
    };
    const rawArgs = parseArgStr(argStr);
    for (const [key, val] of Object.entries(rawArgs)) {
      if (val.startsWith('{')) args[key] = parsePyLiteral(val, evaluate);
      else if (val.startsWith('[')) args[key] = parsePyLiteral(val, evaluate);
      else {
        const q = val.match(/^f["']([\s\S]*)["']$/);
        if (q) args[key] = q[1].replace(/\{([^}]+)\}/g,(_,vv)=>String(evaluate(vv.trim())));
        else {
          const s = val.match(/^["']([\s\S]*)["']$/);
          if (s) args[key] = s[1];
          else args[key] = evaluate(val);
        }
      }
    }
    if (args.headers) headers = args.headers;
    if (args.params) url += (url.includes('?')?'&':'?') + new URLSearchParams(args.params).toString();
    if (args.json !== undefined) {
      // Inject credentials on /auth/login only when the body password matches the configured
      // password — this handles test cases with hardcoded correct credentials.
      // If the body password differs (intentional wrong-password test), do NOT override.
      const isAuthLogin = /\/auth\/login/.test(url);
      if (isAuthLogin && args.json && typeof args.json === 'object' && ('username' in args.json || 'password' in args.json)) {
        const bodyPass = args.json.password;
        const bodyMatchesCreds = (password && bodyPass === password) || (!bodyPass);
        if (bodyMatchesCreds) {
          if (username) args.json.username = username;
          if (password) args.json.password = password;
        }
      }
      body = JSON.stringify(args.json);
    }

    const start = Date.now();
    try {
    const reqHeaders = { ...(headers || {}) };
    if (body && !reqHeaders['Content-Type'] && !reqHeaders['content-type']) reqHeaders['Content-Type'] = 'application/json';
      const res = await fetch(url, { method: methodUp, headers: reqHeaders, body });
      const text = await res.text().catch(()=> '');
      let json = null; try { json = JSON.parse(text); } catch {}
      const meta = { status_code: res.status, ok: res.ok, headers: Object.fromEntries(res.headers.entries()), elapsed:(Date.now()-start)/1000, url, json, raw: text };
      if (res.status === 404 || res.status === 405) meta.notImplemented = true;
      if (varName) { respMeta[varName] = meta; env[varName] = { ...meta, status_code: meta.status_code, json: ()=>json }; }
      const stepStatus = (res.status === 404 || res.status === 405) ? 'NOT_IMPLEMENTED' : (res.ok ? 'PASS' : 'FAIL');
      steps.push({ name: `${methodUp} ${url}`, status: stepStatus, time:`${Date.now()-start}ms`, detail: (res.status === 404 || res.status === 405) ? `目标端未实现(${res.status})` : `HTTP ${res.status}` });
      logs.push((res.status === 404 || res.status === 405) ? `HTTP ${res.status} ${methodUp} ${url} [目标端未实现]` : `HTTP ${res.status} ${methodUp} ${url}`);
      return meta;
    } catch (err) {
      const meta = { status_code: 0, ok:false, errored: err.message };
      if (varName) { respMeta[varName] = meta; env[varName] = { ...meta, status_code: meta.status_code, json: ()=>meta.json||null }; }
      steps.push({ name:`${methodUp} ${url}`, status:'FAIL', time:`${Date.now()-start}ms`, detail:`请求异常: ${err.message}` });
      return meta;
    }
  }

  async function handleStatement(t) {
    let m = t.match(/^([A-Za-z_]\w*)\s*=\s*requests\.(get|post|put|delete|patch|head)\(\s*([\s\S]*?)\)\s*$/);
    if (m) {
      const url = m[3].match(/^([\s\S]*?)(?=\s*,\s*|\s*$)/)[1];
      const rest = m[3].slice(url.length).replace(/^\s*,\s*/,'');
      await makeRequest(m[1], m[2], url, rest);
      return true;
    }
    m = t.match(/^requests\.(get|post|put|delete|patch|head)\(\s*([\s\S]*?)\)\s*$/);
    if (m) {
      const url = m[2].match(/^([\s\S]*?)(?=\s*,\s*|\s*$)/)[1];
      const rest = m[2].slice(url.length).replace(/^\s*,\s*/,'');
      await makeRequest(null, m[1], url, rest);
      return true;
    }
    m = t.match(/^(\w+)\s*=\s*(\w+)\.json\(\)$/);
    if (m) { env[m[1]] = respMeta[m[2]] ? respMeta[m[2]].json : (env[m[2]] && env[m[2]].json ? env[m[2]].json() : null); return true; }
    m = t.match(/^(\w+)\s*=\s*(\w+)\.json\(\)\[["']([^"']+)["']\]$/);
    if (m) { const src = respMeta[m[2]] ? respMeta[m[2]].json : null; env[m[1]] = src ? src[m[3]] : undefined; return true; }
    m = t.match(/^(\w+)\s*=\s*(\{[\s\S]*\})$/);
    if (m) { env[m[1]] = parsePyLiteral(m[2], evaluate); return true; }
    m = t.match(/^(\w+)\s*=\s*(.+?)\s+if\s+(.+?)\s+else\s+(.+)$/);
    if (m) { const A=m[2], cond=m[3], B=m[4]; env[m[1]] = evaluate(cond) ? evaluate(A) : evaluate(B); return true; }
    m = t.match(/^(\w+)\s*=\s*(\w+)\.get\(["']([^"']+)["']\)(?:\s+or\s+(\w+)\.get\(["']([^"']+)["']\))?$/);
    if (m) {
      const v1 = env[m[2]] ? env[m[2]][m[3]] : undefined;
      const v2 = m[4] && env[m[4]] ? env[m[4]][m[5]] : undefined;
      env[m[1]] = (v1!==undefined && v1!==null) ? v1 : v2;
      return true;
    }
    m = t.match(/^(\w+)\s*=\s*(\w+)\[["']([^"']+)["']\]$/);
    if (m) { const base = env[m[2]]; env[m[1]] = base ? base[m[3]] : undefined; return true; }
    m = t.match(/^(\w+)\s*=\s*(\w+)\[(\d+)\]$/);
    if (m) { const base = env[m[2]]; env[m[1]] = Array.isArray(base) ? base[Number(m[3])] : undefined; return true; }
    m = t.match(/^(\w+)\s*=\s*(\w+)\.get\(["']([^"']+)["']\)$/);
    if (m) { const base = env[m[2]]; env[m[1]] = base ? base[m[3]] : undefined; return true; }
    m = t.match(/^(\w+)\s*=\s*(.+)$/);
    // Allow = inside parentheses (e.g. k=6 in function kwargs) but reject == comparison
    if (m && !/[^!=<>]=[^=]/.test(m[2].replace(/\([^)]*\)/g, '')) ) {
      const v = m[2].trim();
      if (/^[-0-9.]+$/.test(v)) env[m[1]] = Number(v);
      else if (/^["']/.test(v) && !/^.["']\..*\(/.test(v)) env[m[1]] = v.replace(/^["']|["']$/g,'');
      else { try { env[m[1]] = evaluate(v); } catch { env[m[1]] = undefined; } }
      return true;
    }
    if (t.startsWith('assert ')) {
      // 支持 assert <expr>, "自定义错误信息" —— 剥离逗号后的错误信息再求值
      let expr = t.slice(7);
      const commaMsg = expr.match(/^(.*?),\s*(f?["'].*)$/);
      if (commaMsg) expr = commaMsg[1];
      const ok = evaluate(expr);
      if (!ok) {
        const hasNotImpl = Object.values(respMeta).some(m => m.notImplemented);
        if (hasNotImpl) {
          steps.push({ name:'断言', status:'SKIP', detail:`assert ${expr} (因接口404跳过)` });
          return true;
        }
        steps.push({ name:'断言', status:'FAIL', detail:`assert ${expr}` });
        return false;
      }
      return true;
    }
    return true;
  }

  async function execRange(startIdx, endIdx) {
    const sub = logical.slice(startIdx, endIdx);
    for (let k = 0; k < sub.length; k++) {
      const item = sub[k];
      if (/^if\s/.test(item.t)) {
        const cond = evaluate(item.t.slice(3).replace(/:\s*$/,''));
        const bStart = k+1; let bEnd = bStart;
        while (bEnd < sub.length && sub[bEnd].indent > item.indent) bEnd++;
        if (cond) await execRange(startIdx + bStart, startIdx + bEnd);
        k = bEnd - 1;
        continue;
      }
      await handleStatement(item.t);
    }
  }

  const rawLines = joined.split('\n').map(l => l.replace(/\t/g,'    '));
  const logical = [];
  for (const line of rawLines) {
    if (!line.trim()) continue;
    const t = line.trim();
    if (t.startsWith('#') || t.startsWith('/**') || t.startsWith('*') || t === '*/') continue;
    if (/^import\s/.test(t) || /^from\s/.test(t) || /^(async\s+)?def\s/.test(t) || t.startsWith('@')) continue;
    const indent = line.length - line.trimStart().length;
    logical.push({ indent, t });
  }

  function blockEnd(idx, indent) {
    let j = idx;
    while (j < logical.length && logical[j].indent > indent) j++;
    return j;
  }

  let si = 0;
  while (si < logical.length) {
    const { indent, t } = logical[si];
    if (/^if\s/.test(t)) {
      const cond = evaluate(t.slice(3).replace(/:\s*$/,''));
      const bodyStart = si + 1;
      const bodyEnd = blockEnd(bodyStart, indent);
      let matchElse = null;
      for (let k = bodyEnd; k < logical.length && logical[k].indent >= indent; ) {
        if (logical[k].indent > indent) { k = blockEnd(k, logical[k].indent); continue; }
        if (logical[k].indent === indent) {
          if (/^else\s*:/.test(logical[k].t)) { matchElse = k; }
          break;
        }
      }
      if (cond) {
        await execRange(bodyStart, bodyEnd);
        si = matchElse !== null ? blockEnd(matchElse+1, indent) : bodyEnd;
      } else {
        if (matchElse !== null && /^else\s*:/.test(logical[matchElse].t)) {
          const es = matchElse + 1;
          await execRange(es, blockEnd(es, indent));
          si = blockEnd(es, indent);
        } else {
          si = bodyEnd;
        }
      }
      continue;
    }
    const ok = await handleStatement(t);
    if (!ok) return { success:false, status:'FAILED', steps, logs, reason: steps[steps.length-1]?.detail || '断言失败' };
    si++;
  }

  const hasNotImpl = steps.some(s => s.status === 'NOT_IMPLEMENTED' || s.status === 'SKIP');
  const hasFail = steps.some(s => s.status === 'FAIL');
  if (hasFail) return { success:false, status:'FAILED', steps, logs, reason:'存在失败步骤' };
  // 404/405 表示目标端未实现该接口，绝不能算作通过 —— 判定 FAIL 并要求修正用例/端点
  if (hasNotImpl) return { success:false, status:'NOT_IMPLEMENTED', steps, logs, reason:'目标端接口未实现(404/405)，用例未通过' };
  return { success:true, status:'PASSED', steps, logs };
}

export { runApiPytest, rewriteUrls };
