import { HAND_CONNECTIONS } from './tracker.js';
import { JJKTechniqueEffects } from './effects.js';

/**
 * High-craft Canvas2D VFX engine for Cursed Technique Lapse: Blue (蒼),
 * Reversal: Red (赫), Merge Convergence, Hollow Technique: Purple (茈),
 * and signature powers/Domain Expansions across major JJK characters.
 */
export class HollowPurpleVFX {
  constructor() {
    this.particles = [];
    this.rings = [];
    this.bolts = [];
    this.speedLines = [];
    this.kanjiFlashes = [];

    this.time = 0;
    this.shakeAmount = 0;
    this.flashAlpha = 0;
    this.impactFrameTimer = 0;
    this.impactOrigin = { x: 0.5, y: 0.5 };
    this.voidDarkness = 0;

    // Active expanding purple sphere state
    this.blast = null;
    this.fx = new JJKTechniqueEffects(this);

    // Pre-rendered glow sprites for fast additive blending at 60fps
    this.sprites = {
      blue: this._makeGlowSprite([
        [0, 'rgba(255, 255, 255, 1)'],
        [0.16, 'rgba(170, 232, 255, 0.95)'],
        [0.42, 'rgba(28, 138, 255, 0.58)'],
        [0.72, 'rgba(8, 52, 165, 0.18)'],
        [1, 'rgba(0, 12, 45, 0)']
      ]),
      red: this._makeGlowSprite([
        [0, 'rgba(255, 255, 255, 1)'],
        [0.16, 'rgba(255, 195, 190, 0.95)'],
        [0.4, 'rgba(255, 42, 72, 0.62)'],
        [0.7, 'rgba(155, 10, 32, 0.22)'],
        [1, 'rgba(40, 0, 8, 0)']
      ]),
      purple: this._makeGlowSprite([
        [0, 'rgba(255, 248, 255, 1)'],
        [0.18, 'rgba(224, 152, 255, 0.96)'],
        [0.44, 'rgba(150, 48, 255, 0.68)'],
        [0.72, 'rgba(72, 10, 155, 0.26)'],
        [1, 'rgba(16, 0, 40, 0)']
      ]),
      white: this._makeGlowSprite([
        [0, 'rgba(255,255,255,1)'],
        [0.35, 'rgba(245,235,255,0.6)'],
        [1, 'rgba(255,255,255,0)']
      ])
    };
  }

  _makeGlowSprite(stops) {
    const size = 256;
    const c = document.createElement('canvas');
    c.width = size;
    c.height = size;
    const g = c.getContext('2d');
    const grad = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
    for (const [offset, color] of stops) {
      grad.addColorStop(offset, color);
    }
    g.fillStyle = grad;
    g.fillRect(0, 0, size, size);
    return c;
  }

  /**
   * Computes pixel transform matching CSS object-fit: cover so hand landmarks
   * line up precisely with the visible camera image on any aspect ratio.
   */
  getCoverTransform(videoW, videoH, canvasW, canvasH) {
    if (!videoW || !videoH) {
      return { sx: 0, sy: 0, sw: canvasW, sh: canvasH, dx: 0, dy: 0, dw: canvasW, dh: canvasH };
    }
    const videoRatio = videoW / videoH;
    const canvasRatio = canvasW / canvasH;
    let dw = canvasW;
    let dh = canvasH;
    let dx = 0;
    let dy = 0;
    if (videoRatio > canvasRatio) {
      dw = canvasH * videoRatio;
      dx = (canvasW - dw) * 0.5;
    } else {
      dh = canvasW / videoRatio;
      dy = (canvasH - dh) * 0.5;
    }
    return { dx, dy, dw, dh };
  }

  mapNormalizedToCanvas(nx, ny, video, canvasW, canvasH) {
    if (video && video.videoWidth > 0 && video.videoHeight > 0) {
      const t = this.getCoverTransform(video.videoWidth, video.videoHeight, canvasW, canvasH);
      return { x: t.dx + nx * t.dw, y: t.dy + ny * t.dh };
    }
    return { x: nx * canvasW, y: ny * canvasH };
  }

  triggerKanji(kanji, x, y, color, size = 140) {
    this.kanjiFlashes.push({
      kanji,
      x,
      y,
      color,
      size,
      life: 0,
      maxLife: kanji === '茈' ? 1.45 : 0.72
    });
  }

  triggerRing(x, y, startR, endR, color, lineWidth = 4, duration = 0.55) {
    this.rings.push({ x, y, startR, endR, color, lineWidth, life: 0, maxLife: duration });
  }

