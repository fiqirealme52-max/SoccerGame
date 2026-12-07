// players.js — the two teams of five, their movement, stamina, AI (pressing,
// marking, runs, shooting, goalkeeper dives) and tackling. Garuda Senja
// (red/gold, player team, attacks right) vs Elang Malam (navy/white, AI).

import { PITCH, pitchCenter, goalCenter, goalMouthRange } from './pitch.js';
import { ballSpeed } from './ball.js';

export const HOME = {
  name: 'Garuda Senja', short: 'GRD',
  shirt: '#d90429', trim: '#ffd166', shorts: '#8d0801', skin: '#e8b98a',
  gkShirt: '#ffb703', gkTrim: '#22223b',
};
export const AWAY = {
  name: 'Elang Malam', short: 'ELG',
  shirt: '#1d3557', trim: '#f1faee', shorts: '#14213d', skin: '#c98d5f',
  gkShirt: '#2ec4b6', gkTrim: '#ffffff',
};

const BASE_SPEED = 172;
const SPRINT_SPEED = 252;
const CARRIER_SPEED = 152;

function makePlayer(team, num, role, x, y) {
  return {
    team, num, role,
    x, y, homeX: x, homeY: y,
    vx: 0, vy: 0,
    facing: { x: team === HOME ? 1 : -1, y: 0 },
    stamina: 100, sprintLock: false,
    pressTimer: 0,
    aiTimer: Math.random() * 0.15,
    target: { x, y },
    decideAt: 0,
    r: role === 'GK' ? 14 : 13,
  };
}

export function createTeams() {
  const c = pitchCenter();
  const home = [
    makePlayer(HOME, 1, 'GK', PITCH.x + 52, c.y),
    makePlayer(HOME, 2, 'DF', PITCH.x + 235, c.y - 138),
    makePlayer(HOME, 3, 'DF', PITCH.x + 235, c.y + 138),
    makePlayer(HOME, 4, 'MF', PITCH.x + 395, c.y),
    makePlayer(HOME, 5, 'FW', PITCH.x + 470, c.y - 34),
  ];
  const away = home.map((p) => {
    const q = makePlayer(AWAY, p.num === 1 ? 1 : p.num + 5, p.role, PITCH.x + PITCH.w - (p.x - PITCH.x), p.y);
    return q;
  });
  return { home, away };
}

export function allPlayers(world) {
  return [...world.teams.home, ...world.teams.away];
}

export function teamOf(world, player) {
  return world.teams.home.includes(player) ? 'home' : 'away';
}

export function opponentsOf(world, player) {
  return teamOf(world, player) === 'home' ? world.teams.away : world.teams.home;
}

export function teammatesOf(world, player) {
  return teamOf(world, player) === 'home' ? world.teams.home : world.teams.away;
}

function clampToPitch(p) {
  const m = 14;
  p.x = Math.max(PITCH.x + m, Math.min(PITCH.x + PITCH.w - m, p.x));
  p.y = Math.max(PITCH.y + m, Math.min(PITCH.y + PITCH.h - m, p.y));
}

function moveToward(p, tx, ty, speed, dt) {
  const dx = tx - p.x, dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) { p.vx *= 0.8; p.vy *= 0.8; return; }
  const s = Math.min(speed, d / Math.max(dt, 0.001));
  p.vx = (dx / d) * s;
  p.vy = (dy / d) * s;
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.facing = { x: dx / d, y: dy / d };
}

// Stamina: sprinting drains, recovering refills; hitting 0 locks sprint out
// until stamina is back to 25, so sprint is a decision, not a toggle.
function updateStamina(p, sprinting, dt) {
  if (sprinting && !p.sprintLock) {
    p.stamina -= 30 * dt;
    if (p.stamina <= 0) { p.stamina = 0; p.sprintLock = true; }
  } else {
    p.stamina += 16 * dt;
    if (p.stamina >= 100) p.stamina = 100;
    if (p.sprintLock && p.stamina >= 25) p.sprintLock = false;
  }
}

