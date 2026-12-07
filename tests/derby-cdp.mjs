// Derby Senja — real-input play-test + screenshot driver over CDP.
// Usage: node tests/derby-cdp.mjs test   (plays the game with real key events)
//        node tests/derby-cdp.mjs shots  (captures the 4 screenshots)
// Requires: chrome at the Playwright path below, game served on :8091.
import { spawn } from 'node:child_process';
import { writeFileSync } from 'node:fs';

const CHROME = process.env.DERBY_CHROME || '/home/hatch/.cache/ms-playwright/chromium-1255/chrome-linux64/chrome';
const BASE = 'http://127.0.0.1:8091';
const SHOTS = '/home/hatch/workspace/makefun/soccer-work1/screenshots';

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

async function launchChrome() {
  const chrome = spawn(CHROME, [
    '--headless=new', '--remote-debugging-port=9222', '--no-sandbox',
    '--disable-gpu', '--hide-scrollbars', '--window-size=1024,720',
    '--user-data-dir=/tmp/derby-profile', 'about:blank',
  ], { stdio: 'ignore' });
  for (let i = 0; i < 40; i++) {
    try {
      const res = await fetch('http://127.0.0.1:9222/json/version');
      if (res.ok) return chrome;
    } catch { /* not up yet */ }
    await sleep(250);
  }
  throw new Error('chrome did not start');
}

class CDP {
  constructor(ws) {
    this.ws = ws;
    this.id = 0;
    this.pending = new Map();
    this.events = [];
    ws.onmessage = (m) => {
      const msg = JSON.parse(m.data);
      if (msg.id && this.pending.has(msg.id)) {
        const { resolve, reject } = this.pending.get(msg.id);
        this.pending.delete(msg.id);
        msg.error ? reject(new Error(JSON.stringify(msg.error))) : resolve(msg.result);
      } else if (msg.method) {
        this.events.push(msg);
      }
    };
  }
  call(method, params = {}) {
    const id = ++this.id;
    return new Promise((resolve, reject) => {
      this.pending.set(id, { resolve, reject });
      this.ws.send(JSON.stringify({ id, method, params }));
      setTimeout(() => {
        if (this.pending.has(id)) { this.pending.delete(id); reject(new Error(`timeout ${method}`)); }
      }, 15000);
    });
  }
  async eval(expr) {
    const r = await this.call('Runtime.evaluate', { expression: expr, returnByValue: true, awaitPromise: true });
    if (r.exceptionDetails) throw new Error('eval failed: ' + JSON.stringify(r.exceptionDetails).slice(0, 500));
    return r.result.value;
  }
}

async function connect() {
  const targets = await (await fetch('http://127.0.0.1:9222/json/list')).json();
  const page = targets.find((t) => t.type === 'page');
  const ws = new WebSocket(page.webSocketDebuggerUrl);
  await new Promise((res, rej) => { ws.onopen = res; ws.onerror = rej; });
  return new CDP(ws);
}

const KEYMAP = {
  Enter: { key: 'Enter', code: 'Enter', windowsVirtualKeyCode: 13 },
  Space: { key: ' ', code: 'Space', windowsVirtualKeyCode: 32 },
  ArrowUp: { key: 'ArrowUp', code: 'ArrowUp', windowsVirtualKeyCode: 38 },
  ArrowDown: { key: 'ArrowDown', code: 'ArrowDown', windowsVirtualKeyCode: 40 },
  ArrowLeft: { key: 'ArrowLeft', code: 'ArrowLeft', windowsVirtualKeyCode: 37 },
  ArrowRight: { key: 'ArrowRight', code: 'ArrowRight', windowsVirtualKeyCode: 39 },
  ShiftLeft: { key: 'Shift', code: 'ShiftLeft', windowsVirtualKeyCode: 16 },
  KeyW: { key: 'w', code: 'KeyW', windowsVirtualKeyCode: 87 },
  KeyA: { key: 'a', code: 'KeyA', windowsVirtualKeyCode: 65 },
  KeyS: { key: 's', code: 'KeyS', windowsVirtualKeyCode: 83 },
  KeyD: { key: 'd', code: 'KeyD', windowsVirtualKeyCode: 68 },
  KeyJ: { key: 'j', code: 'KeyJ', windowsVirtualKeyCode: 74 },
  KeyP: { key: 'p', code: 'KeyP', windowsVirtualKeyCode: 80 },
  KeyR: { key: 'r', code: 'KeyR', windowsVirtualKeyCode: 82 },
  KeyM: { key: 'm', code: 'KeyM', windowsVirtualKeyCode: 77 },
};

