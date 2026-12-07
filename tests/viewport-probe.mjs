import { spawn } from 'node:child_process';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const chrome = spawn('/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome',
  ['--headless=new','--remote-debugging-port=9222','--no-sandbox','--disable-gpu',
   '--hide-scrollbars','--window-size=1024,720','--user-data-dir=/tmp/derby-profile9','about:blank'],
  { stdio: 'ignore' });
for (let i = 0; i < 40; i++) {
  try { const r = await fetch('http://127.0.0.1:9222/json/version'); if (r.ok) break; } catch {}
  await sleep(250);
}
const targets = await (await fetch('http://127.0.0.1:9222/json/list')).json();
const page = targets.find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let id = 0; const pending = new Map();
ws.onmessage = (m) => { const msg = JSON.parse(m.data); if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg.result); pending.delete(msg.id); } };
const call = (method, params = {}) => new Promise((res) => { const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params })); });
await call('Page.enable'); await call('Runtime.enable');
await call('Page.navigate', { url: 'http://127.0.0.1:8091/' });
await sleep(2000);
const r = await call('Runtime.evaluate', { expression: `JSON.stringify({iw: innerWidth, ih: innerHeight, canvas: (() => { const c = document.getElementById('game'); const b = c.getBoundingClientRect(); return {w: b.width, h: b.height, top: b.top}; })()})`, returnByValue: true });
console.log(r.result.value);
chrome.kill();
