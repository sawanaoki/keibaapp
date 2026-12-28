/**
 * お年玉ダービー - Pure Web Audio API Sound Synthesizer
 * Lazily initializes and resumes AudioContext on user gesture; respects mute cleanly.
 */

export class RaceAudio {
  constructor(enabled = true) {
    this.enabled = Boolean(enabled);
    this.ctx = null;
    this.lastHoofTime = 0;
  }

  setEnabled(enabled) {
    this.enabled = Boolean(enabled);
  }

  ensureContext() {
    if (!this.enabled) return null;
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return null;
    if (!this.ctx) {
      try {
        this.ctx = new AudioCtx();
      } catch {
        return null;
      }
    }
    if (this.ctx.state === 'suspended') {
      this.ctx.resume().catch(() => {});
    }
    return this.ctx;
  }

  tone(freq, startOffset, duration, {
    type = 'triangle',
    gain = 0.08,
    endFreq = null,
    attack = 0.012,
  } = {}) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const now = ctx.currentTime + startOffset;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    if (endFreq !== null) {
      osc.frequency.exponentialRampToValueAtTime(Math.max(40, endFreq), now + duration);
    }
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(gain, now + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + duration + 0.02);
  }

  noiseBurst(startOffset, duration, { gain = 0.06, filterFreq = 800, q = 1.2 } = {}) {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const sampleRate = ctx.sampleRate;
    const frameCount = Math.max(1, Math.floor(sampleRate * duration));
    const buffer = ctx.createBuffer(1, frameCount, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < frameCount; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(filterFreq, ctx.currentTime + startOffset);
    filter.Q.setValueAtTime(q, ctx.currentTime + startOffset);

    const g = ctx.createGain();
    const now = ctx.currentTime + startOffset;
    g.gain.setValueAtTime(gain, now);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    source.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    source.start(now);
    source.stop(now + duration + 0.02);
  }

  /**
   * Festive G1-style brass fanfare (~1.5s).
   */
  playFanfare() {
    if (!this.ensureContext()) return;
    const notes = [
      { f: 392.0, t: 0.0, d: 0.14, g: 0.06 },  // G4
      { f: 523.25, t: 0.14, d: 0.14, g: 0.07 }, // C5
      { f: 659.25, t: 0.28, d: 0.14, g: 0.07 }, // E5
      { f: 783.99, t: 0.44, d: 0.22, g: 0.08 }, // G5
      { f: 659.25, t: 0.68, d: 0.13, g: 0.06 }, // E5
      { f: 783.99, t: 0.82, d: 0.18, g: 0.08 }, // G5
      { f: 1046.5, t: 1.02, d: 0.56, g: 0.085 }, // C6
    ];
    for (const n of notes) {
      this.tone(n.f, n.t, n.d, { type: 'sawtooth', gain: n.g * 0.55, attack: 0.015 });
      this.tone(n.f * 0.5, n.t, n.d, { type: 'triangle', gain: n.g * 0.65, attack: 0.018 });
    }
    // Warm final chord shimmer
    this.tone(523.25, 1.02, 0.56, { type: 'triangle', gain: 0.045 });
    this.tone(659.25, 1.02, 0.56, { type: 'triangle', gain: 0.045 });
  }

  /**
   * Metallic starting-gate clang + start bell.
   */
  playGateOpen() {
    if (!this.ensureContext()) return;
    this.noiseBurst(0, 0.14, { gain: 0.11, filterFreq: 1600, q: 2.0 });
    this.tone(240, 0, 0.12, { type: 'square', gain: 0.045, endFreq: 110 });
    this.tone(1174.66, 0.05, 0.34, { type: 'sine', gain: 0.07 });
    this.tone(1760.0, 0.05, 0.25, { type: 'triangle', gain: 0.03 });
  }

  /**
   * Subtle muffled hoof rhythm tick throttled by tempo; doubles & intensifies during duels.
   */
  playHoofBeat(speedFactor = 1, intense = false) {
    if (!this.enabled || !this.ctx || this.ctx.state !== 'running') return;
    const nowMs = performance.now();
    const minInterval = intense
      ? Math.max(78, 195 / Math.max(0.7, speedFactor))
      : Math.max(95, 220 / Math.max(0.7, speedFactor));
    if (nowMs - this.lastHoofTime < minInterval) return;
    this.lastHoofTime = nowMs;
    this.noiseBurst(0, 0.045, {
      gain: intense ? 0.036 : 0.025,
      filterFreq: 260 + Math.random() * 140,
      q: 2.4,
    });
    if (intense) {
      this.noiseBurst(0.055, 0.035, {
        gain: 0.022,
        filterFreq: 320 + Math.random() * 120,
        q: 2.2,
      });
    }
  }

  /**
   * Rising excitement tone entering the final stretch (~300m left).
   */
  playStretchCue() {
    if (!this.ensureContext()) return;
    this.tone(523.25, 0.0, 0.14, { type: 'triangle', gain: 0.05 });
    this.tone(659.25, 0.10, 0.14, { type: 'triangle', gain: 0.055 });
    this.tone(783.99, 0.20, 0.28, { type: 'triangle', gain: 0.065 });
  }

  /**
   * Filtered pink-noise stadium crowd roar crescendo entering final stretch.
   */
  playCrowdSwell() {
    const ctx = this.ensureContext();
    if (!ctx) return;
    const duration = 4.2;
    const sampleRate = ctx.sampleRate;
    const frameCount = Math.max(1, Math.floor(sampleRate * duration));
    const buffer = ctx.createBuffer(1, frameCount, sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0;
    let b1 = 0;
    let b2 = 0;
    for (let i = 0; i < frameCount; i++) {
      const white = Math.random() * 2 - 1;
      b0 = 0.997 * b0 + white * 0.029;
      b1 = 0.985 * b1 + white * 0.032;
      b2 = 0.950 * b2 + white * 0.048;
      data[i] = (b0 + b1 + b2 + white * 0.01) * 1.4;
    }
    const source = ctx.createBufferSource();
    source.buffer = buffer;
    const filter = ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(520, ctx.currentTime);
    filter.frequency.linearRampToValueAtTime(1150, ctx.currentTime + duration * 0.74);
    filter.Q.setValueAtTime(0.65, ctx.currentTime);

    const g = ctx.createGain();
    const now = ctx.currentTime;
    g.gain.setValueAtTime(0.0001, now);
    g.gain.linearRampToValueAtTime(0.068, now + duration * 0.74);
    g.gain.exponentialRampToValueAtTime(0.0001, now + duration);

    source.connect(filter);
    filter.connect(g);
    g.connect(ctx.destination);
    source.start(now);
    source.stop(now + duration + 0.05);
  }

  /**
   * Low-brass tension swell + brief crowd surge accent on stretch lead swaps.
   */
  playDuelSurge() {
    if (!this.ensureContext()) return;
    this.tone(220, 0.0, 0.24, { type: 'triangle', gain: 0.045, endFreq: 246.94 });
    this.tone(330, 0.0, 0.24, { type: 'triangle', gain: 0.045, endFreq: 369.99 });
    this.noiseBurst(0.02, 0.42, { gain: 0.042, filterFreq: 960, q: 0.9 });
  }

  /**
   * Crisp slit-camera shutter click played on photo-finish wire crossing.
   */
  playPhotoShutter() {
    if (!this.ensureContext()) return;
    this.noiseBurst(0.0, 0.038, { gain: 0.14, filterFreq: 3400, q: 1.8 });
    this.noiseBurst(0.042, 0.028, { gain: 0.09, filterFreq: 2400, q: 2.2 });
    this.tone(1850, 0.0, 0.025, { type: 'triangle', gain: 0.05, endFreq: 720, attack: 0.003 });
  }

  /**
   * Bright celebratory arpeggio when player hits 単勝的中!
   */
  playWinChime() {
    if (!this.ensureContext()) return;
    const arpeggio = [523.25, 659.25, 783.99, 1046.5, 1318.5, 1567.98];
    arpeggio.forEach((f, i) => {
      this.tone(f, i * 0.075, 0.45, { type: 'triangle', gain: 0.07 });
      this.tone(f * 0.5, i * 0.075, 0.4, { type: 'sine', gain: 0.04 });
    });
    // Final ringing chord
    this.tone(1046.5, 0.48, 0.85, { type: 'sine', gain: 0.065 });
    this.tone(1318.5, 0.48, 0.85, { type: 'sine', gain: 0.045 });
  }

  /**
   * Friendly, warm playful cadence when missing (never harsh).
   */
  playLoseCue() {
    if (!this.ensureContext()) return;
    this.tone(440, 0.0, 0.18, { type: 'triangle', gain: 0.055 });
    this.tone(392, 0.17, 0.18, { type: 'triangle', gain: 0.05 });
    this.tone(349.23, 0.34, 0.35, { type: 'sine', gain: 0.05 });
  }
}