async function key(cdp, name, holdMs = 0) {
  const k = KEYMAP[name];
  await cdp.call('Input.dispatchKeyEvent', { type: 'keyDown', ...k });
  if (holdMs > 0) await sleep(holdMs);
  await cdp.call('Input.dispatchKeyEvent', { type: 'keyUp', ...k });
}
async function holdKeys(cdp, names, ms) {
  for (const n of names) await cdp.call('Input.dispatchKeyEvent', { type: 'keyDown', ...KEYMAP[n] });
  await sleep(ms);
  for (const n of names.slice().reverse()) await cdp.call('Input.dispatchKeyEvent', { type: 'keyUp', ...KEYMAP[n] });
}

let failures = 0;
function check(name, ok, detail = '') {
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
  if (!ok) failures++;
}

async function runTests() {
  const chrome = await launchChrome();
  const cdp = await connect();
  await cdp.call('Page.enable');
  await cdp.call('Runtime.enable');
  // Force a true 1024x720 viewport: headless --window-size alone yields a
  // shorter viewport here, which would crop the pitch and the stamina bar.
  await cdp.call('Emulation.setDeviceMetricsOverride', { width: 1024, height: 720, deviceScaleFactor: 1, mobile: false });
  await cdp.call('Log.enable');
  const consoleErrors = [];
  await cdp.call('Page.navigate', { url: BASE + '/' });
  await sleep(2500);

  const waitForState = async (wanted, timeoutMs = 8000) => {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      if ((await cdp.eval(`__derby.state()`)) === wanted) return true;
      await sleep(100);
    }
    return false;
  };

  const hasDerby = await cdp.eval(`!!window.__derby`);
  check('game boots, __derby present', hasDerby === true);
  check('title screen shown, world not stepped', (await cdp.eval(`__derby.state()`)) === 'title');

  // Start with real Enter key.
  await key(cdp, 'Enter');
  await sleep(300);
  check('Enter starts match', (await cdp.eval(`__derby.state()`)) === 'play');
  const clock0 = await cdp.eval(`__derby.clock()`);
  check('clock counts down from 120', clock0 > 110 && clock0 <= 120, `clock=${clock0.toFixed(1)}`);

  // Movement: hold ArrowRight, active player must move right.
  const a0 = await cdp.eval(`__derby.active()`);
  await holdKeys(cdp, ['ArrowRight'], 700);
  const a1 = await cdp.eval(`__derby.active()`);
  check('ArrowRight moves active player right', a1.x > a0.x + 40, `x ${a0.x.toFixed(0)} -> ${a1.x.toFixed(0)}`);
  const b0 = await cdp.eval(`__derby.active()`);
  await holdKeys(cdp, ['ArrowUp'], 500);
  const b1 = await cdp.eval(`__derby.active()`);
  check('ArrowUp moves active player up', b1.y < b0.y - 25, `y ${b0.y.toFixed(0)} -> ${b1.y.toFixed(0)}`);

  // Sprint drains stamina — measure the SAME player before/after (the
  // active player can change hands mid-sprint if a tackle lands).
  const sprinterNum = await cdp.eval(`__derby.active().num`);
  const s0 = await cdp.eval(`__derby.world.teams.home.find(p=>p.num===${sprinterNum}).stamina`);
  // Hold long enough that the drain shows even if the VM runs frames slowly.
  await holdKeys(cdp, ['ShiftLeft', 'ArrowLeft'], 2500);
  const s1 = await cdp.eval(`__derby.world.teams.home.find(p=>p.num===${sprinterNum}).stamina`);
  check('sprint drains stamina', s1 < s0 - 15, `stamina ${s0.toFixed(0)} -> ${s1.toFixed(0)}`);

  // Pass: give the ball to the active player (setup), then real Space.
  await cdp.eval(`__derby.api.giveBall(__derby.active().num)`);
  const ownerBefore = await cdp.eval(`__derby.ball().owner`);
  await key(cdp, 'Space');
  await sleep(60);
  const ballMid = await cdp.eval(`__derby.ball()`);
  check('Space pass: ball leaves owner and travels', ballMid.owner === null && ballMid.speed > 200,
    `owner=${ballMid.owner} speed=${ballMid.speed.toFixed(0)}`);
  // The receiver traps the pass within ~400ms, but may then be tackled in
  // open play — so poll from the kick: a pass counts when a GRD player owns
  // the ball at any point in the first second after the kick.
  let arrivedOwner = null;
  for (let i = 0; i < 10; i++) {
    await sleep(100);
    const o = await cdp.eval(`__derby.ball().owner`);
    if (o) { arrivedOwner = o; break; }
  }
  check('pass arrives at a teammate', arrivedOwner !== null && arrivedOwner.startsWith('GRD'),
    `owner=${arrivedOwner}`);

  // Shoot: give ball to FW, teleport FW near the right goal (setup), real Enter.
  await cdp.eval(`__derby.api.giveBall(5); __derby.world.active.x = 860; __derby.world.active.y = 388; __derby.world.ball.x = 876; __derby.world.ball.y = 388;`);
  await key(cdp, 'Enter');
  await sleep(60);
  const shotBall = await cdp.eval(`__derby.ball()`);
  check('Enter shoot: ball rockets toward goal', shotBall.speed > 550 && shotBall.owner === null,
    `speed=${shotBall.speed.toFixed(0)}`);
  await waitForState('goal', 4000);
  const score = await cdp.eval(`__derby.score()`);
  const stateAfterShot = await cdp.eval(`__derby.state()`);
  check('shot scores a real goal (goal detection works)', score[0] === 1 && stateAfterShot === 'goal',
    `score=${score} state=${stateAfterShot}`);
  check('kickoff resumes play after goal', await waitForState('play', 8000));

  // Pause / resume with real keys.
  await key(cdp, 'KeyP');
  check('P pauses', await waitForState('paused', 3000));
  const clockPaused = await cdp.eval(`__derby.clock()`);
  await sleep(700);
  const clockPaused2 = await cdp.eval(`__derby.clock()`);
  check('clock frozen while paused', Math.abs(clockPaused - clockPaused2) < 0.01, `clock ${clockPaused.toFixed(1)} vs ${clockPaused2.toFixed(1)}`);
  await key(cdp, 'KeyP');
  check('P resumes', await waitForState('play', 3000));

  // Full-time: run the clock out, then restart with R.
  await cdp.eval(`__derby.api.setClock(2)`);
  check('clock reaching 0 shows full-time', await waitForState('fulltime', 10000));
  const ftScore = await cdp.eval(`__derby.score()`);
  check('full-time keeps final score', ftScore[0] === 1, `score=${ftScore}`);
  await key(cdp, 'KeyR');
  await sleep(300);
  check('R restarts a fresh match', (await cdp.eval(`__derby.state()`)) === 'play'
    && (await cdp.eval(`__derby.score()`))[0] === 0
    && (await cdp.eval(`__derby.clock()`)) > 115);

  // Console / page errors collected during the run.
  for (const ev of cdp.events) {
    if (ev.method === 'Runtime.exceptionThrown') consoleErrors.push(JSON.stringify(ev.params.exceptionDetails).slice(0, 300));
    if (ev.method === 'Runtime.consoleAPICalled' && ev.params.type === 'error') consoleErrors.push(ev.params.args.map((a) => a.value || a.description || '').join(' ').slice(0, 300));
    if (ev.method === 'Log.entryAdded' && ev.params.entry.level === 'error') consoleErrors.push(ev.params.entry.text.slice(0, 300));
  }
  check('no console/page errors during play', consoleErrors.length === 0, consoleErrors.join(' | ') || 'clean');
  // Sanity: AI moves (opponents are not statues).
  const aiMoved = await cdp.eval(`__derby.world.teams.away.some(p => Math.abs(p.x - p.homeX) > 15 || Math.abs(p.y - p.homeY) > 15)`);
  check('AI players move off their spots', aiMoved === true);

  chrome.kill();
  console.log(failures === 0 ? '\nALL TESTS PASSED' : `\n${failures} TEST(S) FAILED`);
  process.exit(failures === 0 ? 0 : 1);
}

