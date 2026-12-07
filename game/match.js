// match.js — score, clock, match states and the full-time screen for Derby
// Senja. A match is 2 minutes or first to 3 goals; the clock only runs while
// the ball is live, never on the title screen.

import { resetPositions } from './players.js';

export const MATCH_SECONDS = 120;
export const WINNING_GOALS = 3;

export function createMatch() {
  return {
    state: 'title', // title | play | goal | fulltime | paused
    prevState: 'play',
    scoreHome: 0,
    scoreAway: 0,
    clock: MATCH_SECONDS,
    goalTimer: 0,
    goalScorer: null, // 'home' | 'away'
    banner: null,     // { text, sub, until }
    winner: null,
  };
}

export function startMatch(world) {
  const m = world.match;
  m.state = 'play';
  m.scoreHome = 0;
  m.scoreAway = 0;
  m.clock = MATCH_SECONDS;
  m.winner = null;
  m.banner = { text: 'KICK OFF!', sub: 'Garuda Senja vs Elang Malam', until: world.time + 1.6 };
  resetPositions(world, 'home');
  world.audio.unlock();
  world.audio.whistle(false);
}

export function onGoal(world, scoringTeam) {
  const m = world.match;
  if (scoringTeam === 'home') m.scoreHome += 1;
  else m.scoreAway += 1;
  m.goalScorer = scoringTeam;
  m.state = 'goal';
  m.goalTimer = 2.4;
  m.banner = {
    text: scoringTeam === 'home' ? 'GOOOL! GARUDA!' : 'GOOOL! ELANG!',
    sub: scoringTeam === 'home' ? 'Garuda Senja scores!' : 'Elang Malam scores!',
    until: world.time + 2.4,
  };
  world.crowdExcitement = 1;
  world.audio.cheer();
  world.audio.whistle(false);
  spawnConfetti(world, scoringTeam === 'home' ? 700 : 300);
  world.events.push({ type: 'goal', team: scoringTeam });
}

export function spawnConfetti(world, x) {
  const cy = 388;
  for (let i = 0; i < 130; i++) {
    world.particles.push({
      x: x + (Math.random() - 0.5) * 260,
      y: cy + (Math.random() - 0.5) * 120,
      vx: (Math.random() - 0.5) * 260,
      vy: -80 - Math.random() * 260,
      life: 1.6 + Math.random() * 0.8,
      color: ['#ffd166', '#ef476f', '#8ecae6', '#f8f9fa', '#ffb703', '#90be6d'][(Math.random() * 6) | 0],
      size: 3 + Math.random() * 4,
    });
  }
}

function endMatch(world) {
  const m = world.match;
  m.state = 'fulltime';
  m.winner = m.scoreHome === m.scoreAway ? 'draw'
    : m.scoreHome > m.scoreAway ? 'home' : 'away';
  m.banner = null;
  world.audio.whistle(true);
  world.events.push({ type: 'fulltime', scoreHome: m.scoreHome, scoreAway: m.scoreAway });
}

export function updateMatch(world, dt) {
  const m = world.match;
  if (m.state === 'play') {
    m.clock -= dt;
    if (m.clock <= 0) {
      m.clock = 0;
      endMatch(world);
    }
  } else if (m.state === 'goal') {
    m.goalTimer -= dt;
    if (m.goalTimer <= 0) {
      if (m.scoreHome >= WINNING_GOALS || m.scoreAway >= WINNING_GOALS) {
        endMatch(world);
      } else {
        // The team that conceded kicks off.
        resetPositions(world, m.goalScorer === 'home' ? 'away' : 'home');
        m.state = 'play';
        m.banner = { text: 'KICK OFF', sub: '', until: world.time + 1.0 };
      }
    }
  }
  if (m.banner && world.time > m.banner.until) m.banner = null;
}

export function clockText(m) {
  const s = Math.max(0, Math.ceil(m.clock));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}
