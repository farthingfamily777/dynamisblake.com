/* ============================================================================
   SNES 16-BIT WEB AUDIO SYNTHESIZER (100% Offline, Zero External Assets)
   ============================================================================ */
(function (global) {
  'use strict';
  let ctx = null;
  let muted = false;

  function ensureCtx() {
    if (muted) return null;
    if (!ctx && typeof window !== 'undefined' && (window.AudioContext || window.webkitAudioContext)) {
      const AC = window.AudioContext || window.webkitAudioContext;
      ctx = new AC();
    }
    if (ctx && ctx.state === 'suspended') ctx.resume().catch(() => {});
    return ctx;
  }

  function tone(freq, dur, type = 'square', vol = 0.07, delay = 0, slideTo = null) {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime + delay;
    const osc = c.createOscillator();
    const gain = c.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    osc.connect(gain);
    gain.connect(c.destination);
    osc.start(now);
    osc.stop(now + dur + 0.01);
  }

  function noise(dur, vol = 0.07, delay = 0) {
    const c = ensureCtx();
    if (!c) return;
    const now = c.currentTime + delay;
    const buf = c.createBuffer(1, Math.floor(c.sampleRate * dur), c.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / data.length);
    const src = c.createBufferSource();
    src.buffer = buf;
    const gain = c.createGain();
    gain.gain.setValueAtTime(vol, now);
    gain.gain.exponentialRampToValueAtTime(0.001, now + dur);
    src.connect(gain);
    gain.connect(c.destination);
    src.start(now);
  }

  const SFX = {
    isMuted: () => muted,
    toggleMute: () => { muted = !muted; return muted; },
    click() { tone(520, 0.04, 'square', 0.05); },
    flip() { tone(320, 0.05, 'triangle', 0.06, 0, 640); },
    whistle() { tone(2400, 0.12, 'sine', 0.05, 0, 2600); tone(2500, 0.12, 'sine', 0.05, 0.14, 2350); },
    pass() { tone(440, 0.09, 'triangle', 0.05, 0, 760); },
    crush() { noise(0.14, 0.13); tone(105, 0.12, 'sawtooth', 0.09, 0, 42); },
    save() { tone(620, 0.07, 'square', 0.06); tone(460, 0.09, 'square', 0.05, 0.06); },
    goal() {
      [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.12, 'square', 0.08, i * 0.08));
      noise(0.35, 0.05, 0.08);
    },
    onFire() {
      [330, 440, 554, 659, 880].forEach((f, i) => tone(f, 0.08, 'sawtooth', 0.07, i * 0.05));
    },
    scandal() {
      tone(311, 0.11, 'sawtooth', 0.07, 0);
      tone(293, 0.11, 'sawtooth', 0.07, 0.12);
      tone(261, 0.24, 'sawtooth', 0.08, 0.24);
    }
  };

  if (typeof module !== 'undefined' && module.exports) module.exports = SFX;
  else global.SFX = SFX;
})(typeof window !== 'undefined' ? window : globalThis);
