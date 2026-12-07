// pitch.js — the dusk pitch: striped grass, white markings, goals with nets,
// floodlights, and the crowd dots in the stands that jump when a goal goes in.

export const PITCH = { x: 40, y: 100, w: 944, h: 576 };
export const GOAL_MOUTH = 150; // goal mouth height in px
export const GOAL_DEPTH = 26;

export function pitchCenter() {
  return { x: PITCH.x + PITCH.w / 2, y: PITCH.y + PITCH.h / 2 };
}
export function goalCenter(side) {
  // side: 'left' | 'right'
  const x = side === 'left' ? PITCH.x : PITCH.x + PITCH.w;
  return { x, y: PITCH.y + PITCH.h / 2 };
}
export function goalMouthRange() {
  const cy = PITCH.y + PITCH.h / 2;
  return { top: cy - GOAL_MOUTH / 2, bottom: cy + GOAL_MOUTH / 2 };
}

const CROWD_COLORS = ['#ffd166', '#ef476f', '#8ecae6', '#f8f9fa', '#ffb703', '#90be6d', '#f3722c', '#b5179e'];

export function createCrowd() {
  const dots = [];
  const band = (x0, y0, x1, y1, step) => {
    for (let y = y0; y < y1; y += step) {
      for (let x = x0; x < x1; x += step) {
        if (Math.random() < 0.22) continue; // gaps keep it organic
        dots.push({
          x: x + Math.random() * 6 - 3,
          y: y + Math.random() * 6 - 3,
          baseY: y,
          color: CROWD_COLORS[(Math.random() * CROWD_COLORS.length) | 0],
          phase: Math.random() * Math.PI * 2,
          r: 2.4 + Math.random() * 1.6,
        });
      }
    }
  };
  // Stands: bands around the pitch (top, bottom, left, right margins).
  band(8, 68, 1016, 96, 11);    // top stand
  band(8, 682, 1016, 714, 11);  // bottom stand
  band(6, 100, 34, 676, 11);    // left stand
  band(990, 100, 1018, 676, 11); // right stand
  return dots;
}

export function drawSky(ctx, w, h) {
  const g = ctx.createLinearGradient(0, 0, 0, h);
  g.addColorStop(0, '#2b1055');
  g.addColorStop(0.45, '#7597de');
  g.addColorStop(0.62, '#e08a4c');
  g.addColorStop(0.75, '#f7b267');
  g.addColorStop(1, '#1c0b2e');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, w, h);
  // Low sun glow behind the stands.
  const sun = ctx.createRadialGradient(512, 96, 4, 512, 96, 260);
  sun.addColorStop(0, 'rgba(255, 214, 130, 0.55)');
  sun.addColorStop(1, 'rgba(255, 214, 130, 0)');
  ctx.fillStyle = sun;
  ctx.fillRect(0, 0, w, h);
}

export function drawCrowd(ctx, crowd, t, excitement) {
  for (const d of crowd) {
    const jump = excitement > 0.02
      ? Math.abs(Math.sin(t * 9 + d.phase)) * 9 * excitement
      : Math.sin(t * 1.4 + d.phase) * 0.8;
    ctx.fillStyle = d.color;
    ctx.beginPath();
    ctx.arc(d.x, d.baseY - jump, d.r, 0, Math.PI * 2);
    ctx.fill();
  }
}