  /**
   * Unleashes Cursed Technique Lapse: Blue — Maximum Output (蒼・最大出力).
   * Pulls ambient particles inward into a roaring azure gravitational singularity.
   */
  triggerBlueVortex(x, y, canvasW, canvasH) {
    const maxDim = Math.max(canvasW, canvasH);
    this.shakeAmount = Math.max(this.shakeAmount, 14);
    this.triggerKanji('蒼', x, y, '#63c8ff', Math.min(220, maxDim * 0.22));

    // Collapsing inward rings (startR > endR!)
    this.triggerRing(x, y, maxDim * 0.48, 22, 'rgba(92, 210, 255, 0.85)', 6, 0.55);
    this.triggerRing(x, y, maxDim * 0.34, 14, 'rgba(22, 130, 255, 0.72)', 4, 0.42);
    this.triggerRing(x, y, maxDim * 0.6, 40, 'rgba(205, 244, 255, 0.45)', 2.5, 0.72);

    // Pull existing particles sharply toward the Blue vortex!
    for (const p of this.particles) {
      p.pullTo = { x, y, strength: 1650 };
      p.maxLife = Math.max(p.maxLife, p.life + 0.75);
    }

    // Spawn spiraling cyan gravity streams
    for (let i = 0; i < 110; i++) {
      const angle = Math.random() * Math.PI * 2;
      const dist = 120 + Math.random() * maxDim * 0.42;
      const tangent = angle + Math.PI * 0.58;
      const speed = 120 + Math.random() * 210;
      this.particles.push({
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist,
        vx: Math.cos(tangent) * speed,
        vy: Math.sin(tangent) * speed,
        size: 5 + Math.random() * 14,
        life: 0,
        maxLife: 0.55 + Math.random() * 0.6,
        drag: 0.96,
        color: Math.random() < 0.78 ? 'blue' : 'white',
        pullTo: { x, y, strength: 1950 },
        streak: true
      });
    }

    for (let i = 0; i < 10; i++) {
      const a = (Math.PI * 2 * i) / 10 + Math.random() * 0.3;
      this._spawnLightning(
        x + Math.cos(a) * (120 + Math.random() * 140),
        y + Math.sin(a) * (120 + Math.random() * 140),
        x,
        y,
        i % 2 === 0 ? '#a8eaff' : '#2e9dff',
        7,
        22
      );
    }
  }

