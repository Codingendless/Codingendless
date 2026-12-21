// Optional pure Web Audio celestial chime synthesizer (muted by default).
// Uses a warm D-major pentatonic scale with gentle low-pass filtering so every
// interaction feels crystalline and serene, with zero external audio assets.

const SCALE = [
  293.66, // D4
  329.63, // E4
  369.99, // F#4
  440.00, // A4
  493.88, // B4
  587.33, // D5
  659.25, // E5
  739.99, // F#5
  880.00, // A5
  987.77, // B5
  1174.66 // D6
];

export function createSound() {
  let ctx = null;
  let master = null;
  let enabled = false;
  let lastHoverAt = 0;
  let lastDragAt = 0;
  let lastIgniteAt = 0;

  function ensureContext() {
    if (!ctx) {
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (!AudioCtx) return false;
      ctx = new AudioCtx();
      master = ctx.createGain();
      master.gain.value = 0.22;

      const filter = ctx.createBiquadFilter();
      filter.type = "lowpass";
      filter.frequency.value = 3200;
      filter.Q.value = 0.7;

      master.connect(filter);
      filter.connect(ctx.destination);
    }
    if (ctx.state === "suspended") {
      ctx.resume().catch(() => {});
    }
    return true;
  }

  function tone(freq, {
    duration = 0.75,
    volume = 0.16,
    type = "sine",
    overtone = 2,
    overtoneVolume = 0.04,
    delay = 0
  } = {}) {
    if (!enabled || !ensureContext()) return;
    const now = ctx.currentTime + delay;

    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.exponentialRampToValueAtTime(Math.max(0.0002, volume), now + 0.014);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    gain.connect(master);

    const osc = ctx.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    osc.connect(gain);
    osc.start(now);
    osc.stop(now + duration + 0.03);

    if (overtone && overtoneVolume > 0) {
      const subGain = ctx.createGain();
      subGain.gain.setValueAtTime(0.0001, now);
      subGain.gain.exponentialRampToValueAtTime(overtoneVolume, now + 0.01);
      subGain.gain.exponentialRampToValueAtTime(0.0001, now + duration * 0.55);
      subGain.connect(master);

      const subOsc = ctx.createOscillator();
      subOsc.type = "triangle";
      subOsc.frequency.setValueAtTime(freq * overtone, now);
      subOsc.connect(subGain);
      subOsc.start(now);
      subOsc.stop(now + duration * 0.6);
    }
  }

  return {
    get enabled() {
      return enabled;
    },
    toggle() {
      enabled = !enabled;
      if (enabled && ensureContext()) {
        // Gentle rising confirmation arpeggio
        tone(SCALE[3], { duration: 0.7, volume: 0.13, delay: 0 });
        tone(SCALE[5], { duration: 0.85, volume: 0.14, delay: 0.07 });
        tone(SCALE[7], { duration: 1.0, volume: 0.12, delay: 0.15 });
      }
      return enabled;
    },
    playHover(slotIndex = 0) {
      if (!enabled) return;
      const now = performance.now();
      if (now - lastHoverAt < 65) return;
      lastHoverAt = now;
      const col = slotIndex % 10;
      const row = Math.floor(slotIndex / 10);
      const note = SCALE[(col + Math.floor(row / 2)) % SCALE.length];
      tone(note, { duration: 0.55, volume: 0.1, overtone: 2, overtoneVolume: 0.025 });
    },
    playOrbit(slotIndex = 0) {
      if (!enabled) return;
      const col = slotIndex % 10;
      const row = Math.floor(slotIndex / 10);
      const note = SCALE[(col + Math.floor(row / 2)) % SCALE.length];
      tone(note, { duration: 0.65, volume: 0.045, overtone: 2, overtoneVolume: 0.012 });
    },
    playRipple(xNorm = 0.5, yNorm = 0.5, subtle = false) {
      if (!enabled) return;
      const now = performance.now();
      if (subtle && now - lastDragAt < 110) return;
      if (subtle) lastDragAt = now;
      const idx = Math.min(SCALE.length - 1, Math.max(0, Math.floor((xNorm + (1 - yNorm)) * 0.5 * SCALE.length)));
      const base = SCALE[idx] * (subtle ? 1 : 0.5);
      tone(base, {
        duration: subtle ? 0.42 : 1.15,
        volume: subtle ? 0.055 : 0.15,
        overtone: subtle ? 2 : 3,
        overtoneVolume: subtle ? 0.015 : 0.03
      });
      if (!subtle) {
        tone(SCALE[(idx + 2) % SCALE.length], {
          duration: 0.9,
          volume: 0.07,
          delay: 0.055,
          overtone: 0
        });
      }
    },
    playIgnite(step = 0, total = 24) {
      if (!enabled) return;
      const now = performance.now();
      if (now - lastIgniteAt < 52) return;
      lastIgniteAt = now;
      const ratio = total > 1 ? step / (total - 1) : 0.5;
      const idx = Math.min(SCALE.length - 1, Math.floor(ratio * (SCALE.length - 1)));
      tone(SCALE[idx], {
        duration: 0.85,
        volume: 0.11,
        overtone: 2,
        overtoneVolume: 0.03
      });
    },
    playComplete() {
      if (!enabled) return;
      tone(SCALE[5], { duration: 1.2, volume: 0.11, delay: 0 });
      tone(SCALE[7], { duration: 1.35, volume: 0.1, delay: 0.08 });
      tone(SCALE[10], { duration: 1.5, volume: 0.09, delay: 0.16 });
    },
    playUi(kind = "tap") {
      if (!enabled) return;
      if (kind === "open") {
        tone(SCALE[4], { duration: 0.45, volume: 0.09 });
        tone(SCALE[6], { duration: 0.55, volume: 0.08, delay: 0.05 });
      } else if (kind === "close") {
        tone(SCALE[5], { duration: 0.35, volume: 0.07 });
        tone(SCALE[3], { duration: 0.4, volume: 0.06, delay: 0.04 });
      } else {
        tone(SCALE[6], { duration: 0.32, volume: 0.08, overtone: 0 });
      }
    }
  };
}