function nearestOpponentToBall(world, team) {
  const opps = team === 'home' ? world.teams.away : world.teams.home;
  let best = null, bd = Infinity;
  for (const o of opps) {
    const d = Math.hypot(o.x - world.ball.x, o.y - world.ball.y);
    if (d < bd) { bd = d; best = o; }
  }
  return { player: best, dist: bd };
}

function mostOpenTeammate(world, carrier) {
  // Outfield teammates only — passing back to the keeper is a last resort.
  const mates = teammatesOf(world, carrier).filter((m) => m !== carrier && m.role !== 'GK');
  const pool = mates.length > 0 ? mates : teammatesOf(world, carrier).filter((m) => m !== carrier);
  let best = null, bs = -Infinity;
  for (const m of pool) {
    const nearest = nearestOpponentToBall(world, teamOf(world, m) === 'home' ? 'away' : 'home');
    const oppDist = Math.hypot(m.x - nearest.player.x, m.y - nearest.player.y);
    const forward = teamOf(world, carrier) === 'home'
      ? (m.x - carrier.x) : (carrier.x - m.x);
    const score = oppDist + forward * 0.6;
    if (score > bs) { bs = score; best = m; }
  }
  return best;
}

function shootAtGoal(world, shooter) {
  const side = teamOf(world, shooter) === 'home' ? 'right' : 'left';
  const goal = goalCenter(side);
  const { top, bottom } = goalMouthRange();
  // Aim at the far corner from the goalkeeper; long-range shots are less
  // accurate, so shaping a move close to goal beats speculative shooting.
  const gk = (teamOf(world, shooter) === 'home' ? world.teams.away : world.teams.home)[0];
  const dist = Math.hypot(goal.x - shooter.x, goal.y - shooter.y);
  const aimY = (gk.y > goal.y ? top + 26 : bottom - 26) + (Math.random() - 0.5) * dist * 0.16;
  const power = 720 + Math.min(140, dist * 0.25);
  world.ball.owner = null;
  world.ball.passTarget = null;
  const dx = goal.x - shooter.x, dy = aimY - shooter.y;
  const d = Math.hypot(dx, dy) || 1;
  world.ball.vx = (dx / d) * power;
  world.ball.vy = (dy / d) * power;
  world.ball.vz = 200 + Math.random() * 90; // the shot rises
  world.audio.kick();
  world.events.push({ type: 'shot', by: shooter });
}

function passTo(world, passer, receiver) {
  const lead = 14;
  const tx = receiver.x + receiver.vx * 0.12 + (receiver.x - passer.x > 0 ? lead : -lead) * 0.3;
  const ty = receiver.y + receiver.vy * 0.12;
  const dx = tx - world.ball.x, dy = ty - world.ball.y;
  const d = Math.hypot(dx, dy) || 1;
  world.ball.owner = null;
  world.ball.passTarget = receiver;
  world.ball.vx = (dx / d) * 640;
  world.ball.vy = (dy / d) * 640;
  world.ball.vz = 40;
  world.audio.pass();
  world.events.push({ type: 'pass', by: passer, to: receiver });
}

// ---- AI decision-making (re-evaluated a few times a second) ----

