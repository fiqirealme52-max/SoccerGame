// hud.js — scoreboard, stamina bar, banners and screens for Derby Senja:
// the always-visible top bar, goal/full-time/pause/title overlays, and the
// crowd's cheer text when the ball crosses the line.

import { clockText } from './match.js';
import { HOME, AWAY } from './players.js';

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

export function drawScoreboard(ctx, world) {
  const m = world.match;
  const w = ctx.canvas.width;
  ctx.fillStyle = 'rgba(12, 8, 28, 0.88)';
  ctx.fillRect(0, 0, w, 64);
  ctx.fillStyle = '#ffb703';
  ctx.fillRect(0, 64, w, 3);

  ctx.textBaseline = 'middle';
  // Home (left).
  ctx.textAlign = 'right';
  ctx.fillStyle = HOME.shirt;
  ctx.fillRect(196, 18, 54, 28);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px "Trebuchet MS", sans-serif';
  ctx.fillText(HOME.name.toUpperCase(), 186, 33);
  ctx.fillStyle = HOME.trim;
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
  ctx.fillText(HOME.short, 223, 33);
  // Score.
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px "Trebuchet MS", sans-serif';
  ctx.fillText(`${m.scoreHome}  —  ${m.scoreAway}`, 512, 32);
  // Away (right).
  ctx.textAlign = 'left';
  ctx.fillStyle = AWAY.shirt;
  ctx.fillRect(774, 18, 54, 28);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 17px "Trebuchet MS", sans-serif';
  ctx.fillText(AWAY.name.toUpperCase(), 838, 33);
  ctx.fillStyle = AWAY.trim;
  ctx.font = 'bold 13px "Trebuchet MS", sans-serif';
  ctx.fillText(AWAY.short, 801, 33);
  // Clock.
  ctx.textAlign = 'center';
  ctx.fillStyle = m.clock <= 15 && m.state === 'play' ? '#ff5964' : '#ffe9a8';
  ctx.font = 'bold 24px "Trebuchet MS", sans-serif';
  ctx.fillText(clockText(m), 512, 56);
  ctx.fillStyle = '#cbb8ff';
  ctx.font = '12px "Trebuchet MS", sans-serif';
  ctx.fillText('DERBY SENJA · 2:00 · FIRST TO 3', 512, 12);
  // Sound state.
  ctx.textAlign = 'right';
  ctx.fillStyle = '#cbb8ff';
  ctx.font = '12px "Trebuchet MS", sans-serif';
  ctx.fillText(world.audio.muted ? 'SOUND OFF (M)' : 'SOUND ON (M)', 1008, 20);
}

export function drawStamina(ctx, world) {
  const p = world.active;
  if (!p || world.match.state === 'title') return;
  const x = 40, y = 686, w = 190, h = 12;
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(12, 8, 28, 0.75)';
  roundRect(ctx, x - 8, y - 14, w + 16, 34, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 11px "Trebuchet MS", sans-serif';
  ctx.fillText(`STAMINA  #${p.num}`, x, y - 7);
  ctx.fillStyle = 'rgba(255,255,255,0.25)';
  roundRect(ctx, x, y + 2, w, h, 6);
  ctx.fill();
  const frac = Math.max(0, p.stamina / 100);
  ctx.fillStyle = p.sprintLock ? '#ff5964' : frac > 0.5 ? '#7bd88f' : '#ffd166';
  if (frac > 0) {
    roundRect(ctx, x, y + 2, Math.max(8, w * frac), h, 6);
    ctx.fill();
  }
  ctx.fillStyle = '#e8d9b0';
  ctx.font = '11px "Trebuchet MS", sans-serif';
  ctx.fillText('Hold SHIFT to sprint — sprint drains stamina', x, y + 26);
}

export function drawBanner(ctx, world) {
  const m = world.match;
  if (!m.banner) return;
  const cx = ctx.canvas.width / 2;
  const cy = 300;
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const pulse = 1 + Math.sin(world.time * 6) * 0.03;
  ctx.translate(cx, cy);
  ctx.scale(pulse, pulse);
  ctx.font = 'bold 54px "Trebuchet MS", sans-serif';
  ctx.lineWidth = 8;
  ctx.strokeStyle = 'rgba(20, 8, 40, 0.9)';
  ctx.strokeText(m.banner.text, 0, 0);
  ctx.fillStyle = '#ffd166';
  ctx.fillText(m.banner.text, 0, 0);
  if (m.banner.sub) {
    ctx.font = 'bold 20px "Trebuchet MS", sans-serif';
    ctx.lineWidth = 5;
    ctx.strokeText(m.banner.sub, 0, 44);
    ctx.fillStyle = '#ffffff';
    ctx.fillText(m.banner.sub, 0, 44);
  }
  ctx.restore();
}

export function drawTitle(ctx, world) {
  const w = ctx.canvas.width, h = ctx.canvas.height;
  ctx.fillStyle = 'rgba(18, 8, 31, 0.62)';
  ctx.fillRect(0, 64, w, h - 64);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 64px "Trebuchet MS", sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = 'rgba(20, 8, 40, 0.95)';
  ctx.strokeText('DERBY SENJA', 512, 210);
  ctx.fillText('DERBY SENJA', 512, 210);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 22px "Trebuchet MS", sans-serif';
  ctx.fillText('Garuda Senja  vs  Elang Malam  ·  5-a-side under the lights', 512, 268);
  ctx.fillStyle = '#e8d9b0';
  ctx.font = '17px "Trebuchet MS", sans-serif';
  ctx.fillText('Move  WASD / Arrows      Pass  Space (or click a teammate)', 512, 330);
  ctx.fillText('Shoot  Enter / J      Sprint  hold Shift (drains stamina)', 512, 358);
  ctx.fillText('First to 3 goals, or most goals in 2:00 — P pauses, R restarts', 512, 386);
  const blink = Math.sin(world.time * 4) > -0.2;
  if (blink) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 24px "Trebuchet MS", sans-serif';
    ctx.fillText('Press ENTER or click to kick off', 512, 452);
  }
}