  /**
   * Unleashes Cursed Technique Reversal: Red (赫) repulsion shockwave blast.
   */
  triggerRedBlast(x, y, canvasW, canvasH, dirX = 0, dirY = 0) {
    const maxDim = Math.max(canvasW, canvasH);
    this.shakeAmount = Math.max(this.shakeAmount, 22);
    this.flashAlpha = Math.max(this.flashAlpha, 0.38);
    this.triggerKanji('赫', x, y, '#ff5c77', Math.min(220, maxDim * 0.22));

    // Expanding crimson shockwaves
    this.triggerRing(x, y, 16, maxDim * 0.62, 'rgba(255, 220, 220, 0.92)', 9, 0.42);
    this.triggerRing(x, y, 12, maxDim * 0.82, 'rgba(255, 42, 74, 0.86)', 5, 0.65);
    this.triggerRing(x, y, 8, maxDim * 0.96, 'rgba(180, 12, 42, 0.55)', 3, 0.88);

    // Repel existing particles violently away from the Red palm!
    for (const p of this.particles) {
      const dx = p.x - x;
      const dy = p.y - y;
      const d = Math.max(18, Math.hypot(dx, dy));
      p.pullTo = null;
      p.vx += (dx / d) * 760 + dirX * 180;
      p.vy += (dy / d) * 760 + dirY * 180;
      p.streak = true;
    }

    // Explosive burst of fiery crimson repulsion streaks
    for (let i = 0; i < 130; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (220 + Math.random() * 680) * (maxDim / 1100);
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed + dirX * 260,
        vy: Math.sin(angle) * speed + dirY * 260,
        size: 5 + Math.random() * 17,
        life: 0,
        maxLife: 0.38 + Math.random() * 0.68,
        drag: 0.93 + Math.random() * 0.03,
        color: Math.random() < 0.72 ? 'red' : 'white',
        streak: true
      });
    }

    for (let i = 0; i < 12; i++) {
      const a = (Math.PI * 2 * i) / 12 + (Math.random() - 0.5) * 0.25;
      const len = 140 + Math.random() * 240;
      this._spawnLightning(
        x,
        y,
        x + Math.cos(a) * len,
        y + Math.sin(a) * len,
        i % 2 === 0 ? '#ffd0d4' : '#ff2e52',
        6,
        24
      );
    }
  }

  /**
   * Fires the full Hollow Technique: Purple (虚式「茈」) detonation sequence.
   */
  triggerHollowPurple(x, y, canvasW, canvasH) {
    const maxDim = Math.max(canvasW, canvasH);
    this.impactFrameTimer = 0.11;
    this.impactOrigin = { x: x / canvasW, y: y / canvasH };
    this.shakeAmount = 32;
    this.flashAlpha = 0.95;

    this.blast = {
      x,
      y,
      life: 0,
      maxLife: 2.35,
      radius: 26,
      targetRadius: maxDim * 0.92
    };

    // Kanji watermark seared into the detonation epicenter
    this.triggerKanji('茈', x, y, '#f4d9ff', Math.min(280, maxDim * 0.28));

    // Shockwave rings
    this.triggerRing(x, y, 20, maxDim * 0.75, 'rgba(255, 255, 255, 0.92)', 10, 0.52);
    this.triggerRing(x, y, 16, maxDim * 0.95, 'rgba(202, 108, 255, 0.88)', 6, 0.85);
    this.triggerRing(x, y, 10, maxDim * 1.12, 'rgba(110, 32, 235, 0.65)', 3, 1.15);

    // Massive radial burst of purple/white/blue/red imaginary mass embers
    for (let i = 0; i < 210; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (140 + Math.random() * 780) * (maxDim / 1100);
      const roll = Math.random();
      const color =
        roll < 0.52 ? 'purple' : roll < 0.78 ? 'white' : roll < 0.89 ? 'blue' : 'red';
      this.particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 6 + Math.random() * 22,
        life: 0,
        maxLife: 0.55 + Math.random() * 1.35,
        drag: 0.94 + Math.random() * 0.035,
        color,
        streak: true
      });
    }

    // Generate stark radial anime speed lines
    this.speedLines = [];
    for (let i = 0; i < 72; i++) {
      const angle = (Math.PI * 2 * i) / 72 + (Math.random() - 0.5) * 0.06;
      this.speedLines.push({
        angle,
        inner: 60 + Math.random() * 180,
        width: 1.5 + Math.random() * 5,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.55
      });
    }
  }

  _spawnOrbitParticle(x, y, color, mode, baseRadius) {
    if (this.particles.length > 520) return;
    const angle = Math.random() * Math.PI * 2;
    if (mode === 'inward') {
      // Blue gravity pull: spawn outer, curve inward
      const dist = baseRadius * (1.2 + Math.random() * 1.9);
      const speed = 75 + Math.random() * 90;
      const tangent = angle + Math.PI * 0.62;
      this.particles.push({
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist,
        vx: -Math.cos(angle) * speed + Math.cos(tangent) * speed * 0.45,
        vy: -Math.sin(angle) * speed + Math.sin(tangent) * speed * 0.45,
        size: 4 + Math.random() * 11,
        life: 0,
        maxLife: 0.45 + Math.random() * 0.45,
        drag: 0.98,
        color,
        pullTo: { x, y, strength: 650 }
      });
    } else if (mode === 'outward') {
      // Red repulsion burst: spawn near core, blast outward
      const dist = baseRadius * (0.2 + Math.random() * 0.55);
      const speed = 135 + Math.random() * 210;
      this.particles.push({
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        size: 4 + Math.random() * 12,
        life: 0,
        maxLife: 0.35 + Math.random() * 0.42,
        drag: 0.95,
        color,
        streak: true
      });
    } else {
      // Purple vortex swirl
      const dist = baseRadius * (0.6 + Math.random() * 1.8);
      const speed = 120 + Math.random() * 190;
      const tangent = angle + Math.PI * 0.5;
      this.particles.push({
        x: x + Math.cos(angle) * dist,
        y: y + Math.sin(angle) * dist,
        vx: Math.cos(tangent) * speed,
        vy: Math.sin(tangent) * speed,
        size: 6 + Math.random() * 16,
        life: 0,
        maxLife: 0.4 + Math.random() * 0.45,
        drag: 0.96,
        color,
        pullTo: { x, y, strength: 920 }
      });
    }
  }

  _spawnLightning(x1, y1, x2, y2, color = '#e4b0ff', segments = 8, jitter = 22) {
    const pts = [{ x: x1, y: y1 }];
    const dx = x2 - x1;
    const dy = y2 - y1;
    const len = Math.max(1, Math.hypot(dx, dy));
    const nx = -dy / len;
    const ny = dx / len;
    for (let i = 1; i < segments; i++) {
      const t = i / segments;
      const offset = (Math.random() - 0.5) * 2 * jitter * Math.sin(t * Math.PI);
      pts.push({
        x: x1 + dx * t + nx * offset,
        y: y1 + dy * t + ny * offset
      });
    }
    pts.push({ x: x2, y: y2 });
    this.bolts.push({ pts, color, life: 0, maxLife: 0.1 + Math.random() * 0.08 });
  }

  update(dt, state, width = window.innerWidth, height = window.innerHeight) {
    this.time += dt;
    this.shakeAmount *= Math.pow(0.015, dt);
    if (this.shakeAmount < 0.2) this.shakeAmount = 0;

    this.flashAlpha = Math.max(0, this.flashAlpha - dt * 2.4);
    if (this.impactFrameTimer > 0) {
      this.impactFrameTimer = Math.max(0, this.impactFrameTimer - dt);
    }
    this.fx.update(dt, width, height, state.midPos || state.bluePos || state.redPos);

    // Target ambient darkness based on active technique
    let targetDark = 0;
    if (state.blueLevel > 0.05 || state.redLevel > 0.05) targetDark = 0.22;
    if (state.mergeCharge > 0.05) targetDark = 0.25 + state.mergeCharge * 0.42;
    if (this.blast) targetDark = Math.max(targetDark, 0.65 * (1 - this.blast.life / this.blast.maxLife));
    this.voidDarkness += (targetDark - this.voidDarkness) * Math.min(1, dt * 6);

    // Emit orb particles
    if (state.bluePos && state.blueLevel > 0.05 && state.mergeCharge < 0.92) {
      const count = state.mergeCharge > 0.1 ? 3 : 2;
      for (let i = 0; i < count; i++) {
        this._spawnOrbitParticle(
          state.bluePos.x,
          state.bluePos.y,
          Math.random() < 0.8 ? 'blue' : 'white',
          'inward',
          state.blueRadius
        );
      }
      if (Math.random() < 0.18) {
        const a = Math.random() * Math.PI * 2;
        this._spawnLightning(
          state.bluePos.x + Math.cos(a) * state.blueRadius * 0.45,
          state.bluePos.y + Math.sin(a) * state.blueRadius * 0.45,
          state.bluePos.x + Math.cos(a + 1.2) * state.blueRadius * 1.15,
          state.bluePos.y + Math.sin(a + 1.2) * state.blueRadius * 1.15,
          '#7bd8ff',
          5,
          12
        );
      }
    }

    if (state.redPos && state.redLevel > 0.05 && state.mergeCharge < 0.92) {
      const count = state.mergeCharge > 0.1 ? 3 : 2;
      for (let i = 0; i < count; i++) {
        this._spawnOrbitParticle(
          state.redPos.x,
          state.redPos.y,
          Math.random() < 0.82 ? 'red' : 'white',
          'outward',
          state.redRadius
        );
      }
      if (Math.random() < 0.08) {
        this.triggerRing(
          state.redPos.x,
          state.redPos.y,
          state.redRadius * 0.55,
          state.redRadius * 2.15,
          'rgba(255, 68, 92, 0.55)',
          2.2,
          0.42
        );
      }
      if (Math.random() < 0.22) {
        const a = Math.random() * Math.PI * 2;
        this._spawnLightning(
          state.redPos.x + Math.cos(a) * state.redRadius * 0.35,
          state.redPos.y + Math.sin(a) * state.redRadius * 0.35,
          state.redPos.x + Math.cos(a) * state.redRadius * 1.65,
          state.redPos.y + Math.sin(a) * state.redRadius * 1.65,
          '#ff8a9b',
          5,
          14
        );
      }
    }

    // Merge arcs & Purple singularity charging particles
    if (state.mergeCharge > 0.05 && state.midPos) {
      if (state.bluePos && state.redPos && state.mergeCharge < 0.95) {
        if (Math.random() < 0.45 + state.mergeCharge * 0.45) {
          this._spawnLightning(
            state.bluePos.x,
            state.bluePos.y,
            state.redPos.x,
            state.redPos.y,
            state.mergeCharge > 0.5 ? '#e8b6ff' : '#c8a8ff',
            7,
            18 + state.mergeCharge * 20
          );
        }
      }
      const pCount = Math.ceil(2 + state.mergeCharge * 4);
      for (let i = 0; i < pCount; i++) {
        this._spawnOrbitParticle(
          state.midPos.x,
          state.midPos.y,
          Math.random() < 0.72 ? 'purple' : 'white',
          'swirl',
          state.purpleRadius
        );
      }
      if (state.mergeCharge > 0.35) {
        this.shakeAmount = Math.max(this.shakeAmount, state.mergeCharge * 6.5);
      }
    }

    // Update blast sphere
    if (this.blast) {
      this.blast.life += dt;
      const p = Math.min(1, this.blast.life / 0.48);
      const eased = 1 - Math.pow(1 - p, 4);
      this.blast.radius = 26 + (this.blast.targetRadius - 26) * eased;

      if (this.blast.life < 1.1 && Math.random() < 0.7) {
        const a = Math.random() * Math.PI * 2;
        const r = this.blast.radius * (0.6 + Math.random() * 0.45);
        this._spawnLightning(
          this.blast.x + Math.cos(a) * r * 0.2,
          this.blast.y + Math.sin(a) * r * 0.2,
          this.blast.x + Math.cos(a + (Math.random() - 0.5) * 0.6) * r,
          this.blast.y + Math.sin(a + (Math.random() - 0.5) * 0.6) * r,
          Math.random() < 0.5 ? '#f5e4ff' : '#b85eff',
          7,
          28
        );
      }

      if (this.blast.life >= this.blast.maxLife) {
        this.blast = null;
      }
    }

    // Update particles
    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.life += dt;
      if (p.life >= p.maxLife) {
        this.particles.splice(i, 1);
        continue;
      }
      if (p.pullTo) {
        const dx = p.pullTo.x - p.x;
        const dy = p.pullTo.y - p.y;
        const d = Math.max(24, Math.hypot(dx, dy));
        const accel = p.pullTo.strength / d;
        p.vx += (dx / d) * accel * dt * 28;
        p.vy += (dy / d) * accel * dt * 28;
      }
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      const damp = Math.pow(p.drag, dt * 60);
      p.vx *= damp;
      p.vy *= damp;
    }

    // Update rings
    for (let i = this.rings.length - 1; i >= 0; i--) {
      this.rings[i].life += dt;
      if (this.rings[i].life >= this.rings[i].maxLife) {
        this.rings.splice(i, 1);
      }
    }

    // Update bolts
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      this.bolts[i].life += dt;
      if (this.bolts[i].life >= this.bolts[i].maxLife) {
        this.bolts.splice(i, 1);
      }
    }

    // Update speed lines
    for (let i = this.speedLines.length - 1; i >= 0; i--) {
      this.speedLines[i].life += dt;
      if (this.speedLines[i].life >= this.speedLines[i].maxLife) {
        this.speedLines.splice(i, 1);
      }
    }

    // Update kanji flashes
    for (let i = this.kanjiFlashes.length - 1; i >= 0; i--) {
      this.kanjiFlashes[i].life += dt;
      if (this.kanjiFlashes[i].life >= this.kanjiFlashes[i].maxLife) {
        this.kanjiFlashes.splice(i, 1);
      }
    }
  }

  render(ctx, width, height, { video, mirror, hasCamera, showSkeleton, trackerSnap, state }) {
    ctx.save();

    // Screen shake transform
    if (this.shakeAmount > 0.2) {
      const sx = (Math.random() - 0.5) * 2 * this.shakeAmount;
      const sy = (Math.random() - 0.5) * 2 * this.shakeAmount;
      ctx.translate(sx, sy);
    }

    // 1. Draw Camera Feed OR Atmospheric Interactive Void Stage
    if (hasCamera && video && video.readyState >= 2) {
      const t = this.getCoverTransform(video.videoWidth, video.videoHeight, width, height);
      ctx.save();
      if (mirror) {
        ctx.translate(width, 0);
        ctx.scale(-1, 1);
      }
      // Subtle cinematic contrast grade while preserving natural skin tones
      ctx.filter =
        this.voidDarkness > 0.35
          ? `contrast(${1 + this.voidDarkness * 0.22}) saturate(${1.05 - this.voidDarkness * 0.22})`
          : 'contrast(1.04)';
      ctx.drawImage(video, t.dx, t.dy, t.dw, t.dh);
      ctx.restore();
      ctx.filter = 'none';
    } else {
      // Sleek studio dark background for Interactive (no-camera) mode
      const bg = ctx.createRadialGradient(
        width * 0.5,
        height * 0.48,
        Math.min(width, height) * 0.08,
        width * 0.5,
        height * 0.5,
        Math.max(width, height) * 0.78
      );
      bg.addColorStop(0, '#161420');
      bg.addColorStop(0.55, '#0b0a12');
      bg.addColorStop(1, '#040407');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, width, height);

      // Faint subtle ambient horizon shimmer
      ctx.fillStyle = 'rgba(255, 255, 255, 0.018)';
      for (let i = 0; i < 14; i++) {
        const px = ((i * 197.3 + this.time * 8) % width);
        const py = ((i * 113.7 + Math.sin(this.time * 0.4 + i) * 32) % height);
        ctx.beginPath();
        ctx.arc(px, py, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2. Ambient Darkness & Volumetric Cursed Energy Rim Lighting
    if (this.voidDarkness > 0.01) {
      ctx.fillStyle = `rgba(6, 3, 14, ${Math.min(0.84, this.voidDarkness)})`;
      ctx.fillRect(-40, -40, width + 80, height + 80);
    }

    // 2b. Persistent Domain Expansion background layers
    this.fx.renderBackgroundDomain(ctx, width, height, this.time);

    ctx.save();
    ctx.globalCompositeOperation = 'screen';
    if (state.bluePos && state.blueLevel > 0.02) {
      const r = state.blueRadius * 5.2;
      ctx.globalAlpha = state.blueLevel * 0.36;
      ctx.drawImage(this.sprites.blue, state.bluePos.x - r, state.bluePos.y - r, r * 2, r * 2);
    }
    if (state.redPos && state.redLevel > 0.02) {
      const r = state.redRadius * 5.2;
      ctx.globalAlpha = state.redLevel * 0.36;
      ctx.drawImage(this.sprites.red, state.redPos.x - r, state.redPos.y - r, r * 2, r * 2);
    }
    if (state.midPos && state.mergeCharge > 0.05) {
      const r = state.purpleRadius * (4.8 + state.mergeCharge * 2.5);
      ctx.globalAlpha = state.mergeCharge * 0.52;
      ctx.drawImage(this.sprites.purple, state.midPos.x - r, state.midPos.y - r, r * 2, r * 2);
    }
    ctx.restore();

    // 3. Optional Minimalist Hand Skeleton Overlay
    if (showSkeleton && trackerSnap) {
      this._drawSkeleton(ctx, trackerSnap.blue, '#4db8ff', video, width, height);
      this._drawSkeleton(ctx, trackerSnap.red, '#ff5c77', video, width, height);
    }

    // 4. Particles (Additive)
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const p of this.particles) {
      const t = p.life / p.maxLife;
      const alpha = (1 - t) * (1 - t * 0.45);
      const sprite = this.sprites[p.color] || this.sprites.purple;
      const s = p.size * (0.65 + (1 - t) * 0.65);
      ctx.globalAlpha = alpha;
      if (p.streak) {
        const speed = Math.hypot(p.vx, p.vy);
        if (speed > 90) {
          const angle = Math.atan2(p.vy, p.vx);
          ctx.save();
          ctx.translate(p.x, p.y);
          ctx.rotate(angle);
          ctx.drawImage(sprite, -s * 1.6, -s * 0.42, s * 3.2, s * 0.84);
          ctx.restore();
          continue;
        }
      }
      ctx.drawImage(sprite, p.x - s, p.y - s, s * 2, s * 2);
    }
    ctx.restore();

    // 5. Lapse: Blue (蒼) & Reversal: Red (赫) Orbs
    if (state.bluePos && state.blueLevel > 0.02) {
      this._drawBlueOrb(ctx, state.bluePos.x, state.bluePos.y, state.blueRadius, state.blueLevel);
    }
    if (state.redPos && state.redLevel > 0.02) {
      this._drawRedOrb(ctx, state.redPos.x, state.redPos.y, state.redRadius, state.redLevel);
    }

    // 6. Merge Convergence Ring & Hollow Purple Singularity Charge
    if (state.midPos && state.mergeCharge > 0.02 && !this.blast) {
      this._drawPurpleCharge(ctx, state.midPos.x, state.midPos.y, state.purpleRadius, state.mergeCharge);
    }

    // 7. Shockwave Rings
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    for (const r of this.rings) {
      const t = r.life / r.maxLife;
      const eased = 1 - Math.pow(1 - t, 3);
      const radius = r.startR + (r.endR - r.startR) * eased;
      ctx.beginPath();
      ctx.arc(r.x, r.y, radius, 0, Math.PI * 2);
      ctx.strokeStyle = r.color;
      ctx.globalAlpha = (1 - t) * 0.9;
      ctx.lineWidth = r.lineWidth * (1 - t * 0.7);
      ctx.stroke();
    }
    ctx.restore();

    // 8. Expanding Hollow Purple Imaginary Mass Blast
    if (this.blast) {
      this._drawHollowPurpleBlast(ctx, this.blast);
    }

    // 9. Lightning Bolts
    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    for (const b of this.bolts) {
      const alpha = 1 - b.life / b.maxLife;
      ctx.beginPath();
      b.pts.forEach((pt, idx) => {
        if (idx === 0) ctx.moveTo(pt.x, pt.y);
        else ctx.lineTo(pt.x, pt.y);
      });
      ctx.strokeStyle = b.color;
      ctx.globalAlpha = alpha * 0.65;
      ctx.lineWidth = 7;
      ctx.stroke();

      ctx.strokeStyle = '#ffffff';
      ctx.globalAlpha = alpha;
      ctx.lineWidth = 2.2;
      ctx.stroke();
    }
    ctx.restore();

    // 10. Radial Anime Speed Lines
    if (this.speedLines.length > 0) {
      const ox = this.impactOrigin.x * width;
      const oy = this.impactOrigin.y * height;
      const maxLen = Math.hypot(width, height);
      ctx.save();
      ctx.globalCompositeOperation = 'screen';
      for (const l of this.speedLines) {
        const t = l.life / l.maxLife;
        const inner = l.inner + t * 220;
        ctx.beginPath();
        ctx.moveTo(ox + Math.cos(l.angle) * inner, oy + Math.sin(l.angle) * inner);
        ctx.lineTo(ox + Math.cos(l.angle) * maxLen, oy + Math.sin(l.angle) * maxLen);
        ctx.strokeStyle = `rgba(242, 218, 255, ${(1 - t) * 0.72})`;
        ctx.lineWidth = l.width * (1 - t * 0.5);
        ctx.stroke();
      }
      ctx.restore();
    }

    // 10b. Character signature foreground VFX (slashes, beams, Mahoraga wheel, Uzumaki, Black Flash)
    this.fx.renderForeground(ctx, width, height, this.time);

    // 11. Brush Kanji Imprints (蒼 / 赫 / 茈 / etc.)
    for (const k of this.kanjiFlashes) {
      const t = k.life / k.maxLife;
      const scale = 0.8 + t * 0.45;
      const alpha = t < 0.14 ? t / 0.14 : Math.max(0, 1 - (t - 0.14) / 0.86);
      ctx.save();
      ctx.translate(k.x, k.y);
      ctx.scale(scale, scale);
      ctx.font = `900 ${k.size}px "Noto Serif JP", serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.shadowColor = k.color;
      ctx.shadowBlur = 32;
      ctx.fillStyle = `rgba(255, 255, 255, ${alpha * 0.82})`;
      ctx.fillText(k.kanji, 0, 0);
      ctx.restore();
    }

    // 12. Authentic Anime Sakuga Impact Frame (brief high-contrast B&W radial burst!)
    if (this.impactFrameTimer > 0) {
      const ox = this.impactOrigin.x * width;
      const oy = this.impactOrigin.y * height;
      const isInverted = this.impactFrameTimer > 0.055;
      ctx.save();
      ctx.fillStyle = isInverted ? 'rgba(250, 240, 255, 0.92)' : 'rgba(10, 0, 20, 0.92)';
      ctx.fillRect(-40, -40, width + 80, height + 80);

      // Stark manga ink radial spikes
      ctx.fillStyle = isInverted ? '#0c0018' : '#f4e6ff';
      const spikes = 36;
      const maxR = Math.hypot(width, height);
      for (let i = 0; i < spikes; i++) {
        const a = (Math.PI * 2 * i) / spikes + (isInverted ? 0 : 0.05);
        const inner = 70 + (i % 3) * 45;
        const spread = 0.025 + (i % 2) * 0.02;
        ctx.beginPath();
        ctx.moveTo(ox + Math.cos(a) * inner, oy + Math.sin(a) * inner);
        ctx.lineTo(ox + Math.cos(a - spread) * maxR, oy + Math.sin(a - spread) * maxR);
        ctx.lineTo(ox + Math.cos(a + spread) * maxR, oy + Math.sin(a + spread) * maxR);
        ctx.closePath();
        ctx.fill();
      }

      // Crisp void silhouette sphere right in the middle
      ctx.beginPath();
      ctx.arc(ox, oy, 76, 0, Math.PI * 2);
      ctx.fillStyle = isInverted ? '#1a0033' : '#ffffff';
      ctx.fill();
      ctx.restore();
    }

    // 13. Post-blast Flash Decay
    if (this.flashAlpha > 0.01 && this.impactFrameTimer <= 0) {
      ctx.fillStyle = `rgba(242, 224, 255, ${this.flashAlpha * 0.55})`;
      ctx.fillRect(-40, -40, width + 80, height + 80);
    }

    ctx.restore();
  }

  _drawBlueOrb(ctx, x, y, radius, level) {
    const pulse = 1 + Math.sin(this.time * 12) * 0.08;
    const r = radius * pulse * Math.min(1, level * 1.15);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Outer aura halo
    const auraR = r * 3.1;
    ctx.globalAlpha = 0.85 * level;
    ctx.drawImage(this.sprites.blue, x - auraR, y - auraR, auraR * 2, auraR * 2);

    // Swirling inward vortex arcs
    ctx.translate(x, y);
    for (let i = 0; i < 4; i++) {
      ctx.save();
      ctx.rotate(this.time * (3.6 + i * 0.8) * (i % 2 === 0 ? 1 : -1) + (i * Math.PI) / 2);
      ctx.beginPath();
      ctx.arc(0, 0, r * (1.05 + i * 0.24), 0, Math.PI * 1.18);
      ctx.strokeStyle = i % 2 === 0 ? 'rgba(130, 225, 255, 0.88)' : 'rgba(30, 140, 255, 0.72)';
      ctx.lineWidth = 2.6;
      ctx.stroke();
      ctx.restore();
    }

    // Dense singularity core
    const core = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r * 0.92);
    core.addColorStop(0, 'rgba(255, 255, 255, 1)');
    core.addColorStop(0.45, 'rgba(95, 210, 255, 0.96)');
    core.addColorStop(0.82, 'rgba(10, 95, 255, 0.85)');
    core.addColorStop(1, 'rgba(0, 25, 90, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.92, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawRedOrb(ctx, x, y, radius, level) {
    const pulse = 1 + Math.sin(this.time * 16 + 1.4) * 0.1;
    const r = radius * pulse * Math.min(1, level * 1.15);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';

    // Outer fiery halo
    const auraR = r * 3.1;
    ctx.globalAlpha = 0.88 * level;
    ctx.drawImage(this.sprites.red, x - auraR, y - auraR, auraR * 2, auraR * 2);

    // Jagged unstable corona spikes
    ctx.translate(x, y);
    ctx.rotate(-this.time * 2.8);
    ctx.beginPath();
    const teeth = 16;
    for (let i = 0; i <= teeth; i++) {
      const a = (Math.PI * 2 * i) / teeth;
      const rr = r * (i % 2 === 0 ? 1.38 + Math.sin(this.time * 20 + i) * 0.15 : 0.86);
      if (i === 0) ctx.moveTo(Math.cos(a) * rr, Math.sin(a) * rr);
      else ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.strokeStyle = 'rgba(255, 92, 114, 0.68)';
    ctx.lineWidth = 2.2;
    ctx.stroke();

    // Hot crimson core
    const core = ctx.createRadialGradient(0, 0, r * 0.06, 0, 0, r * 0.88);
    core.addColorStop(0, 'rgba(255, 255, 255, 1)');
    core.addColorStop(0.36, 'rgba(255, 148, 150, 0.96)');
    core.addColorStop(0.75, 'rgba(255, 20, 56, 0.88)');
    core.addColorStop(1, 'rgba(90, 0, 12, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, r * 0.88, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawPurpleCharge(ctx, x, y, radius, charge) {
    const r = radius * (0.45 + charge * 0.95) * (1 + Math.sin(this.time * 24) * 0.07);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    const auraR = r * 3.8;
    ctx.globalAlpha = 0.4 + charge * 0.6;
    ctx.drawImage(this.sprites.purple, x - auraR, y - auraR, auraR * 2, auraR * 2);

    ctx.translate(x, y);

    // Dual counter-rotating convergence rings
    ctx.save();
    ctx.rotate(this.time * 6.5);
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.45, 0, Math.PI * 1.4);
    ctx.strokeStyle = `rgba(120, 210, 255, ${0.4 + charge * 0.5})`;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();

    ctx.save();
    ctx.rotate(-this.time * 7.2);
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.62, 0, Math.PI * 1.4);
    ctx.strokeStyle = `rgba(255, 92, 122, ${0.4 + charge * 0.5})`;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.restore();

    // Charge progress halo arc
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.95, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * Math.min(1, charge));
    ctx.strokeStyle = charge >= 0.99 ? '#ffffff' : 'rgba(222, 152, 255, 0.92)';
    ctx.lineWidth = charge >= 0.99 ? 4.5 : 3;
    ctx.stroke();

    // Core sphere
    const core = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r);
    core.addColorStop(0, 'rgba(255, 255, 255, 1)');
    core.addColorStop(0.28, 'rgba(232, 178, 255, 0.96)');
    core.addColorStop(0.68, 'rgba(138, 28, 255, 0.88)');
    core.addColorStop(1, 'rgba(25, 0, 56, 0)');
    ctx.fillStyle = core;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.restore();
  }

  _drawHollowPurpleBlast(ctx, blast) {
    const t = blast.life / blast.maxLife;
    const fade = t < 0.25 ? 1 : Math.pow(1 - (t - 0.25) / 0.75, 1.5);
    const r = blast.radius * (1 + t * 0.14);

    ctx.save();
    ctx.globalCompositeOperation = 'lighter';
    ctx.globalAlpha = fade;

    // Outer colossal amethyst halo
    const aura = ctx.createRadialGradient(blast.x, blast.y, r * 0.1, blast.x, blast.y, r * 1.35);
    aura.addColorStop(0, 'rgba(255, 255, 255, 0.98)');
    aura.addColorStop(0.22, 'rgba(235, 170, 255, 0.95)');
    aura.addColorStop(0.46, 'rgba(160, 46, 255, 0.78)');
    aura.addColorStop(0.74, 'rgba(72, 12, 165, 0.36)');
    aura.addColorStop(1, 'rgba(12, 0, 32, 0)');
    ctx.fillStyle = aura;
    ctx.beginPath();
    ctx.arc(blast.x, blast.y, r * 1.35, 0, Math.PI * 2);
    ctx.fill();

    // Inner swirling plasma boundary rings
    ctx.translate(blast.x, blast.y);
    for (let i = 0; i < 3; i++) {
      ctx.save();
      ctx.rotate(this.time * (2.6 + i) * (i % 2 === 0 ? 1 : -1));
      ctx.beginPath();
      ctx.ellipse(0, 0, r * (0.64 + i * 0.1), r * (0.56 + i * 0.08), 0, 0, Math.PI * 1.72);
      ctx.strokeStyle = i === 0 ? 'rgba(255, 255, 255, 0.86)' : 'rgba(210, 120, 255, 0.72)';
      ctx.lineWidth = 4 - i * 0.8;
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
  }

  _drawSkeleton(ctx, slot, color, video, width, height) {
    if (!slot || !slot.landmarks) return;
    ctx.save();
    ctx.strokeStyle = color;
    ctx.fillStyle = '#ffffff';
    ctx.globalAlpha = 0.55;
    ctx.lineWidth = 1.6;

    const mapped = slot.landmarks.map((pt) =>
      this.mapNormalizedToCanvas(pt.x, pt.y, video, width, height)
    );

    ctx.beginPath();
    for (const [a, b] of HAND_CONNECTIONS) {
      ctx.moveTo(mapped[a].x, mapped[a].y);
      ctx.lineTo(mapped[b].x, mapped[b].y);
    }
    ctx.stroke();

    for (let i = 0; i < mapped.length; i++) {
      const pt = mapped[i];
      ctx.beginPath();
      ctx.arc(pt.x, pt.y, i === 4 || i === 8 || i === 12 || i === 16 || i === 20 ? 3.5 : 2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }
}
