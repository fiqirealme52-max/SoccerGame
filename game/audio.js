// audio.js — tiny WebAudio sounds for Derby Senja. No external files: every
// sound is synthesised (kick thump, referee whistle, crowd cheer, UI click).
// The AudioContext is created lazily on the first user gesture so headless and
// autoplay policies never break the game; everything is wrapped in try/catch.

export function createAudio() {
  let ctx = null;
  let muted = false;

  function ensure() {
    if (ctx) return ctx;
    try {
      const AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    } catch {
      ctx = null;
    }
    return ctx;
  }

  function tone(freq, dur, type, vol, slideTo) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    try {
      if (c.state === 'suspended') void c.resume();
      const o = c.createOscillator();
      const g = c.createGain();
      o.type = type || 'sine';
      o.frequency.setValueAtTime(freq, c.currentTime);
      if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, c.currentTime + dur);
      g.gain.setValueAtTime(vol || 0.15, c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
      o.connect(g).connect(c.destination);
      o.start();
      o.stop(c.currentTime + dur + 0.02);
    } catch { /* sound is optional */ }
  }

  function noise(dur, vol, filterFreq) {
    if (muted) return;
    const c = ensure();
    if (!c) return;
    try {
      if (c.state === 'suspended') void c.resume();
      const len = Math.floor(c.sampleRate * dur);
      const buf = c.createBuffer(1, len, c.sampleRate);
      const data = buf.getChannelData(0);
      for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
      const src = c.createBufferSource();
      src.buffer = buf;
      const filter = c.createBiquadFilter();
      filter.type = 'bandpass';
      filter.frequency.value = filterFreq || 900;
      filter.Q.value = 0.6;
      const g = c.createGain();
      g.gain.setValueAtTime(vol || 0.2, c.currentTime);
      g.gain.exponentialRampToValueAtTime(0.001, c.currentTime + dur);
      src.connect(filter).connect(g).connect(c.destination);
      src.start();
    } catch { /* sound is optional */ }
  }

  return {
    unlock() { ensure(); },
    toggleMute() { muted = !muted; return muted; },
    get muted() { return muted; },
    kick() { tone(160, 0.12, 'sine', 0.35, 55); },
    pass() { tone(420, 0.07, 'triangle', 0.12, 300); },
    bounce() { tone(220, 0.06, 'sine', 0.1, 140); },
    click() { tone(660, 0.05, 'square', 0.06); },
    whistle(long) {
      tone(2350, long ? 0.55 : 0.18, 'square', 0.07);
      setTimeout(() => tone(2350, long ? 0.55 : 0.18, 'square', 0.07), long ? 650 : 220);
      if (long) setTimeout(() => tone(2350, 0.7, 'square', 0.07), 1350);
    },
    cheer() { noise(1.4, 0.3, 800); noise(1.1, 0.18, 1400); },
    groan() { noise(0.8, 0.12, 500); },
  };
}