export function drawPause(ctx, world) {
  const w = ctx.canvas.width, h = ctx.canvas.height;
  ctx.fillStyle = 'rgba(18, 8, 31, 0.66)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 44px "Trebuchet MS", sans-serif';
  ctx.fillText('PAUSED', 512, 330);
  ctx.fillStyle = '#e8d9b0';
  ctx.font = '18px "Trebuchet MS", sans-serif';
  ctx.fillText('Press P to resume · R to restart · M for sound', 512, 384);
}

export function drawFulltime(ctx, world) {
  const m = world.match;
  const w = ctx.canvas.width;
  ctx.fillStyle = 'rgba(18, 8, 31, 0.78)';
  ctx.fillRect(0, 64, w, 656);
  const cx = 512, cy = 300;
  ctx.fillStyle = 'rgba(255, 255, 255, 0.08)';
  roundRect(ctx, cx - 300, cy - 130, 600, 300, 18);
  ctx.fill();
  ctx.strokeStyle = '#ffd166';
  ctx.lineWidth = 2;
  roundRect(ctx, cx - 300, cy - 130, 600, 300, 18);
  ctx.stroke();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffd166';
  ctx.font = 'bold 40px "Trebuchet MS", sans-serif';
  ctx.fillText('FULL TIME', cx, cy - 96);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 52px "Trebuchet MS", sans-serif';
  ctx.fillText(`${HOME.short}  ${m.scoreHome} — ${m.scoreAway}  ${AWAY.short}`, cx, cy - 30);
  ctx.font = 'bold 24px "Trebuchet MS", sans-serif';
  ctx.fillStyle = m.winner === 'draw' ? '#e8d9b0' : '#7bd88f';
  const winnerText = m.winner === 'draw'
    ? 'A dusk derby draw — honours even.'
    : m.winner === 'home'
      ? 'GARUDA SENJA WIN THE DERBY!'
      : 'ELANG MALAM WIN THE DERBY!';
  ctx.fillText(winnerText, cx, cy + 30);
  ctx.fillStyle = '#e8d9b0';
  ctx.font = '17px "Trebuchet MS", sans-serif';
  ctx.fillText('Press R or click to play again', cx, cy + 86);
  const blink = Math.sin(world.time * 4) > -0.2;
  if (blink) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 19px "Trebuchet MS", sans-serif';
    ctx.fillText('▶  REMATCH', cx, cy + 124);
  }
}

export function drawParticles(ctx, particles) {
  for (const pt of particles) {
    ctx.globalAlpha = Math.max(0, Math.min(1, pt.life));
    ctx.fillStyle = pt.color;
    ctx.fillRect(pt.x - pt.size / 2, pt.y - pt.size / 2, pt.size, pt.size * 0.7);
  }
  ctx.globalAlpha = 1;
}
