// main.js — bootstrap + game loop for Derby Senja. Owns the world object and
// the state machine (title → play → goal → full-time, plus pause), goal
// detection, player actions (pass / shoot), and the debug hooks the
// play-tests drive. The world is never stepped on the title screen.

import { createInput } from './input.js';
import { createAudio } from './audio.js';
import {
  PITCH, GOAL_MOUTH, createCrowd, drawCrowd, getStaticLayer,
  goalMouthRange, pitchCenter,
} from './pitch.js';
import { createBall, updateBall, drawBall, ballSpeed } from './ball.js';
import {
  HOME, AWAY, createTeams, updatePlayers, resetPositions, drawPlayers,
  shootAtGoal, passTo, mostOpenTeammate, teamOf,
} from './players.js';
import { createMatch, startMatch, onGoal, updateMatch, MATCH_SECONDS } from './match.js';
import {
  drawScoreboard, drawStamina, drawBanner, drawTitle, drawPause,
  drawFulltime, drawParticles,
} from './hud.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

const world = {
  canvas, ctx,
  input: createInput(canvas),
  audio: createAudio(),
  teams: createTeams(),
  ball: createBall(pitchCenter().x, pitchCenter().y),
  match: createMatch(),
  active: null,
  crowd: createCrowd(),
  crowdExcitement: 0,
  particles: [],
  events: [],
  time: 0,
  switchTimer: 0,
  stealCooldown: 0,
  passHint: null,
};
world.active = world.teams.home.find((p) => p.role === 'FW');
resetPositions(world, 'home');
world.match.state = 'title';

function bestPassReceiver() {
  const active = world.active;
  if (!active || world.ball.owner !== active) return null;
  // Prefer the most open teammate in the direction we are facing / moving.
  // The keeper is never a pass target — passes go upfield to outfield mates.
  const mv = world.input.moveVector();
  const mates = world.teams.home.filter((m) => m !== active && m.role !== 'GK');
  let best = null, bs = -Infinity;
  for (const m of mates) {
    const dx = m.x - active.x, dy = m.y - active.y;
    const d = Math.hypot(dx, dy) || 1;
    const align = (dx / d) * (mv.x || active.facing.x) + (dy / d) * (mv.y || active.facing.y);
    let nearestOpp = Infinity;
    for (const o of world.teams.away) {
      nearestOpp = Math.min(nearestOpp, Math.hypot(m.x - o.x, m.y - o.y));
    }
    const score = align * 120 + nearestOpp + (m.x - active.x) * 0.3;
    if (score > bs) { bs = score; best = m; }
  }
  return best;
}

function doPass(receiver) {
  const active = world.active;
  if (!active || world.ball.owner !== active) return false;
  const target = receiver || bestPassReceiver();
  if (!target) return false;
  passTo(world, active, target);
  return true;
}

function doShoot() {
  const active = world.active;
  if (!active || world.ball.owner !== active) return false;
  shootAtGoal(world, active);
  return true;
}

function handleActions() {
  const input = world.input;
  const m = world.match;
  if (input.pressed('KeyM')) world.audio.toggleMute();
  if (m.state === 'title') {
    if (input.pressed('Enter') || input.mouse.clicked) {
      world.audio.unlock();
      world.audio.click();
      startMatch(world);
    }
    return;
  }
  if (m.state === 'fulltime') {
    if (input.pressed('KeyR') || input.pressed('Enter') || input.mouse.clicked) {
      world.audio.click();
      startMatch(world);
    }
    return;
  }
  if (input.pressed('KeyP') || input.pressed('Escape')) {
    if (m.state === 'play') { m.prevState = 'play'; m.state = 'paused'; }
    else if (m.state === 'paused') { m.state = 'play'; }
    return;
  }
  if (m.state === 'paused') {
    if (input.pressed('KeyR')) startMatch(world);
    return;
  }
  if (m.state !== 'play') return;
  if (input.pressed('KeyR')) { startMatch(world); return; }
  if (input.pressed('Space') || input.pressed('KeyX')) doPass(null);
  if (input.pressed('Enter') || input.pressed('KeyJ')) doShoot();
  if (input.mouse.clicked) {
    // Click a teammate to pass to them; otherwise the click is ignored.
    let target = null, bd = 30;
    for (const mate of world.teams.home) {
      if (mate === world.active) continue;
      const d = Math.hypot(mate.x - input.mouse.clickX, mate.y - input.mouse.clickY);
      if (d < bd) { bd = d; target = mate; }
    }
    if (target) doPass(target);
  }
}

