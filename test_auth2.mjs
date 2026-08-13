import fs from 'fs';
const code = fs.readFileSync('/tmp/opencode/auth_code.txt','utf-8');
const res = await fetch('http://127.0.0.1:8894/api/run-playwright-code', {
  method:'POST', headers:{'Content-Type':'application/json'},
  body: JSON.stringify({ testName:'TC-AIOS-AUTH-001', playwrightCode: code })
});
const d = await res.json();
console.log('HTTP', res.status, 'success=', d.success, 'status=', d.status);
console.log('error=', d.error||'');
(d.logs||[]).forEach(l=>console.log('LOG:', l.text.slice(0,160)));