async function runShots() {
  const chrome = await launchChrome();
  const cdp = await connect();
  await cdp.call('Page.enable');
  await cdp.call('Runtime.enable');
  // Force a true 1024x720 viewport: headless --window-size alone yields a
  // shorter viewport here, which would crop the pitch and the stamina bar.
  await cdp.call('Emulation.setDeviceMetricsOverride', { width: 1024, height: 720, deviceScaleFactor: 1, mobile: false });
  const waitFor = async (expr, timeoutMs = 6000) => {
    const start = Date.now();
    while (Date.now() - start < timeoutMs) {
      try { if (await cdp.eval(expr)) return true; } catch { /* page still loading */ }
      await sleep(100);
    }
    return false;
  };
  const shots = [
    { file: '1-cover.jpg', url: `${BASE}/?shot=play`, ready: `__derby && __derby.world.match.banner === null && __derby.state() === 'play'`, wait: 300 },
    { file: '2-goal.jpg', url: `${BASE}/?shot=goal`, ready: `__derby && __derby.state() === 'goal'`, wait: 900 },
    { file: '3-pass.jpg', url: `${BASE}/?shot=pass`, ready: `__derby && __derby.ball().owner === null && __derby.ball().speed > 100`, wait: 250 },
    { file: '4-fulltime.jpg', url: `${BASE}/?shot=end`, ready: `__derby && __derby.state() === 'fulltime'`, wait: 300 },
  ];
  for (const s of shots) {
    await cdp.call('Page.navigate', { url: s.url });
    await waitFor(s.ready);
    await sleep(s.wait);
    const shot = await cdp.call('Page.captureScreenshot', { format: 'jpeg', quality: 82 });
    writeFileSync(`${SHOTS}/${s.file}`, Buffer.from(shot.data, 'base64'));
    console.log('saved', s.file);
  }
  chrome.kill();
  console.log('shots done');
}

const mode = process.argv[2] || 'test';
if (mode === 'shots') await runShots();
else await runTests();
