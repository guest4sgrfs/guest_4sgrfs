/**
 * Procedural Web Audio API synthesizer for Gojo Satoru's Limitless techniques.
 * No external audio files required — runs completely offline.
 */
export class CursedAudioEngine {
  constructor() {
    this.ctx = null;
    this.master = null;
    this.enabled = true;
    this.initialized = false;

    // Continuous nodes
    this.blueGain = null;
    this.blueOsc = null;
    this.blueLfo = null;

    this.redGain = null;
    this.redOsc = null;
    this.redFilter = null;

    this.mergeGain = null;
    this.mergeOscA = null;
    this.mergeOscB = null;
    this.mergeFilter = null;

    this.noiseBuffer = null;
  }

  unlock() {
    if (this.initialized) {
      if (this.ctx && this.ctx.state === 'suspended') {
        this.ctx.resume().catch(() => {});
      }
      return;
    }

    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) return;

    this.ctx = new AudioCtx();
    this.master = this.ctx.createGain();
    this.master.gain.value = this.enabled ? 0.55 : 0;

    // Gentle limiter/compressor so stacked harmonics + Purple detonation never clip harshly
    const compressor = this.ctx.createDynamicsCompressor();
    compressor.threshold.value = -10;
    compressor.knee.value = 18;
    compressor.ratio.value = 8;
    compressor.attack.value = 0.004;
    compressor.release.value = 0.16;

    this.master.connect(compressor);
    compressor.connect(this.ctx.destination);