function decideAI(world, p, now) {
  const ball = world.ball;
  // Intended receiver of a pass in flight: run to meet the ball at the
  // intercept point instead of chasing it from behind.
  if (ball.passTarget === p) {
    const speed = Math.max(200, Math.hypot(ball.vx, ball.vy));
    const t = Math.min(0.6, Math.hypot(ball.x - p.x, ball.y - p.y) / speed);
    p.target = { x: ball.x + ball.vx * t, y: ball.y + ball.vy * t };
    p.aiSpeed = SPRINT_SPEED - 12;
    p.aiSprinting = p.stamina > 25;
    return;
  }
  const myTeam = teamOf(world, p);
  const weHaveIt = ball.owner && teamOf(world, ball.owner) === myTeam;
  const iHaveIt = ball.owner === p;
  const c = pitchCenter();
  const attackGoal = goalCenter(myTeam === 'home' ? 'right' : 'left');
  const defendGoal = goalCenter(myTeam === 'home' ? 'left' : 'right');
  const dir = myTeam === 'home' ? 1 : -1;

  if (p.role === 'GK') {
    // Track the ball laterally, stay near the line; burst out to smother.
    const ballThreat = Math.abs(ball.vx) > 350 && ((dir === 1 && ball.vx < 0) || (dir === -1 && ball.vx > 0));
    const gx = defendGoal.x + (myTeam === 'home' ? 34 : -34);
    let ty = ball.y;
    ty = Math.max(c.y - 62, Math.min(c.y + 62, ty));
    if (ballThreat && Math.abs(ball.x - defendGoal.x) < 330) {
      p.target = { x: ball.x + (myTeam === 'home' ? 10 : -10), y: ball.y };
      p.aiSpeed = 360; // the dive
    } else {
      p.target = { x: gx, y: ty };
      p.aiSpeed = 200;
    }
    return;
  }

  if (iHaveIt) {
    // Dribble at goal; shoot in range; pass if a defender closes in.
    const distGoal = Math.hypot(attackGoal.x - p.x, attackGoal.y - p.y);
    const presser = nearestOpponentToBall(world, myTeam === 'home' ? 'away' : 'home');
    if (distGoal < 300 && Math.abs(p.y - c.y) < 190) {
      shootAtGoal(world, p);
      return;
    }
    if (presser.dist < 60) {
      const mate = mostOpenTeammate(world, p);
      if (mate) { passTo(world, p, mate); return; }
    }
    // Steer at goal, bending around the nearest defender.
    let tx = attackGoal.x, ty = attackGoal.y + (p.y > c.y ? -30 : 30);
    if (presser.player) {
      const ddx = p.x - presser.player.x, ddy = p.y - presser.player.y;
      const dd = Math.hypot(ddx, ddy) || 1;
      if (dd < 90) { tx += (ddx / dd) * 70; ty += (ddy / dd) * 70; }
    }
    p.target = { x: tx, y: ty };
    p.aiSpeed = CARRIER_SPEED + 12;
    return;
  }

  if (weHaveIt) {
    // Support runs: spread out and push up-field, away from the carrier.
    const shift = dir * 150;
    p.target = {
      x: Math.max(PITCH.x + 60, Math.min(PITCH.x + PITCH.w - 60, p.homeX + shift + (p.num % 2 === 0 ? -40 : 40))),
      y: Math.max(PITCH.y + 50, Math.min(PITCH.y + PITCH.h - 50, p.homeY + (p.num % 2 === 0 ? -70 : 70) * 0.5)),
    };
    p.aiSpeed = BASE_SPEED * 0.9;
    return;
  }

  // Defending: closest outfield presses the carrier, next marks goal-side,
  // the rest drop into a compact shape shifted toward the ball.
  const mates = teammatesOf(world, p).filter((m) => m.role !== 'GK');
  const sorted = [...mates].sort((a, b) =>
    Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y));
  const rank = sorted.indexOf(p);
  if (rank === 0) {
    const distBall = Math.hypot(ball.x - p.x, ball.y - p.y);
    if (distBall > 380) {
      // Too far to press — hold shape, drift toward the ball's side.
      p.target = { x: (p.homeX + ball.x) / 2, y: (p.homeY + ball.y) / 2 };
      p.aiSpeed = BASE_SPEED * 0.9;
      p.aiSprinting = false;
    } else {
      p.target = { x: ball.x, y: ball.y };
      p.aiSpeed = p.stamina > 25 ? SPRINT_SPEED - 12 : BASE_SPEED;
      p.aiSprinting = p.stamina > 25;
    }
  } else if (rank === 1 && ball.owner) {
    // Mark goal-side of the nearest opponent.
    const foe = [...opponentsOf(world, p)].sort((a, b) =>
      Math.hypot(a.x - ball.x, a.y - ball.y) - Math.hypot(b.x - ball.x, b.y - ball.y))[0];
    if (foe) {
      p.target = { x: foe.x + (defendGoal.x - foe.x) * 0.18, y: foe.y + (defendGoal.y - foe.y) * 0.18 };
    } else {
      p.target = { x: p.homeX, y: p.homeY };
    }
    p.aiSpeed = BASE_SPEED;
    p.aiSprinting = false;
  } else {
    const bx = (ball.x - c.x) * 0.35;
    p.target = {
      x: Math.max(PITCH.x + 60, Math.min(PITCH.x + PITCH.w - 60, p.homeX + bx)),
      y: p.homeY,
    };
    p.aiSpeed = BASE_SPEED * 0.85;
    p.aiSprinting = false;
  }
}

