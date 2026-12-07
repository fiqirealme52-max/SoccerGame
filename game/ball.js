// ball.js — ball physics for Derby Senja: rolling friction, wall bounces, net
// catch, spin, and the little hop ("rise") a shot gets, drawn with its shadow.

import { PITCH, GOAL_DEPTH, goalMouthRange } from './pitch.js';

export function createBall(x, y) {
  return {
    x, y, z: 0,           // z = height above the grass (visual rise on shots)
    vx: 0, vy: 0, vz: 0,
    rot: 0,
    owner: null,         // player object dribbling it, or null when loose
    passTarget: null,    // intended receiver while a pass travels
    r: 7,
  };
}

export function kickBall(ball, tx, ty, speed, rise) {
  const dx = tx - ball.x;
  const dy = ty - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  ball.owner = null;
  ball.passTarget = null;
  ball.vx = (dx / d) * speed;
  ball.vy = (dy / d) * speed;
  ball.vz = rise || 0;
}

export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

export function updateBall(ball, dt) {
  if (ball.owner) {
    // Dribble: ride just ahead of the owner's facing direction.
    const o = ball.owner;
    const fx = o.facing.x, fy = o.facing.y;
    ball.x = o.x + fx * 16;
    ball.y = o.y + fy * 16;
    ball.vx = o.vx;
    ball.vy = o.vy;
    ball.z = 0;
    ball.rot += Math.hypot(o.vx, o.vy) * dt * 0.02;
    return;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  // Height: rise then fall back to the grass.
  if (ball.z > 0 || ball.vz !== 0) {
    ball.z += ball.vz * dt;
    ball.vz -= 520 * dt;
    if (ball.z <= 0) { ball.z = 0; ball.vz = 0; }
  }
  // Rolling friction.
  const damp = Math.exp(-1.5 * dt);
  ball.vx *= damp;
  ball.vy *= damp;
  if (Math.hypot(ball.vx, ball.vy) < 4) { ball.vx = 0; ball.vy = 0; }
  ball.rot += Math.hypot(ball.vx, ball.vy) * dt * 0.02;

  const { top, bottom } = goalMouthRange();
  const inMouth = ball.y > top + 2 && ball.y < bottom - 2;
  // Top / bottom touchlines: bounce.
  if (ball.y < PITCH.y + ball.r) { ball.y = PITCH.y + ball.r; ball.vy = Math.abs(ball.vy) * 0.55; }
  if (ball.y > PITCH.y + PITCH.h - ball.r) { ball.y = PITCH.y + PITCH.h - ball.r; ball.vy = -Math.abs(ball.vy) * 0.55; }
  // Goal lines: bounce unless the ball is inside the mouth (then it is a
  // goal — main.js detects the crossing; here we let it run into the net).
  if (ball.x < PITCH.x + ball.r && !inMouth) { ball.x = PITCH.x + ball.r; ball.vx = Math.abs(ball.vx) * 0.55; }
  if (ball.x > PITCH.x + PITCH.w - ball.r && !inMouth) { ball.x = PITCH.x + PITCH.w - ball.r; ball.vx = -Math.abs(ball.vx) * 0.55; }
  // Inside the net: kill the pace so the ball drops dead like a real net catch.
  const inLeftNet = ball.x < PITCH.x && ball.x > PITCH.x - GOAL_DEPTH - 4;
  const inRightNet = ball.x > PITCH.x + PITCH.w && ball.x < PITCH.x + PITCH.w + GOAL_DEPTH + 4;
  if ((inLeftNet || inRightNet) && inMouth) {
    ball.vx *= Math.exp(-6 * dt);
    ball.vy *= Math.exp(-6 * dt);
    if (ball.x < PITCH.x - GOAL_DEPTH + 2) ball.x = PITCH.x - GOAL_DEPTH + 2;
    if (ball.x > PITCH.x + PITCH.w + GOAL_DEPTH - 2) ball.x = PITCH.x + PITCH.w + GOAL_DEPTH - 2;
  }
}

export function drawBall(ctx, ball) {
  // Shadow stays on the grass; the ball lifts with z.
  const scale = 1 + ball.z * 0.004;
  ctx.fillStyle = 'rgba(0,0,0,0.35)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 3, 9, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - ball.z;
  ctx.save();
  ctx.translate(ball.x, by);
  ctx.scale(scale, scale);
  ctx.fillStyle = '#f8f9fa';
  ctx.beginPath();
  ctx.arc(0, 0, ball.r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222';
  ctx.lineWidth = 1.2;
  ctx.stroke();
  // Dark patches that rotate as the ball rolls, so it reads at speed.
  ctx.fillStyle = '#222';
  ctx.rotate(ball.rot);
  for (let i = 0; i < 3; i++) {
    ctx.rotate((Math.PI * 2) / 3);
    ctx.beginPath();
    ctx.arc(4.4, 0, 2.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}