    this.noiseBuffer = this._createNoiseBuffer(2.5);
    this._setupContinuousLayers();
    this.initialized = true;
  }

  _createNoiseBuffer(seconds) {
    const sampleRate = this.ctx.sampleRate;
    const length = Math.floor(sampleRate * seconds);
    const buffer = this.ctx.createBuffer(1, length, sampleRate);
    const data = buffer.getChannelData(0);
    for (let i = 0; i < length; i++) {
      data[i] = Math.random() * 2 - 1;
    }
    return buffer;
  }

  _setupContinuousLayers() {
    const now = this.ctx.currentTime;

    // LAPSE: BLUE — deep swirling gravitational hum
    this.blueOsc = this.ctx.createOscillator();
    this.blueOsc.type = 'sine';
    this.blueOsc.frequency.setValueAtTime(92, now);

    const blueHarmonic = this.ctx.createOscillator();
    blueHarmonic.type = 'triangle';
    blueHarmonic.frequency.setValueAtTime(184, now);

    const blueHarmonicGain = this.ctx.createGain();
    blueHarmonicGain.gain.value = 0.28;

    this.blueLfo = this.ctx.createOscillator();
    this.blueLfo.type = 'sine';
    this.blueLfo.frequency.value = 4.2;
    const lfoDepth = this.ctx.createGain();
    lfoDepth.gain.value = 6.5;
    this.blueLfo.connect(lfoDepth);
    lfoDepth.connect(this.blueOsc.frequency);

    const blueFilter = this.ctx.createBiquadFilter();
    blueFilter.type = 'lowpass';
    blueFilter.frequency.value = 420;

    this.blueGain = this.ctx.createGain();
    this.blueGain.gain.value = 0;

    this.blueOsc.connect(blueFilter);
    blueHarmonic.connect(blueHarmonicGain);
    blueHarmonicGain.connect(blueFilter);
    blueFilter.connect(this.blueGain);
    this.blueGain.connect(this.master);

    this.blueOsc.start(now);
    blueHarmonic.start(now);
    this.blueLfo.start(now);

    // REVERSAL: RED — sharp crackling repulsion resonance
    this.redOsc = this.ctx.createOscillator();
    this.redOsc.type = 'sawtooth';
    this.redOsc.frequency.setValueAtTime(138, now);

    this.redFilter = this.ctx.createBiquadFilter();
    this.redFilter.type = 'bandpass';
    this.redFilter.frequency.value = 520;
    this.redFilter.Q.value = 2.8;

    const redSub = this.ctx.createOscillator();
    redSub.type = 'sine';
    redSub.frequency.setValueAtTime(69, now);
    const redSubGain = this.ctx.createGain();
    redSubGain.gain.value = 0.55;

    this.redGain = this.ctx.createGain();
    this.redGain.gain.value = 0;

    this.redOsc.connect(this.redFilter);
    this.redFilter.connect(this.redGain);
    redSub.connect(redSubGain);
    redSubGain.connect(this.redGain);
    this.redGain.connect(this.master);

    this.redOsc.start(now);
    redSub.start(now);

    // MERGE CONVERGENCE — rising harmonic turbine
    this.mergeOscA = this.ctx.createOscillator();
    this.mergeOscA.type = 'sawtooth';
    this.mergeOscA.frequency.setValueAtTime(110, now);

    this.mergeOscB = this.ctx.createOscillator();
    this.mergeOscB.type = 'triangle';
    this.mergeOscB.frequency.setValueAtTime(165, now);

    this.mergeFilter = this.ctx.createBiquadFilter();
    this.mergeFilter.type = 'lowpass';
    this.mergeFilter.frequency.value = 340;
    this.mergeFilter.Q.value = 6.5;

    this.mergeGain = this.ctx.createGain();
    this.mergeGain.gain.value = 0;

    this.mergeOscA.connect(this.mergeFilter);
    this.mergeOscB.connect(this.mergeFilter);
    this.mergeFilter.connect(this.mergeGain);
    this.mergeGain.connect(this.master);

    this.mergeOscA.start(now);
    this.mergeOscB.start(now);
  }

  setEnabled(enabled) {
    this.enabled = enabled;
    if (this.master && this.ctx) {
      const now = this.ctx.currentTime;
      this.master.gain.setTargetAtTime(enabled ? 0.55 : 0, now, 0.05);
    }
  }

  /**
   * Updates continuous sound layers every frame.
   */
  update({ blueLevel = 0, redLevel = 0, mergeCharge = 0, purpleActive = false }) {
    if (!this.initialized || !this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;

    const blueTarget = purpleActive ? 0.06 : Math.min(0.24, blueLevel * 0.22);
    const redTarget = purpleActive ? 0.06 : Math.min(0.22, redLevel * 0.20);
    const mergeTarget = purpleActive ? 0.14 : Math.min(0.32, mergeCharge * 0.30);

    this.blueGain.gain.setTargetAtTime(blueTarget, now, 0.08);
    this.blueOsc.frequency.setTargetAtTime(88 + blueLevel * 32 + mergeCharge * 60, now, 0.08);

    this.redGain.gain.setTargetAtTime(redTarget, now, 0.08);
    this.redOsc.frequency.setTargetAtTime(136 + redLevel * 38 + mergeCharge * 85, now, 0.08);
    this.redFilter.frequency.setTargetAtTime(480 + redLevel * 520 + mergeCharge * 950, now, 0.08);

    this.mergeGain.gain.setTargetAtTime(mergeTarget, now, 0.06);
    this.mergeOscA.frequency.setTargetAtTime(110 + mergeCharge * 240, now, 0.06);
    this.mergeOscB.frequency.setTargetAtTime(165 + mergeCharge * 360, now, 0.06);
    this.mergeFilter.frequency.setTargetAtTime(320 + mergeCharge * 2800, now, 0.06);
  }

  playOrbIgnite(type) {
    if (!this.initialized || !this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = type === 'blue' ? 'sine' : 'triangle';

    if (type === 'blue') {
      osc.frequency.setValueAtTime(160, now);
      osc.frequency.exponentialRampToValueAtTime(420, now + 0.18);
    } else {
      osc.frequency.setValueAtTime(520, now);
      osc.frequency.exponentialRampToValueAtTime(190, now + 0.22);
    }

    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.18, now + 0.02);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.26);

    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.28);
  }

  playCrack(intensity = 0.6) {
    if (!this.initialized || !this.ctx || !this.enabled || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.setValueAtTime(1800 + Math.random() * 1400, now);
    filter.Q.value = 3.5;

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.12 * intensity, now + 0.006);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.09);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(now, Math.random() * 1.2, 0.1);
  }

  playBluePull() {
    if (!this.initialized || !this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;

    // Deep inward gravitational collapse sweep
    const osc = this.ctx.createOscillator();
    const gain = this.ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(280, now);
    osc.frequency.exponentialRampToValueAtTime(48, now + 0.55);
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.45, now + 0.08);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
    osc.connect(gain);
    gain.connect(this.master);
    osc.start(now);
    osc.stop(now + 0.76);

    // Swirling filtered suction noise
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 3.2;
      filter.frequency.setValueAtTime(1400, now);
      filter.frequency.exponentialRampToValueAtTime(160, now + 0.62);

      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(0.28, now + 0.14);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.68);
      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.master);
      src.start(now, 0, 0.72);
    }

    // Crystalline azure overtone ring
    const chime = this.ctx.createOscillator();
    const chimeGain = this.ctx.createGain();
    chime.type = 'triangle';
    chime.frequency.setValueAtTime(523.25, now);
    chime.frequency.exponentialRampToValueAtTime(261.63, now + 0.58);
    chimeGain.gain.setValueAtTime(0.001, now);
    chimeGain.gain.linearRampToValueAtTime(0.11, now + 0.05);
    chimeGain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
    chime.connect(chimeGain);
    chimeGain.connect(this.master);
    chime.start(now);
    chime.stop(now + 0.65);
  }

  playRedBlast() {
    if (!this.initialized || !this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;

    // Punchy explosive crimson repulsion thump
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(210, now);
    sub.frequency.exponentialRampToValueAtTime(38, now + 0.42);
    subGain.gain.setValueAtTime(0.001, now);
    subGain.gain.linearRampToValueAtTime(0.68, now + 0.008);
    subGain.gain.exponentialRampToValueAtTime(0.001, now + 0.52);
    sub.connect(subGain);
    subGain.connect(this.master);
    sub.start(now);
    sub.stop(now + 0.56);

    // Sharp sawtooth plasma snap
    const snap = this.ctx.createOscillator();
    const snapFilter = this.ctx.createBiquadFilter();
    const snapGain = this.ctx.createGain();
    snap.type = 'sawtooth';
    snap.frequency.setValueAtTime(420, now);
    snap.frequency.exponentialRampToValueAtTime(110, now + 0.25);
    snapFilter.type = 'bandpass';
    snapFilter.frequency.setValueAtTime(1800, now);
    snapFilter.frequency.exponentialRampToValueAtTime(380, now + 0.3);
    snapGain.gain.setValueAtTime(0.001, now);
    snapGain.gain.linearRampToValueAtTime(0.24, now + 0.006);
    snapGain.gain.exponentialRampToValueAtTime(0.001, now + 0.34);
    snap.connect(snapFilter);
    snapFilter.connect(snapGain);
    snapGain.connect(this.master);
    snap.start(now);
    snap.stop(now + 0.36);

    // Shockwave roar tail
    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(4200, now);
      filter.frequency.exponentialRampToValueAtTime(220, now + 0.58);
      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.001, now);
      nGain.gain.linearRampToValueAtTime(0.42, now + 0.01);
      nGain.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
      src.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.master);
      src.start(now, 0, 0.65);
    }
  }

  /**
   * Signature Hollow Technique: Purple detonation sequence.
   * Brief silence/vacuum suck-in followed by sub-bass shockwave boom & crystalline void trail.
   */
  playHollowPurpleBlast() {
    if (!this.initialized || !this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;

    // 1. Vacuum implosion sweep (0 -> 0.09s)
    const suck = this.ctx.createOscillator();
    const suckGain = this.ctx.createGain();
    suck.type = 'sine';
    suck.frequency.setValueAtTime(620, now);
    suck.frequency.exponentialRampToValueAtTime(60, now + 0.09);
    suckGain.gain.setValueAtTime(0.001, now);
    suckGain.gain.linearRampToValueAtTime(0.32, now + 0.05);
    suckGain.gain.exponentialRampToValueAtTime(0.001, now + 0.095);
    suck.connect(suckGain);
    suckGain.connect(this.master);
    suck.start(now);
    suck.stop(now + 0.11);

    // 2. Massive sub-bass impact drop (starts right on impact frame at +0.08s)
    const boomStart = now + 0.08;
    const sub = this.ctx.createOscillator();
    const subGain = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(145, boomStart);
    sub.frequency.exponentialRampToValueAtTime(32, boomStart + 0.65);
    sub.frequency.exponentialRampToValueAtTime(22, boomStart + 1.8);
    subGain.gain.setValueAtTime(0.001, boomStart);
    subGain.gain.linearRampToValueAtTime(0.95, boomStart + 0.012);
    subGain.gain.exponentialRampToValueAtTime(0.001, boomStart + 1.9);
    sub.connect(subGain);
    subGain.connect(this.master);
    sub.start(boomStart);
    sub.stop(boomStart + 1.95);

    // 3. Shockwave noise roar
    if (this.noiseBuffer) {
      const noise = this.ctx.createBufferSource();
      noise.buffer = this.noiseBuffer;

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(3600, boomStart);
      filter.frequency.exponentialRampToValueAtTime(160, boomStart + 1.6);

      const nGain = this.ctx.createGain();
      nGain.gain.setValueAtTime(0.001, boomStart);
      nGain.gain.linearRampToValueAtTime(0.58, boomStart + 0.018);
      nGain.gain.exponentialRampToValueAtTime(0.001, boomStart + 1.75);

      noise.connect(filter);
      filter.connect(nGain);
      nGain.connect(this.master);
      noise.start(boomStart, 0, 1.85);
    }

    // 4. Shimmering imaginary mass chord (fifth + octave)
    const freqs = [220, 330, 440, 659.25];
    freqs.forEach((f, idx) => {
      const osc = this.ctx.createOscillator();
      const gain = this.ctx.createGain();
      osc.type = idx % 2 === 0 ? 'triangle' : 'sine';
      osc.frequency.setValueAtTime(f, boomStart);
      osc.frequency.exponentialRampToValueAtTime(f * 0.94, boomStart + 1.65);

      gain.gain.setValueAtTime(0.001, boomStart);
      gain.gain.linearRampToValueAtTime(0.095 / (idx * 0.45 + 1), boomStart + 0.06);
      gain.gain.exponentialRampToValueAtTime(0.001, boomStart + 1.7);

      osc.connect(gain);
      gain.connect(this.master);
      osc.start(boomStart);
      osc.stop(boomStart + 1.75);
    });
  }

  playSlash(pitch = 1) {
    if (!this.initialized || !this.ctx || !this.enabled || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;

    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 4.2;
    filter.frequency.setValueAtTime(3400 * pitch, now);
    filter.frequency.exponentialRampToValueAtTime(420 * pitch, now + 0.16);

    const gain = this.ctx.createGain();
    gain.gain.setValueAtTime(0.001, now);
    gain.gain.linearRampToValueAtTime(0.38, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.001, now + 0.18);

    src.connect(filter);
    filter.connect(gain);
    gain.connect(this.master);
    src.start(now, Math.random() * 0.6, 0.2);

    const blade = this.ctx.createOscillator();
    const bg = this.ctx.createGain();
    blade.type = 'sawtooth';
    blade.frequency.setValueAtTime(980 * pitch, now);
    blade.frequency.exponentialRampToValueAtTime(160 * pitch, now + 0.12);
    bg.gain.setValueAtTime(0.001, now);
    bg.gain.linearRampToValueAtTime(0.11, now + 0.006);
    bg.gain.exponentialRampToValueAtTime(0.001, now + 0.14);
    blade.connect(bg);
    bg.connect(this.master);
    blade.start(now);
    blade.stop(now + 0.16);
  }

  playCleaveFlurry() {
    for (let i = 0; i < 6; i++) {
      setTimeout(() => this.playSlash(0.85 + Math.random() * 0.55), i * 52);
    }
  }

  playFuga() {
    if (!this.initialized || !this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    // Igniting flame whoosh + heavy furnace roar
    const sub = this.ctx.createOscillator();
    const sg = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(160, now);
    sub.frequency.exponentialRampToValueAtTime(34, now + 1.1);
    sg.gain.setValueAtTime(0.001, now);
    sg.gain.linearRampToValueAtTime(0.75, now + 0.08);
    sg.gain.exponentialRampToValueAtTime(0.001, now + 1.35);
    sub.connect(sg);
    sg.connect(this.master);
    sub.start(now);
    sub.stop(now + 1.4);

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.setValueAtTime(280, now);
      filter.frequency.exponentialRampToValueAtTime(3800, now + 0.22);
      filter.frequency.exponentialRampToValueAtTime(200, now + 1.45);
      const g = this.ctx.createGain();
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.55, now + 0.12);
      g.gain.exponentialRampToValueAtTime(0.001, now + 1.5);
      src.connect(filter);
      filter.connect(g);
      g.connect(this.master);
      src.start(now, 0, 1.55);
    }
  }

  playDivergentFist() {
    if (!this.initialized || !this.ctx || !this.enabled) return;
    const hit = (delay, freq, vol) => {
      const now = this.ctx.currentTime + delay;
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = 'sine';
      o.frequency.setValueAtTime(freq, now);
      o.frequency.exponentialRampToValueAtTime(34, now + 0.24);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(vol, now + 0.008);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.28);
      o.connect(g);
      g.connect(this.master);
      o.start(now);
      o.stop(now + 0.3);
    };
    hit(0, 175, 0.55);
    hit(0.24, 240, 0.72); // delayed cursed energy second impact
  }

  playBlackFlash() {
    if (!this.initialized || !this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    // Spatial crack + vacuum + thunderous red-black bass punch
    const snap = this.ctx.createOscillator();
    const snapG = this.ctx.createGain();
    snap.type = 'square';
    snap.frequency.setValueAtTime(880, now);
    snap.frequency.exponentialRampToValueAtTime(55, now + 0.09);
    snapG.gain.setValueAtTime(0.001, now);
    snapG.gain.linearRampToValueAtTime(0.28, now + 0.004);
    snapG.gain.exponentialRampToValueAtTime(0.001, now + 0.11);
    snap.connect(snapG);
    snapG.connect(this.master);
    snap.start(now);
    snap.stop(now + 0.12);

    const boomAt = now + 0.055;
    const sub = this.ctx.createOscillator();
    const subG = this.ctx.createGain();
    sub.type = 'sine';
    sub.frequency.setValueAtTime(190, boomAt);
    sub.frequency.exponentialRampToValueAtTime(24, boomAt + 0.75);
    subG.gain.setValueAtTime(0.001, boomAt);
    subG.gain.linearRampToValueAtTime(0.95, boomAt + 0.01);
    subG.gain.exponentialRampToValueAtTime(0.001, boomAt + 0.9);
    sub.connect(subG);
    subG.connect(this.master);
    sub.start(boomAt);
    sub.stop(boomAt + 0.95);

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const filter = this.ctx.createBiquadFilter();
      filter.type = 'bandpass';
      filter.Q.value = 1.4;
      filter.frequency.setValueAtTime(4200, boomAt);
      filter.frequency.exponentialRampToValueAtTime(180, boomAt + 0.7);
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.001, boomAt);
      ng.gain.linearRampToValueAtTime(0.55, boomAt + 0.008);
      ng.gain.exponentialRampToValueAtTime(0.001, boomAt + 0.78);
      src.connect(filter);
      filter.connect(ng);
      ng.connect(this.master);
      src.start(boomAt, 0, 0.85);
    }
  }

  playMahoragaWheel() {
    if (!this.initialized || !this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    // Iconic metallic dharma wheel KLANK
    [220, 331, 662, 1180].forEach((f, idx) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = idx % 2 === 0 ? 'triangle' : 'square';
      o.frequency.setValueAtTime(f, now);
      o.frequency.exponentialRampToValueAtTime(f * 0.96, now + 0.45);
      const filt = this.ctx.createBiquadFilter();
      filt.type = 'bandpass';
      filt.frequency.value = f * 1.4;
      filt.Q.value = 5.0;
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.22 / (idx + 1), now + 0.006);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.48);
      o.connect(filt);
      filt.connect(g);
      g.connect(this.master);
      o.start(now);
      o.stop(now + 0.52);
    });
  }

  playNueThunder() {
    if (!this.initialized || !this.ctx || !this.enabled) return;
    this.playCrack(1.1);
    setTimeout(() => this.playCrack(0.85), 90);
    setTimeout(() => this.playCrack(0.7), 190);
    const now = this.ctx.currentTime;
    const sub = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    sub.type = 'sawtooth';
    sub.frequency.setValueAtTime(140, now);
    sub.frequency.exponentialRampToValueAtTime(32, now + 0.55);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.24, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.6);
    sub.connect(g);
    g.connect(this.master);
    sub.start(now);
    sub.stop(now + 0.64);
  }

  playCursedSpeech() {
    if (!this.initialized || !this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    // Resonant command pulse
    [130, 195, 260, 520].forEach((f, i) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = i === 0 ? 'sine' : 'triangle';
      o.frequency.setValueAtTime(f, now);
      o.frequency.exponentialRampToValueAtTime(f * 0.78, now + 0.65);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.24 / (i * 0.6 + 1), now + 0.012);
      g.gain.exponentialRampToValueAtTime(0.001, now + 0.72);
      o.connect(g);
      g.connect(this.master);
      o.start(now);
      o.stop(now + 0.75);
    });
  }

  playLoveBeam() {
    if (!this.initialized || !this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const osc = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    const g = this.ctx.createGain();
    osc.type = 'sawtooth';
    osc2.type = 'triangle';
    osc.frequency.setValueAtTime(110, now);
    osc.frequency.exponentialRampToValueAtTime(220, now + 0.16);
    osc.frequency.exponentialRampToValueAtTime(92, now + 1.4);
    osc2.frequency.setValueAtTime(330, now);
    osc2.frequency.exponentialRampToValueAtTime(660, now + 0.22);
    osc2.frequency.exponentialRampToValueAtTime(260, now + 1.4);
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'lowpass';
    filt.frequency.setValueAtTime(3200, now);
    filt.frequency.exponentialRampToValueAtTime(340, now + 1.45);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.32, now + 0.05);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.5);
    osc.connect(filt);
    osc2.connect(filt);
    filt.connect(g);
    g.connect(this.master);
    osc.start(now);
    osc2.start(now);
    osc.stop(now + 1.55);
    osc2.stop(now + 1.55);

    if (this.noiseBuffer) {
      const src = this.ctx.createBufferSource();
      src.buffer = this.noiseBuffer;
      const ng = this.ctx.createGain();
      ng.gain.setValueAtTime(0.001, now);
      ng.gain.linearRampToValueAtTime(0.42, now + 0.04);
      ng.gain.exponentialRampToValueAtTime(0.001, now + 1.4);
      src.connect(filt);
      ng.connect(this.master);
      src.start(now, 0, 1.45);
    }
  }

  playUzumaki() {
    if (!this.initialized || !this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    const o = this.ctx.createOscillator();
    const lfo = this.ctx.createOscillator();
    const lfoG = this.ctx.createGain();
    const g = this.ctx.createGain();
    o.type = 'sawtooth';
    o.frequency.setValueAtTime(75, now);
    o.frequency.exponentialRampToValueAtTime(240, now + 0.55);
    o.frequency.exponentialRampToValueAtTime(42, now + 1.3);
    lfo.frequency.value = 14;
    lfoG.gain.value = 28;
    lfo.connect(lfoG);
    lfoG.connect(o.frequency);
    const filt = this.ctx.createBiquadFilter();
    filt.type = 'bandpass';
    filt.Q.value = 3.2;
    filt.frequency.setValueAtTime(260, now);
    filt.frequency.exponentialRampToValueAtTime(2100, now + 0.55);
    filt.frequency.exponentialRampToValueAtTime(160, now + 1.3);
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.42, now + 0.14);
    g.gain.exponentialRampToValueAtTime(0.001, now + 1.35);
    o.connect(filt);
    filt.connect(g);
    g.connect(this.master);
    o.start(now);
    lfo.start(now);
    o.stop(now + 1.4);
    lfo.stop(now + 1.4);
  }

  playPiercingBlood() {
    if (!this.initialized || !this.ctx || !this.enabled || !this.noiseBuffer) return;
    const now = this.ctx.currentTime;
    const src = this.ctx.createBufferSource();
    src.buffer = this.noiseBuffer;
    const filter = this.ctx.createBiquadFilter();
    filter.type = 'bandpass';
    filter.Q.value = 6;
    filter.frequency.setValueAtTime(4800, now);
    filter.frequency.exponentialRampToValueAtTime(780, now + 0.55);
    const g = this.ctx.createGain();
    g.gain.setValueAtTime(0.001, now);
    g.gain.linearRampToValueAtTime(0.48, now + 0.008);
    g.gain.exponentialRampToValueAtTime(0.001, now + 0.62);
    src.connect(filter);
    filter.connect(g);
    g.connect(this.master);
    src.start(now, 0, 0.65);

    const whistle = this.ctx.createOscillator();
    const wg = this.ctx.createGain();
    whistle.type = 'sine';
    whistle.frequency.setValueAtTime(1600, now);
    whistle.frequency.exponentialRampToValueAtTime(280, now + 0.35);
    wg.gain.setValueAtTime(0.001, now);
    wg.gain.linearRampToValueAtTime(0.18, now + 0.006);
    wg.gain.exponentialRampToValueAtTime(0.001, now + 0.4);
    whistle.connect(wg);
    wg.connect(this.master);
    whistle.start(now);
    whistle.stop(now + 0.42);
  }

  playRatioCrit() {
    if (!this.initialized || !this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    // Crisp clock tick -> golden glass shatter hit
    const tick = this.ctx.createOscillator();
    const tg = this.ctx.createGain();
    tick.type = 'triangle';
    tick.frequency.setValueAtTime(2200, now);
    tick.frequency.exponentialRampToValueAtTime(1100, now + 0.05);
    tg.gain.setValueAtTime(0.001, now);
    tg.gain.linearRampToValueAtTime(0.24, now + 0.004);
    tg.gain.exponentialRampToValueAtTime(0.001, now + 0.07);
    tick.connect(tg);
    tg.connect(this.master);
    tick.start(now);
    tick.stop(now + 0.08);

    this.playSlash(1.4);
    const hit = this.ctx.createOscillator();
    const hg = this.ctx.createGain();
    hit.type = 'sine';
    hit.frequency.setValueAtTime(320, now + 0.04);
    hit.frequency.exponentialRampToValueAtTime(42, now + 0.36);
    hg.gain.setValueAtTime(0.001, now + 0.04);
    hg.gain.linearRampToValueAtTime(0.62, now + 0.048);
    hg.gain.exponentialRampToValueAtTime(0.001, now + 0.42);
    hit.connect(hg);
    hg.connect(this.master);
    hit.start(now + 0.04);
    hit.stop(now + 0.44);
  }

  playDomainExpand() {
    if (!this.initialized || !this.ctx || !this.enabled) return;
    const now = this.ctx.currentTime;
    // Deep temple gong + cosmic chord swell
    [110, 165, 220, 329.63].forEach((f, i) => {
      const o = this.ctx.createOscillator();
      const g = this.ctx.createGain();
      o.type = i === 0 ? 'sine' : 'triangle';
      o.frequency.setValueAtTime(f * 0.92, now);
      o.frequency.exponentialRampToValueAtTime(f, now + 0.35);
      o.frequency.exponentialRampToValueAtTime(f * 0.98, now + 2.2);
      g.gain.setValueAtTime(0.001, now);
      g.gain.linearRampToValueAtTime(0.24 / (i * 0.55 + 1), now + 0.08);
      g.gain.exponentialRampToValueAtTime(0.001, now + 2.3);
      o.connect(g);
      g.connect(this.master);
      o.start(now);
      o.stop(now + 2.4);
    });
  }

  dispose() {
    if (this.ctx) {
      this.ctx.close().catch(() => {});
      this.ctx = null;
    }
    this.initialized = false;
  }
}