export function updatePlayers(world, dt, now) {
  const ball = world.ball;
  const active = world.active;

  // Auto-switch: the controlled player is the owner when we have it, else the
  // home player nearest the ball (re-checked on a short timer so the switch
  // does not flicker every frame).
  if (world.switchTimer <= 0) {
    world.switchTimer = 0.4;
    if (ball.owner && teamOf(world, ball.owner) === 'home') {
      world.active = ball.owner;
    } else if (!ball.owner || teamOf(world, ball.owner) === 'away') {
      let best = world.teams.home[1], bd = Infinity;
      for (const p of world.teams.home) {
        if (p.role === 'GK') continue;
        const d = Math.hypot(p.x - ball.x, p.y - ball.y);
        if (d < bd) { bd = d; best = p; }
      }
      if (best && best !== world.active && bd < Math.hypot(world.active.x - ball.x, world.active.y - ball.y) - 30) {
        world.active = best;
      }
    }
  } else {
    world.switchTimer -= dt;
  }

  for (const p of allPlayers(world)) {
    const isActive = p === world.active;
    const isAI = !(isActive && teamOf(world, p) === 'home');
    if (isActive) {
      // Player-controlled: direct movement, sprint on Shift.
      const mv = world.input.moveVector();
      const wantSprint = world.input.sprinting() && (mv.x !== 0 || mv.y !== 0);
      const sprinting = wantSprint && !p.sprintLock && p.stamina > 0;
      const speed = sprinting ? SPRINT_SPEED : (ball.owner === p ? CARRIER_SPEED : BASE_SPEED);
      p.vx = mv.x * speed;
      p.vy = mv.y * speed;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (mv.x !== 0 || mv.y !== 0) p.facing = { x: mv.x, y: mv.y };
      updateStamina(p, sprinting, dt);
    } else {
      if (now - p.decideAt > 0.12) {
        p.decideAt = now;
        decideAI(world, p, now);
      }
      const speed = p.aiSpeed || BASE_SPEED;
      moveToward(p, p.target.x, p.target.y, speed, dt);
      updateStamina(p, !!p.aiSprinting, dt);
    }
    clampToPitch(p);
  }

  // Tackling / pressing: a defender glued to the carrier for a beat wins it.
  if (ball.owner && world.stealCooldown <= 0) {
    const carrier = ball.owner;
    for (const opp of opponentsOf(world, carrier)) {
      const d = Math.hypot(opp.x - ball.x, opp.y - ball.y);
      if (d < 17) {
        opp.pressTimer += dt;
        if (opp.pressTimer > 0.35) {
          opp.pressTimer = 0;
          ball.owner = null;
          ball.passTarget = null;
          const a = Math.atan2(opp.y - carrier.y, opp.x - carrier.x);
          ball.vx = Math.cos(a) * 150 + opp.vx * 0.4;
          ball.vy = Math.sin(a) * 150 + opp.vy * 0.4;
          ball.vz = 60;
          world.stealCooldown = 0.8;
          world.events.push({ type: 'tackle', by: opp });
          break;
        }
      } else {
        opp.pressTimer = Math.max(0, opp.pressTimer - dt * 2);
      }
    }
  } else {
    world.stealCooldown -= dt;
  }

  // Loose-ball pickup: the intended receiver traps it first; anyone else can
  // win a slow ball, a fast ball only deflects off a body.
  if (!ball.owner) {
    const speed = ballSpeed(ball);
    let taker = null;
    if (ball.passTarget) {
      const d = Math.hypot(ball.passTarget.x - ball.x, ball.passTarget.y - ball.y);
      if (d < 34) taker = ball.passTarget;
    }
    if (!taker && speed < 400) {
      let bd = 20;
      for (const p of allPlayers(world)) {
        const d = Math.hypot(p.x - ball.x, p.y - ball.y);
        if (d < bd) { bd = d; taker = p; }
      }
    }
    if (taker) {
      ball.owner = taker;
      ball.passTarget = null;
      ball.vx = 0; ball.vy = 0; ball.vz = 0;
      if (teamOf(world, taker) === 'home') world.active = taker;
    } else if (speed >= 400) {
      // Goalkeeper save: a keeper close to a fast ball smothers it.
      for (const p of allPlayers(world)) {
        if (p.role !== 'GK') continue;
        const d = Math.hypot(p.x - ball.x, p.y - ball.y);
        if (d < 34 && ball.z < 26) {
          ball.vx = -ball.vx * 0.4 + (Math.random() - 0.5) * 160;
          ball.vy = -ball.vy * 0.4 + (Math.random() - 0.5) * 220;
          ball.vz = 200;
          ball.passTarget = null;
          world.events.push({ type: 'save', by: p });
          world.audio.bounce();
          break;
        }
      }
    }
  }
}