export function drawPitch(ctx) {
  const { x, y, w, h } = PITCH;
  // Grass with mowing stripes.
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  const stripeW = w / 12;
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 === 0 ? '#3a9e4b' : '#2f8a3e';
    ctx.fillRect(x + i * stripeW, y, stripeW + 1, h);
  }
  // Subtle vignette so the centre reads brighter.
  const vg = ctx.createRadialGradient(x + w / 2, y + h / 2, h * 0.3, x + w / 2, y + h / 2, w * 0.62);
  vg.addColorStop(0, 'rgba(255,255,255,0.05)');
  vg.addColorStop(1, 'rgba(0,0,0,0.16)');
  ctx.fillStyle = vg;
  ctx.fillRect(x, y, w, h);
  ctx.restore();

  const cx = x + w / 2;
  const cy = y + h / 2;
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.fillStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 3;
  // Touchlines.
  ctx.strokeRect(x, y, w, h);
  // Halfway line + centre circle + spot.
  ctx.beginPath();
  ctx.moveTo(cx, y);
  ctx.lineTo(cx, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(cx, cy, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty + goal boxes, spots, corner arcs — both ends.
  for (const side of [0, 1]) {
    const dir = side === 0 ? 1 : -1;
    const gx = side === 0 ? x : x + w;
    // Penalty box: 120 deep, 300 tall.
    ctx.strokeRect(Math.min(gx, gx + dir * 120), cy - 150, 120, 300);
    // Goal box: 52 deep, 170 tall.
    ctx.strokeRect(Math.min(gx, gx + dir * 52), cy - 85, 52, 170);
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(gx + dir * 84, cy, 4, 0, Math.PI * 2);
    ctx.fill();
    // Penalty arc.
    ctx.beginPath();
    ctx.arc(gx + dir * 84, cy, 62, side === 0 ? -Math.PI / 3.2 : Math.PI - Math.PI / 3.2, side === 0 ? Math.PI / 3.2 : Math.PI + Math.PI / 3.2);
    ctx.stroke();
    // Corner arcs.
    for (const cyy of [y, y + h]) {
      ctx.beginPath();
      ctx.arc(gx, cyy, 16, side === 0 ? (cyy === y ? 0 : -Math.PI / 2) : (cyy === y ? Math.PI / 2 : Math.PI), side === 0 ? (cyy === y ? Math.PI / 2 : 0) : (cyy === y ? Math.PI : Math.PI / 2));
      ctx.stroke();
    }
  }
}

export function drawGoals(ctx) {
  const { top, bottom } = goalMouthRange();
  for (const side of ['left', 'right']) {
    const gx = side === 'left' ? PITCH.x : PITCH.x + PITCH.w;
    const dir = side === 'left' ? -1 : 1;
    const nx0 = side === 'left' ? gx - GOAL_DEPTH : gx;
    // Net: translucent white grid.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(nx0, top, GOAL_DEPTH, bottom - top);
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let gy = top; gy <= bottom; gy += 12) {
      ctx.beginPath(); ctx.moveTo(nx0, gy); ctx.lineTo(nx0 + GOAL_DEPTH, gy); ctx.stroke();
    }
    for (let gxx = nx0; gxx <= nx0 + GOAL_DEPTH; gxx += 9) {
      ctx.beginPath(); ctx.moveTo(gxx, top); ctx.lineTo(gxx, bottom); ctx.stroke();
    }
    // Posts + crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 5;
    ctx.beginPath();
    ctx.moveTo(gx, top);
    ctx.lineTo(gx + dir * GOAL_DEPTH, top);
    ctx.lineTo(gx + dir * GOAL_DEPTH, bottom);
    ctx.lineTo(gx, bottom);
    ctx.stroke();
  }
}

export function drawFloodlights(ctx, t) {
  // Four corner floodlight poles with a soft glow (static in the cached
  // layer, so the pulse is fixed — the glow itself does not animate).
  const poles = [[26, 92], [998, 92], [26, 684], [998, 684]];
  for (const [px, py] of poles) {
    ctx.strokeStyle = '#3d3d5c';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(px, py + 26);
    ctx.lineTo(px, py);
    ctx.stroke();
    const glow = ctx.createRadialGradient(px, py, 2, px, py, 42);
    glow.addColorStop(0, 'rgba(255, 240, 180, 0.85)');
    glow.addColorStop(1, 'rgba(255, 240, 180, 0)');
    ctx.fillStyle = glow;
    ctx.beginPath();
    ctx.arc(px, py, 45, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = '#ffe9a8';
    ctx.fillRect(px - 9, py - 5, 18, 10);
  }
}

// The sky, pitch and goals never change during a match, so they are painted
// once into an offscreen layer and blitted each frame — recreating the
// gradients every frame costs real time on weak machines and the game would
// run in slow motion there (dt is clamped, so lost frames lose game time).
let staticLayer = null;
export function getStaticLayer(w, h) {
  if (staticLayer) return staticLayer;
  staticLayer = document.createElement('canvas');
  staticLayer.width = w;
  staticLayer.height = h;
  const c = staticLayer.getContext('2d');
  drawSky(c, w, h);
  drawFloodlights(c, 0);
  drawPitch(c);
  drawGoals(c);
  return staticLayer;
}