function checkGoal() {
  const m = world.match;
  if (m.state !== 'play') return;
  const ball = world.ball;
  const { top, bottom } = goalMouthRange();
  const inMouth = ball.y > top && ball.y < bottom;
  if (!inMouth) return;
  if (ball.x < PITCH.x - 2) onGoal(world, 'away'); // Elang score in Garuda's goal
  else if (ball.x > PITCH.x + PITCH.w + 2) onGoal(world, 'home');
}

function updateParticles(dt) {
  for (const pt of world.particles) {
    pt.x += pt.vx * dt;
    pt.y += pt.vy * dt;
    pt.vy += 420 * dt;
    pt.life -= dt;
  }
  world.particles = world.particles.filter((pt) => pt.life > 0);
}

function update(dt) {
  const m = world.match;
  handleActions();
  if (m.state === 'play') {
    updatePlayers(world, dt, world.time);
    updateBall(world.ball, dt);
    checkGoal();
    updateMatch(world, dt);
    world.passHint = bestPassReceiver();
  } else if (m.state === 'goal') {
    updateBall(world.ball, dt);
    updateMatch(world, dt);
  }
  updateParticles(dt);
  world.crowdExcitement *= Math.exp(-0.45 * dt);
  if (world.events.length > 200) world.events.splice(0, world.events.length - 200);
}

function render() {
  const m = world.match;
  ctx.drawImage(getStaticLayer(canvas.width, canvas.height), 0, 0);
  drawCrowd(ctx, world.crowd, world.time, world.crowdExcitement);
  drawPlayers(ctx, world);
  drawBall(ctx, world.ball);
  drawParticles(ctx, world.particles);
  drawScoreboard(ctx, world);
  drawStamina(ctx, world);
  drawBanner(ctx, world);
  if (m.state === 'title') drawTitle(ctx, world);
  else if (m.state === 'paused') drawPause(ctx, world);
  else if (m.state === 'fulltime') drawFulltime(ctx, world);
}

let last = performance.now();
function loop(now) {
  const dt = Math.min(0.033, Math.max(0.001, (now - last) / 1000));
  last = now;
  world.time += dt;
  try {
    update(dt);
  } catch (err) {
    console.error('update error', err);
  }
  render();
  world.input.endFrame();
  requestAnimationFrame(loop);
}
requestAnimationFrame(loop);

// ---- debug / test hooks (also drive the ?shot= screenshot staging) ----
function apiStart() { startMatch(world); }
function apiGoal(team) {
  if (world.match.state !== 'play') apiStart();
  onGoal(world, team || 'home');
}
function applyShot(shot) {
  if (shot === 'play') {
    apiStart();
    world.match.scoreHome = 1;
    world.match.clock = 74;
  } else if (shot === 'pass') {
    apiStart();
    world.match.scoreHome = 1;
    world.match.scoreAway = 1;
    world.match.clock = 61;
    // Put the ball with the active forward and play a pass immediately.
    const fw = world.teams.home.find((p) => p.role === 'FW');
    world.ball.owner = fw;
    world.active = fw;
    doPass(null);
    // Clear the kick-off banner so the travelling ball is the picture.
    world.match.banner = null;
  } else if (shot === 'goal') {
    apiStart();
    world.match.scoreHome = 1;
    world.match.clock = 52;
    apiGoal('home');
  } else if (shot === 'end') {
    apiStart();
    world.match.scoreHome = 3;
    world.match.scoreAway = 2;
    world.match.clock = 0.5;
  }
}
const params = new URLSearchParams(location.search);
if (params.get('shot')) applyShot(params.get('shot'));

window.__derby = {
  world,
  state: () => world.match.state,
  score: () => [world.match.scoreHome, world.match.scoreAway],
  clock: () => world.match.clock,
  ball: () => ({
    x: world.ball.x, y: world.ball.y, z: world.ball.z,
    speed: ballSpeed(world.ball),
    owner: world.ball.owner ? `${world.ball.owner.team.short}#${world.ball.owner.num}` : null,
  }),
  active: () => world.active ? { num: world.active.num, x: world.active.x, y: world.active.y, stamina: world.active.stamina } : null,
  events: () => world.events.slice(-20),
  api: {
    start: apiStart,
    goal: apiGoal,
    pass: () => doPass(null),
    shoot: doShoot,
    setClock: (s) => { world.match.clock = s; },
    setScore: (h, a) => { world.match.scoreHome = h; world.match.scoreAway = a; },
    placeBall: (x, y) => {
      world.ball.owner = null;
      world.ball.x = x; world.ball.y = y;
      world.ball.vx = 0; world.ball.vy = 0; world.ball.vz = 0;
    },
    giveBall: (num) => {
      const p = world.teams.home.find((q) => q.num === num) || world.active;
      world.ball.owner = p;
      world.active = p;
      world.ball.vx = 0; world.ball.vy = 0;
      return p.num;
    },
    kickoff: (team) => resetPositions(world, team || 'home'),
  },
};
