// Derby Senja — full 2-minute match playthrough with real keyboard input.
// Holds movement keys, passes and shoots periodically, and confirms the
// match reaches full-time with no console errors.
import { spawn } from 'node:child_process';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
const chrome = spawn('/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome',
  ['--headless=new', '--remote-debugging-port=9222', '--no-sandbox', '--disable-gpu',
   '--hide-scrollbars', '--window-size=1024,720', '--user-data-dir=/tmp/derby-profile3', 'about:blank'],
  { stdio: 'ignore' });
for (let i = 0; i < 40; i++) {
  try { const r = await fetch('http://127.0.0.1:9222/json/version'); if (r.ok) break; } catch {}
  await sleep(250);
}
const targets = await (await fetch('http://127.0.0.1:9222/json/list')).json();
const page = targets.find((t) => t.type === 'page');
const ws = new WebSocket(page.webSocketDebuggerUrl);
await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
let id = 0; const pending = new Map(); const events = [];
ws.onmessage = (m) => {
  const msg = JSON.parse(m.data);
  if (msg.id && pending.has(msg.id)) { pending.get(msg.id)(msg.result); pending.delete(msg.id); }
  else if (msg.method) events.push(msg);
};
const call = (method, params = {}) => new Promise((res) => {
  const i = ++id; pending.set(i, res); ws.send(JSON.stringify({ id: i, method, params }));
});
const evl = async (e) => {
  const r = await call('Runtime.evaluate', { expression: e, returnByValue: true });
  return r.result.value;
};
await call('Page.enable'); await call('Runtime.enable'); await call('Log.enable');
await call('Page.navigate', { url: 'http://127.0.0.1:8091/' });
await sleep(2000);
const K = {
  Enter: { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 },
  Space: { key: ' ', code: 'Space', windowsVirtualKeyCode: 32 },
  ArrowUp: { key: 'ArrowUp', code: 'ArrowUp', windowsVirtualKeyCode: 38 },
  ArrowDown: { key: 'ArrowDown', code: 'ArrowDown', windowsVirtualKeyCode: 40 },
  ArrowLeft: { key: 'ArrowLeft', code: 'ArrowLeft', windowsVirtualKeyCode: 37 },
  ArrowRight: { key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 },
  ShiftLeft: { key: 'Shift', code: 'ShiftLeft', windowsVirtualKeyCode: 16 },
};
const tap = async (n) => {
  await call('Input.dispatchKeyEvent', { type: 'keyDown', ...K[n] });
  await call('Input.dispatchKeyEvent', { type: 'keyUp', ...K[n] });
};
const hold = async (names, ms) => {
  for (const n of names) await call('Input.dispatchKeyEvent', { type: 'keyDown', ...K[n] });
  await sleep(ms);
  for (const n of names.slice().reverse()) await call('Input.dispatchKeyEvent', { type: 'keyUp', ...K[n] });
};
await tap('Enter');
await sleep(300);
console.log('kickoff state:', await evl(`__derby.state()`));
const dirs = [['ArrowRight'], ['ArrowUp', 'ArrowRight'], ['ArrowDown', 'ArrowRight'], ['ArrowRight', 'ShiftLeft'], ['ArrowUp'], ['ArrowDown'], ['ArrowLeft', 'ArrowUp']];
let goals = 0, passes = 0, shots = 0;
for (let tick = 0; tick < 70; tick++) {
  const st = await evl(`__derby.state()`);
  if (st === 'fulltime') break;
  const d = dirs[tick % dirs.length];
  await hold(d, 2200);
  if (tick % 3 === 1) { await tap('Space'); passes++; }
  if (tick % 4 === 2) { await tap('Enter'); shots++; }
  if (tick % 5 === 0) {
    const s = await evl(`__derby.score()`);
    goals = s[0] + s[1];
    console.log(`t=${tick} state=${await evl(`__derby.state()`)} score=${s} clock=${(await evl(`__derby.clock()`)).toFixed(0)} ballOwner=${await evl(`__derby.ball().owner`)}`);
  }
}
await sleep(1500);
const finalState = await evl(`__derby.state()`);
const finalScore = await evl(`__derby.score()`);
console.log('FINAL state:', finalState, 'score:', JSON.stringify(finalScore), `passes=${passes} shots=${shots}`);
const errors = events.filter((e) =>
  (e.method === 'Runtime.exceptionThrown') ||
  (e.method === 'Runtime.consoleAPICalled' && e.params.type === 'error') ||
  (e.method === 'Log.entryAdded' && e.params.entry.level === 'error'));
console.log('console errors:', errors.length);
if (errors.length) console.log(errors.map((e) => JSON.stringify(e.params).slice(0, 300)).join('\n'));
chrome.kill();
console.log(finalState === 'fulltime' && errors.length === 0 ? 'PLAYTHROUGH OK' : 'PLAYTHROUGH FAILED');
process.exit(finalState === 'fulltime' && errors.length === 0 ? 0 : 1);