export function resetPositions(world, kickoffTeam) {
  const { home, away } = world.teams;
  const c = pitchCenter();
  for (const p of [...home, ...away]) {
    p.x = p.homeX; p.y = p.homeY;
    p.vx = 0; p.vy = 0;
    p.stamina = 100; p.sprintLock = false;
    p.pressTimer = 0;
    p.facing = { x: p.team === HOME ? 1 : -1, y: 0 };
    p.target = { x: p.homeX, y: p.homeY };
  }
  world.ball.x = c.x; world.ball.y = c.y;
  world.ball.z = 0; world.ball.vx = 0; world.ball.vy = 0; world.ball.vz = 0;
  world.ball.passTarget = null;
  const fw = (kickoffTeam === 'home' ? home : away).find((p) => p.role === 'FW');
  world.ball.owner = fw;
  fw.x = c.x - (kickoffTeam === 'home' ? 22 : -22);
  fw.y = c.y;
  world.active = home.find((p) => p.role === 'FW');
  world.switchTimer = 0;
  world.stealCooldown = 0;
}

export function drawPlayers(ctx, world) {
  const players = [...allPlayers(world)].sort((a, b) => a.y - b.y);
  for (const p of players) {
    const isActive = p === world.active;
    // Shadow.
    ctx.fillStyle = 'rgba(0,0,0,0.3)';
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 9, 12, 5, 0, 0, Math.PI * 2);
    ctx.fill();
    // Active-player ring + marker.
    if (isActive) {
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r + 5, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#ffffff';
      const bob = Math.sin(world.time * 5) * 2;
      ctx.beginPath();
      ctx.moveTo(p.x, p.y - p.r - 16 + bob);
      ctx.lineTo(p.x - 6, p.y - p.r - 24 + bob);
      ctx.lineTo(p.x + 6, p.y - p.r - 24 + bob);
      ctx.closePath();
      ctx.fill();
    }
    // Pass-target hint: faint ring on the best receiver while we have it.
    if (world.ball.owner === world.active && p !== world.active && teamOf(world, p) === 'home' && p === world.passHint) {
      ctx.strokeStyle = 'rgba(255,255,255,0.65)';
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r + 4, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    const kit = p.role === 'GK'
      ? { shirt: p.team.gkShirt, trim: p.team.gkTrim }
      : { shirt: p.team.shirt, trim: p.team.trim };
    // Body (jersey).
    ctx.fillStyle = kit.shirt;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = kit.trim;
    ctx.lineWidth = 2;
    ctx.stroke();
    // Head, offset toward facing so the figure reads as moving.
    ctx.fillStyle = p.team.skin;
    ctx.beginPath();
    ctx.arc(p.x + p.facing.x * 4, p.y + p.facing.y * 4 - 3, 5.5, 0, Math.PI * 2);
    ctx.fill();
    // Shirt number.
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), p.x, p.y + 5);
  }
}

export { shootAtGoal, passTo, mostOpenTeammate };
