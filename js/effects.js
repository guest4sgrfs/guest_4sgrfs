/**
 * Signature Jujutsu Kaisen technique effects & persistent Domain Expansions.
 * Mounted inside HollowPurpleVFX so every character shares the same 60fps
 * camera, shake, glow sprite, particle, bolt, ring, and kanji pipeline.
 */
export class JJKTechniqueEffects {
  constructor(vfx) {
    this.vfx = vfx;
    this.slashes = [];
    this.beams = [];
    this.ratioMarks = [];
    this.spirits = [];
    this.orbs = [];
    this.swords = [];
    this.mahoraga = { active: false, angle: 0, targetAngle: 0, alpha: 0, pulse: 0 };
    this.domain = null; // { id, jp, life, maxLife, active }
    this.shrineSlashTimer = 0;
    this.blackFlashTimer = 0;
    this.blackFlashOrigin = { x: 0.5, y: 0.5 };
    this.rikaAlpha = 0;
    this.delayedHits = [];
    this.uzumaki = null;
    this.fuga = null;
    this.dogs = [];
    this.stars = Array.from({ length: 70 }, () => ({
      x: Math.random(),
      y: Math.random(),
      r: 0.8 + Math.random() * 2.2,
      speed: 0.15 + Math.random() * 0.5,
      hue: Math.random() < 0.65 ? '#e4d4ff' : '#9ee5ff'
    }));
  }

  // Extra glow sprites created on demand
  _extraSprite(key, stops) {
    if (!this.vfx.sprites[key]) {
      this.vfx.sprites[key] = this.vfx._makeGlowSprite(stops);
    }
    return this.vfx.sprites[key];
  }

  ensureSprites() {
    this._extraSprite('gold', [
      [0, 'rgba(255, 255, 240, 1)'],
      [0.2, 'rgba(255, 224, 120, 0.94)'],
      [0.48, 'rgba(255, 138, 28, 0.6)'],
      [1, 'rgba(60, 14, 0, 0)']
    ]);
    this._extraSprite('cyan', [
      [0, 'rgba(240, 255, 255, 1)'],
      [0.22, 'rgba(110, 255, 232, 0.92)'],
      [0.52, 'rgba(18, 178, 172, 0.56)'],
      [1, 'rgba(0, 32, 40, 0)']
    ]);
    this._extraSprite('shadow', [
      [0, 'rgba(195, 165, 255, 0.9)'],
      [0.35, 'rgba(68, 28, 120, 0.65)'],
      [0.72, 'rgba(12, 8, 26, 0.45)'],
      [1, 'rgba(0, 0, 0, 0)']
    ]);
  }

  clearCharacterState() {
    this.mahoraga.active = false;
    this.rikaAlpha = 0;
    this.spirits = [];
    this.orbs = [];
    this.domain = null;
  }

  toggleDomain(id, jp, w, h) {
    if (this.domain && this.domain.id === id) {
      this.domain = null;
      return false;
    }
    this.domain = { id, jp, life: 0, alpha: 0 };
    this.vfx.shakeAmount = Math.max(this.vfx.shakeAmount, 16);
    this.vfx.flashAlpha = Math.max(this.vfx.flashAlpha, 0.42);
    this.vfx.triggerKanji(jp, w * 0.5, h * 0.46, this._domainColor(id), Math.min(180, Math.min(w, h) * 0.24));
    this.vfx.triggerRing(w * 0.5, h * 0.5, 24, Math.max(w, h) * 0.92, this._domainColor(id), 7, 0.85);

    if (id === 'mutual_love') {
      this.swords = Array.from({ length: 28 }, (_, i) => ({
        x: (i + 0.5) / 28 + (Math.random() - 0.5) * 0.04,
        y: 0.45 + Math.random() * 0.5,
        h: 95 + Math.random() * 145,
        tilt: (Math.random() - 0.5) * 0.35,
        phase: Math.random() * Math.PI * 2,
        glow: Math.random() < 0.4 ? '#42e8d4' : '#d2a2ff'
      }));
    }
    return true;
  }

  _domainColor(id) {
    switch (id) {
      case 'unlimited_void': return '#d9b5ff';
      case 'malevolent_shrine': return '#ff3650';
      case 'shadow_garden': return '#7aa8ff';
      case 'mutual_love': return '#42e8d4';
      case 'womb_profusion': return '#b064ff';
      case 'blood_scale': return '#ff2e4d';
      case 'overtime': return '#f5c542';
      case 'yuji_domain': return '#ffb470';
      default: return '#e0b8ff';
    }
  }

  // ---- SUKUNA ----
  spawnSlash(w, h, opts = {}) {
    const cx = opts.x ?? w * (0.2 + Math.random() * 0.6);
    const cy = opts.y ?? h * (0.18 + Math.random() * 0.62);
    const angle = opts.angle ?? (Math.random() - 0.5) * Math.PI * 0.85;
    const len = opts.len ?? Math.max(w, h) * (0.48 + Math.random() * 0.35);
    this.slashes.push({
      x: cx,
      y: cy,
      angle,
      len,
      width: opts.width ?? (4 + Math.random() * 5),
      color: opts.color ?? '#ff3b5c',
      life: 0,
      maxLife: opts.maxLife ?? 0.38
    });
    this.vfx.shakeAmount = Math.max(this.vfx.shakeAmount, opts.shake ?? 8);
  }

  triggerDismantle(x, y, w, h, dirAngle) {
    const baseAngle = Number.isFinite(dirAngle) ? dirAngle : -0.45 + (Math.random() - 0.5) * 0.3;
    this.spawnSlash(w, h, { x, y, angle: baseAngle, len: Math.max(w, h) * 0.85, width: 7, color: '#ff2b4a', shake: 13 });
    this.spawnSlash(w, h, { x: x + (Math.random() - 0.5) * 70, y: y + (Math.random() - 0.5) * 70, angle: baseAngle + 0.08, len: Math.max(w, h) * 0.72, width: 3.5, color: '#ffffff', shake: 8 });
    this.vfx.triggerKanji('解', x, y, '#ff3b5c', 125);
  }

  triggerCleave(x, y, w, h) {
    for (let i = 0; i < 11; i++) {
      setTimeout(() => {
        this.spawnSlash(w, h, {
          x: x + (Math.random() - 0.5) * w * 0.52,
          y: y + (Math.random() - 0.5) * h * 0.48,
          angle: Math.random() * Math.PI,
          len: Math.max(w, h) * (0.45 + Math.random() * 0.45),
          width: 4 + Math.random() * 5,
          color: i % 3 === 0 ? '#ffffff' : '#ff1f40',
          shake: 14
        });
      }, i * 32);
    }
    this.vfx.triggerKanji('捌', x, y, '#ff2644', 165);
  }

  triggerFuga(x, y, w, h) {
    this.ensureSprites();
    this.fuga = { x, y, life: 0, maxLife: 1.85, maxR: Math.max(w, h) * 0.92 };
    this.vfx.shakeAmount = 28;
    this.vfx.flashAlpha = 0.78;
    this.vfx.triggerKanji('開', x, y, '#ffb347', Math.min(230, Math.min(w, h) * 0.3));
    this.vfx.triggerRing(x, y, 20, Math.max(w, h) * 0.85, 'rgba(255, 198, 92, 0.92)', 10, 0.65);
    this.vfx.triggerRing(x, y, 16, Math.max(w, h) * 1.05, 'rgba(255, 68, 28, 0.8)', 6, 0.95);
    for (let i = 0; i < 150; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 140 + Math.random() * 680;
      this.vfx.particles.push({
        x, y,
        vx: Math.cos(a) * sp,
        vy: Math.sin(a) * sp - 90,
        size: 6 + Math.random() * 22,
        life: 0,
        maxLife: 0.55 + Math.random() * 1.15,
        drag: 0.94,
        color: Math.random() < 0.55 ? 'gold' : Math.random() < 0.82 ? 'red' : 'white',
        streak: true
      });
    }
  }

  // ---- YUJI ----
  triggerDivergentFist(x, y, w, h) {
    this.ensureSprites();
    const maxDim = Math.max(w, h);
    this.vfx.shakeAmount = Math.max(this.vfx.shakeAmount, 12);
    this.vfx.triggerRing(x, y, 18, maxDim * 0.36, 'rgba(92, 224, 255, 0.86)', 6, 0.38);
    for (let i = 0; i < 45; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 140 + Math.random() * 380;
      this.vfx.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        size: 5 + Math.random() * 12, life: 0, maxLife: 0.42, drag: 0.94,
        color: Math.random() < 0.7 ? 'blue' : 'cyan', streak: true
      });
    }
    this.vfx.triggerKanji('径', x, y, '#63d6ff', 110);
    // Delayed second cursed impact!
    this.delayedHits.push({ timer: 0.24, x, y, w, h });
  }

  triggerBarrage(w, h) {
    for (let i = 0; i < 5; i++) {
      setTimeout(() => {
        const rx = w * (0.25 + Math.random() * 0.5);
        const ry = h * (0.25 + Math.random() * 0.5);
        this.vfx.triggerRing(rx, ry, 14, 210, i % 2 === 0 ? 'rgba(82,210,255,0.85)' : 'rgba(255,58,82,0.88)', 5, 0.34);
        this.vfx.shakeAmount = Math.max(this.vfx.shakeAmount, 11);
        for (let k = 0; k < 22; k++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 150 + Math.random() * 360;
          this.vfx.particles.push({
            x: rx, y: ry, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
            size: 5 + Math.random() * 11, life: 0, maxLife: 0.36, drag: 0.93,
            color: i % 2 === 0 ? 'blue' : 'red', streak: true
          });
        }
      }, i * 95);
    }
    this.vfx.triggerKanji('連', w * 0.5, h * 0.45, '#ff4d63', 145);
  }

  triggerBlackFlash(x, y, w, h) {
    this.blackFlashTimer = 0.24;
    this.blackFlashOrigin = { x: x / w, y: y / h };
    this.vfx.shakeAmount = 34;
    this.vfx.flashAlpha = 0.72;
    this.vfx.triggerKanji('黒閃', x, y, '#ff1c36', Math.min(220, Math.min(w, h) * 0.27));
    this.vfx.triggerRing(x, y, 22, Math.max(w, h) * 0.78, 'rgba(255, 22, 46, 0.95)', 12, 0.45);
    this.vfx.triggerRing(x, y, 16, Math.max(w, h) * 0.95, 'rgba(18, 0, 6, 0.92)', 18, 0.52);

    // Jagged black-crimson lightning rays
    for (let i = 0; i < 16; i++) {
      const a = (Math.PI * 2 * i) / 16 + (Math.random() - 0.5) * 0.22;
      const len = Math.max(w, h) * (0.36 + Math.random() * 0.38);
      this.vfx._spawnLightning(x, y, x + Math.cos(a) * len, y + Math.sin(a) * len, '#ff1b38', 9, 34);
    }
    for (let i = 0; i < 140; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 220 + Math.random() * 760;
      this.vfx.particles.push({
        x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        size: 6 + Math.random() * 19, life: 0, maxLife: 0.5 + Math.random() * 0.75, drag: 0.93,
        color: Math.random() < 0.75 ? 'red' : 'white', streak: true
      });
    }
  }

  // ---- MEGUMI ----
  triggerDivineDogs(w, h) {
    this.ensureSprites();
    // Twin lunging spectral shadow wolves (left white-cyan eye streak, right black-amber eye streak)
    this.dogs.push({ x: -120, y: h * 0.38, vx: w * 1.45, vy: h * 0.14, eye: '#ff5268', life: 0, maxLife: 0.9 });
    this.dogs.push({ x: w + 120, y: h * 0.62, vx: -w * 1.45, vy: -h * 0.14, eye: '#72d4ff', life: 0, maxLife: 0.9 });
    this.vfx.shakeAmount = Math.max(this.vfx.shakeAmount, 14);
    this.vfx.triggerKanji('玉犬', w * 0.5, h * 0.45, '#7cb4ff', 140);
  }

  triggerNue(w, h) {
    this.ensureSprites();
    this.vfx.shakeAmount = Math.max(this.vfx.shakeAmount, 22);
    this.vfx.flashAlpha = Math.max(this.vfx.flashAlpha, 0.48);
    this.vfx.triggerKanji('鵺', w * 0.5, h * 0.42, '#ffd966', 180);
    for (let i = 0; i < 11; i++) {
      const x1 = w * (0.1 + Math.random() * 0.8);
      const x2 = x1 + (Math.random() - 0.5) * 260;
      this.vfx._spawnLightning(x1, -20, x2, h + 20, i % 2 === 0 ? '#ffd966' : '#a86cff', 11, 36);
    }
    for (let i = 0; i < 70; i++) {
      this.vfx.particles.push({
        x: Math.random() * w, y: Math.random() * h * 0.6,
        vx: (Math.random() - 0.5) * 320, vy: 120 + Math.random() * 340,
        size: 5 + Math.random() * 14, life: 0, maxLife: 0.55, drag: 0.95,
        color: Math.random() < 0.6 ? 'gold' : 'purple', streak: true
      });
    }
  }

  triggerMahoraga(w, h) {
    this.ensureSprites();
    this.mahoraga.active = true;
    this.mahoraga.targetAngle += Math.PI / 4; // iconic 1/8 turn adaptation click!
    this.mahoraga.pulse = 1;
    this.vfx.shakeAmount = Math.max(this.vfx.shakeAmount, 12);
    this.vfx.triggerRing(w * 0.5, h * 0.24, 24, 260, 'rgba(245, 206, 98, 0.85)', 4, 0.65);
    this.vfx.triggerKanji('適応', w * 0.5, h * 0.45, '#f5d26c', 120);
  }

  // ---- YUTA ----
  toggleRika(w, h) {
    this.ensureSprites();
    const next = this.rikaAlpha < 0.5;
    this.rikaAlpha = next ? 1 : 0;
    if (next) {
      this.vfx.triggerKanji('里香', w * 0.5, h * 0.42, '#42e8d4', 150);
      this.vfx.triggerRing(w * 0.5, h * 0.5, 40, Math.max(w, h) * 0.65, 'rgba(66, 232, 212, 0.72)', 6, 0.7);
    }
    return next;
  }

  triggerCursedSpeech(x, y, w, h) {
    this.ensureSprites();
    this.vfx.shakeAmount = Math.max(this.vfx.shakeAmount, 16);
    this.vfx.triggerKanji('止まれ', x, y, '#42f2dc', Math.min(200, Math.min(w, h) * 0.25));
    for (let i = 0; i < 4; i++) {
      setTimeout(() => {
        this.vfx.triggerRing(x, y, 22, Math.max(w, h) * (0.45 + i * 0.14), 'rgba(92, 255, 234, 0.85)', 5 - i * 0.7, 0.58);
      }, i * 75);
    }
    for (const p of this.vfx.particles) {
      p.vx *= 0.08;
      p.vy *= 0.08;
    }
  }

  triggerLoveBeam(x, y, w, h) {
    this.ensureSprites();
    this.beams.push({
      x, y, angle: 0, width: Math.min(180, h * 0.26), life: 0, maxLife: 1.45,
      inner: '#ffffff', outer: '#a25cff', rim: '#42f2e0', mode: 'horizontal'
    });
    this.vfx.shakeAmount = 26;
    this.vfx.flashAlpha = 0.72;
    this.vfx.triggerKanji('純愛', w * 0.5, h * 0.44, '#f0d8ff', 190);
    for (let i = 0; i < 120; i++) {
      this.vfx.particles.push({
        x: Math.random() * w,
        y: y + (Math.random() - 0.5) * h * 0.28,
        vx: (Math.random() < 0.5 ? -1 : 1) * (240 + Math.random() * 520),
        vy: (Math.random() - 0.5) * 260,
        size: 6 + Math.random() * 18,
        life: 0, maxLife: 0.65 + Math.random() * 0.6, drag: 0.96,
        color: Math.random() < 0.5 ? 'cyan' : Math.random() < 0.82 ? 'purple' : 'white', streak: true
      });
    }
  }

  // ---- GETO ----
  triggerSwarm(w, h) {
    this.ensureSprites();
    for (let i = 0; i < 20; i++) {
      this.spirits.push({
        x: Math.random() * w,
        y: h + 30 + Math.random() * 90,
        angle: Math.random() * Math.PI * 2,
        orbitR: 80 + Math.random() * Math.min(w, h) * 0.34,
        speed: 1.6 + Math.random() * 2.4,
        size: 10 + Math.random() * 16,
        life: 0, maxLife: 5.5 + Math.random() * 2.5
      });
    }
    this.vfx.triggerKanji('呪', w * 0.5, h * 0.44, '#b87cff', 140);
  }

  triggerUzumaki(x, y, w, h) {
    this.ensureSprites();
    this.uzumaki = { x, y, life: 0, maxLife: 2.1, maxR: Math.min(w, h) * 0.48 };
    this.vfx.shakeAmount = 24;
    this.vfx.flashAlpha = 0.52;
    this.vfx.triggerKanji('渦巻', x, y, '#c98aff', 175);
    this.vfx.triggerRing(x, y, Math.max(w, h) * 0.58, 22, 'rgba(196, 118, 255, 0.9)', 8, 0.72);
    for (let i = 0; i < 120; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = 80 + Math.random() * Math.min(w, h) * 0.5;
      this.vfx.particles.push({
        x: x + Math.cos(a) * d, y: y + Math.sin(a) * d,
        vx: Math.cos(a + Math.PI * 0.55) * 240, vy: Math.sin(a + Math.PI * 0.55) * 240,
        size: 5 + Math.random() * 16, life: 0, maxLife: 1.1, drag: 0.97,
        color: Math.random() < 0.65 ? 'purple' : 'shadow', pullTo: { x, y, strength: 1450 }, streak: true
      });
    }
  }

  // ---- CHOSO ----
  triggerSupernova(x, y) {
    for (let i = 0; i < 7; i++) {
      const a = (Math.PI * 2 * i) / 7;
      this.orbs.push({ cx: x, cy: y, angle: a, dist: 120, life: 0, maxLife: 0.72, color: '#ff2848' });
    }
    setTimeout(() => {
      this.vfx.shakeAmount = Math.max(this.vfx.shakeAmount, 22);
      this.vfx.flashAlpha = Math.max(this.vfx.flashAlpha, 0.35);
      this.vfx.triggerKanji('超新星', x, y, '#ff304e', 145);
      this.vfx.triggerRing(x, y, 22, 520, 'rgba(255, 36, 68, 0.92)', 8, 0.55);
      for (let i = 0; i < 125; i++) {
        const a = Math.random() * Math.PI * 2;
        const sp = 180 + Math.random() * 620;
        this.vfx.particles.push({
          x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
          size: 5 + Math.random() * 14, life: 0, maxLife: 0.55, drag: 0.94,
          color: Math.random() < 0.8 ? 'red' : 'white', streak: true
        });
      }
    }, 640);
  }

  triggerPiercingBlood(x, y, w, h, dirAngle = 0) {
    this.beams.push({
      x, y, angle: dirAngle, width: 28, life: 0, maxLife: 0.92,
      inner: '#ffecec', outer: '#e01635', rim: '#ff4f6a', mode: 'jet'
    });
    this.vfx.shakeAmount = Math.max(this.vfx.shakeAmount, 20);
    this.vfx.triggerRing(x, y, 12, 220, 'rgba(255, 66, 92, 0.9)', 5, 0.38);
    this.vfx.triggerKanji('穿血', x, y - 55, '#ff304e', 135);
  }

  // ---- NANAMI ----
  triggerRatioMark(w, h) {
    this.ensureSprites();
    const angle = (Math.random() - 0.5) * 0.85;
    this.ratioMarks.push({
      x: w * 0.5, y: h * 0.5, angle, len: Math.min(w, h) * 0.72,
      life: 0, maxLife: 2.2
    });
    this.vfx.triggerKanji('7:3', w * 0.5, h * 0.42, '#f5c542', 115);
  }

  triggerRatioCrit(x, y, w, h) {
    this.ensureSprites();
    const mark = this.ratioMarks[this.ratioMarks.length - 1];
    const cx = mark ? mark.x + Math.cos(mark.angle) * mark.len * 0.2 : x;
    const cy = mark ? mark.y + Math.sin(mark.angle) * mark.len * 0.2 : y;
    this.spawnSlash(w, h, { x: cx, y: cy, angle: (mark ? mark.angle : -0.3) + Math.PI * 0.5, len: Math.max(w, h) * 0.9, width: 8, color: '#ffd95e', shake: 22 });
    this.vfx.flashAlpha = 0.55;
    this.vfx.triggerRing(cx, cy, 16, Math.max(w, h) * 0.65, 'rgba(255, 224, 110, 0.95)', 7, 0.48);
    this.vfx.triggerKanji('十劃', cx, cy, '#ffd95e', 155);
    for (let i = 0; i < 95; i++) {
      const a = Math.random() * Math.PI * 2;
      const sp = 180 + Math.random() * 580;
      this.vfx.particles.push({
        x: cx, y: cy, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
        size: 5 + Math.random() * 14, life: 0, maxLife: 0.55, drag: 0.94,
        color: Math.random() < 0.7 ? 'gold' : 'white', streak: true
      });
    }
    this.ratioMarks = [];
  }

  triggerCollapse(w, h) {
    this.ensureSprites();
    this.vfx.shakeAmount = 26;
    this.vfx.triggerKanji('瓦落瓦落', w * 0.5, h * 0.44, '#ffd257', 120);
    for (let i = 0; i < 4; i++) {
      setTimeout(() => {
        const rx = w * (0.2 + i * 0.2);
        const ry = h * (0.35 + Math.random() * 0.35);
        this.vfx.triggerRing(rx, ry, 20, 340, 'rgba(245, 197, 66, 0.85)', 6, 0.55);
        this.vfx.shakeAmount = Math.max(this.vfx.shakeAmount, 15);
      }, i * 110);
    }
    for (let i = 0; i < 110; i++) {
      this.vfx.particles.push({
        x: Math.random() * w, y: h * 0.2 + Math.random() * h * 0.4,
        vx: (Math.random() - 0.5) * 420, vy: -80 + Math.random() * 560,
        size: 6 + Math.random() * 14, life: 0, maxLife: 0.9, drag: 0.97,
        color: Math.random() < 0.65 ? 'gold' : 'cyan', streak: true
      });
    }
  }

  update(dt, w, h, centerPos) {
    // Domain lifecycle & Malevolent Shrine continuous slashes
    if (this.domain) {
      this.domain.life += dt;
      this.domain.alpha = Math.min(1, this.domain.alpha + dt * 2.2);
      if (this.domain.id === 'malevolent_shrine') {
        this.shrineSlashTimer -= dt;
        if (this.shrineSlashTimer <= 0) {
          this.shrineSlashTimer = 0.14;
          this.spawnSlash(w, h, { width: 3 + Math.random() * 3.5, color: Math.random() < 0.3 ? '#fff' : '#ff2240', shake: 4, maxLife: 0.26 });
        }
      }
      if (this.domain.id === 'overtime' && Math.random() < dt * 16) {
        this.ensureSprites();
        this.vfx.particles.push({
          x: Math.random() * w, y: h + 12,
          vx: (Math.random() - 0.5) * 28, vy: -70 - Math.random() * 120,
          size: 4 + Math.random() * 9, life: 0, maxLife: 1.6, drag: 0.99, color: 'gold'
        });
      }
    }

    if (this.blackFlashTimer > 0) this.blackFlashTimer = Math.max(0, this.blackFlashTimer - dt);

    // Delayed Divergent Fist second hits
    for (let i = this.delayedHits.length - 1; i >= 0; i--) {
      const dh = this.delayedHits[i];
      dh.timer -= dt;
      if (dh.timer <= 0) {
        this.vfx.shakeAmount = Math.max(this.vfx.shakeAmount, 22);
        this.vfx.triggerRing(dh.x, dh.y, 16, Math.max(dh.w, dh.h) * 0.55, 'rgba(255, 66, 98, 0.92)', 9, 0.45);
        for (let k = 0; k < 60; k++) {
          const a = Math.random() * Math.PI * 2;
          const sp = 180 + Math.random() * 520;
          this.vfx.particles.push({
            x: dh.x, y: dh.y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp,
            size: 5 + Math.random() * 14, life: 0, maxLife: 0.48, drag: 0.93,
            color: Math.random() < 0.7 ? 'red' : 'blue', streak: true
          });
        }
        this.delayedHits.splice(i, 1);
      }
    }

    // Slashes
    for (let i = this.slashes.length - 1; i >= 0; i--) {
      this.slashes[i].life += dt;
      if (this.slashes[i].life >= this.slashes[i].maxLife) this.slashes.splice(i, 1);
    }

    // Beams
    for (let i = this.beams.length - 1; i >= 0; i--) {
      this.beams[i].life += dt;
      if (this.beams[i].life >= this.beams[i].maxLife) this.beams.splice(i, 1);
    }

    // Ratio marks
    for (let i = this.ratioMarks.length - 1; i >= 0; i--) {
      this.ratioMarks[i].life += dt;
      if (this.ratioMarks[i].life >= this.ratioMarks[i].maxLife) this.ratioMarks.splice(i, 1);
    }

    // Mahoraga wheel
    this.mahoraga.alpha += ((this.mahoraga.active ? 1 : 0) - this.mahoraga.alpha) * Math.min(1, dt * 5);
    this.mahoraga.angle += (this.mahoraga.targetAngle - this.mahoraga.angle) * Math.min(1, dt * 8);
    this.mahoraga.pulse = Math.max(0, this.mahoraga.pulse - dt * 2.2);

    // Geto spirits
    const cx = centerPos?.x ?? w * 0.5;
    const cy = centerPos?.y ?? h * 0.5;
    for (let i = this.spirits.length - 1; i >= 0; i--) {
      const s = this.spirits[i];
      s.life += dt;
      s.angle += s.speed * dt;
      const tx = cx + Math.cos(s.angle) * s.orbitR;
      const ty = cy + Math.sin(s.angle * 1.3) * (s.orbitR * 0.56);
      s.x += (tx - s.x) * Math.min(1, dt * 3.8);
      s.y += (ty - s.y) * Math.min(1, dt * 3.8);
      if (s.life >= s.maxLife) this.spirits.splice(i, 1);
    }

    // Choso Supernova orbs
    for (let i = this.orbs.length - 1; i >= 0; i--) {
      const o = this.orbs[i];
      o.life += dt;
      o.angle += dt * 7;
      o.dist *= Math.pow(0.28, dt);
      if (o.life >= o.maxLife) this.orbs.splice(i, 1);
    }

    // Divine Dogs
    for (let i = this.dogs.length - 1; i >= 0; i--) {
      const d = this.dogs[i];
      d.life += dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      if (Math.random() < 0.75) {
        this.vfx.particles.push({
          x: d.x, y: d.y + (Math.random() - 0.5) * 32,
          vx: -d.vx * 0.08, vy: (Math.random() - 0.5) * 50,
          size: 16 + Math.random() * 20, life: 0, maxLife: 0.4, drag: 0.94, color: 'shadow'
        });
      }
      if (d.life >= d.maxLife) this.dogs.splice(i, 1);
    }

    if (this.fuga) {
      this.fuga.life += dt;
      if (this.fuga.life >= this.fuga.maxLife) this.fuga = null;
    }

    if (this.uzumaki) {
      this.uzumaki.life += dt;
      if (this.uzumaki.life >= this.uzumaki.maxLife) this.uzumaki = null;
    }
  }

  renderBackgroundDomain(ctx, w, h, time) {
    if (!this.domain) return;
    const { id, alpha } = this.domain;
    ctx.save();
    ctx.globalAlpha = alpha;

    if (id === 'unlimited_void') {
      ctx.fillStyle = 'rgba(4, 2, 12, 0.76)';
      ctx.fillRect(0, 0, w, h);
      const cx = w * 0.5, cy = h * 0.48;
      // Hypnotic white-violet horizon tunnel
      for (let i = 0; i < 6; i++) {
        const rr = ((time * 120 + i * 95) % (Math.max(w, h) * 0.7)) + 28;
        ctx.beginPath();
        ctx.arc(cx, cy, rr, 0, Math.PI * 2);
        ctx.strokeStyle = i % 2 === 0 ? 'rgba(235, 224, 255, 0.25)' : 'rgba(130, 175, 255, 0.2)';
        ctx.lineWidth = 2;
        ctx.stroke();
      }
      // Drifting cosmic stars
      for (const s of this.stars) {
        const sx = cx + (s.x - 0.5) * w * (1 + Math.sin(time * s.speed) * 0.08);
        const sy = cy + (s.y - 0.5) * h * (1 + Math.cos(time * s.speed) * 0.08);
        ctx.fillStyle = s.hue;
        ctx.beginPath();
        ctx.arc(sx, sy, s.r, 0, Math.PI * 2);
        ctx.fill();
      }
    } else if (id === 'malevolent_shrine') {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, 'rgba(72, 4, 16, 0.68)');
      grad.addColorStop(0.65, 'rgba(24, 2, 6, 0.52)');
      grad.addColorStop(1, 'rgba(110, 8, 22, 0.72)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);

      // Minimalist torii silhouette behind user
      ctx.strokeStyle = 'rgba(255, 42, 68, 0.42)';
      ctx.lineWidth = 8;
      const topY = h * 0.22;
      ctx.beginPath();
      ctx.moveTo(w * 0.22, topY);
      ctx.quadraticCurveTo(w * 0.5, topY + 22, w * 0.78, topY);
      ctx.moveTo(w * 0.27, topY + 34);
      ctx.lineTo(w * 0.73, topY + 34);
      ctx.moveTo(w * 0.34, topY + 12);
      ctx.lineTo(w * 0.34, h);
      ctx.moveTo(w * 0.66, topY + 12);
      ctx.lineTo(w * 0.66, h);
      ctx.stroke();
    } else if (id === 'shadow_garden') {
      const grad = ctx.createLinearGradient(0, h * 0.45, 0, h);
      grad.addColorStop(0, 'rgba(4, 6, 16, 0.32)');
      grad.addColorStop(1, 'rgba(2, 3, 8, 0.88)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
      // Rising liquid obsidian ink waves
      ctx.fillStyle = 'rgba(5, 8, 18, 0.72)';
      ctx.beginPath();
      ctx.moveTo(0, h);
      for (let x = 0; x <= w; x += 28) {
        const y = h * 0.78 + Math.sin(x * 0.015 + time * 2.4) * 18 + Math.cos(x * 0.03 - time * 1.6) * 10;
        ctx.lineTo(x, y);
      }
      ctx.lineTo(w, h);
      ctx.closePath();
      ctx.fill();
    } else if (id === 'mutual_love') {
      ctx.fillStyle = 'rgba(8, 12, 24, 0.52)';
      ctx.fillRect(0, 0, w, h);
      for (const sw of this.swords) {
        const sx = sw.x * w;
        const sy = sw.y * h + Math.sin(time * 1.6 + sw.phase) * 8;
        ctx.save();
        ctx.translate(sx, sy);
        ctx.rotate(sw.tilt);
        ctx.strokeStyle = sw.glow;
        ctx.globalAlpha = alpha * 0.55;
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(0, -sw.h);
        ctx.moveTo(-10, -20);
        ctx.lineTo(10, -20);
        ctx.stroke();
        ctx.restore();
      }
    } else if (id === 'womb_profusion') {
      const grad = ctx.createRadialGradient(w * 0.5, h * 0.5, 40, w * 0.5, h * 0.5, Math.max(w, h) * 0.7);
      grad.addColorStop(0, 'rgba(32, 6, 48, 0.35)');
      grad.addColorStop(1, 'rgba(8, 0, 16, 0.82)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    } else if (id === 'blood_scale') {
      ctx.fillStyle = 'rgba(65, 4, 14, 0.38)';
      ctx.fillRect(0, 0, w, h);
      ctx.strokeStyle = 'rgba(255, 44, 76, 0.25)';
      ctx.lineWidth = 14;
      ctx.strokeRect(7, 7, w - 14, h - 14);
    } else if (id === 'overtime') {
      ctx.fillStyle = 'rgba(32, 22, 4, 0.28)';
      ctx.fillRect(0, 0, w, h);
    } else if (id === 'yuji_domain') {
      const grad = ctx.createLinearGradient(0, 0, 0, h);
      grad.addColorStop(0, 'rgba(255, 136, 92, 0.25)');
      grad.addColorStop(1, 'rgba(30, 18, 38, 0.42)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, w, h);
    }

    ctx.restore();
  }

  renderForeground(ctx, w, h, time) {
    // Rika spectral claw ring aura
    if (this.rikaAlpha > 0.02) {
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = this.rikaAlpha * 0.5;
      ctx.translate(w * 0.5, h * 0.48);
      ctx.rotate(time * 0.7);
      const r = Math.min(w, h) * 0.36;
      ctx.strokeStyle = '#42e8d4';
      ctx.lineWidth = 3;
      ctx.setLineDash([28, 18]);
      ctx.beginPath();
      ctx.arc(0, 0, r, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
      ctx.rotate(-time * 1.4);
      ctx.strokeStyle = '#b470ff';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, r * 0.86, 0, Math.PI * 1.4);
      ctx.stroke();
      ctx.restore();
    }

    // Mahoraga's Eight-Handled Dharma Wheel hovering above center
    if (this.mahoraga.alpha > 0.02) {
      ctx.save();
      const wx = w * 0.5;
      const wy = h * 0.22;
      const wr = Math.min(108, Math.min(w, h) * 0.145) * (1 + this.mahoraga.pulse * 0.16);
      ctx.globalAlpha = this.mahoraga.alpha;
      ctx.translate(wx, wy);
      ctx.rotate(this.mahoraga.angle);
      ctx.strokeStyle = '#f5d26c';
      ctx.shadowColor = '#f5b841';
      ctx.shadowBlur = 22;
      ctx.lineWidth = 5;
      ctx.beginPath();
      ctx.arc(0, 0, wr * 0.72, 0, Math.PI * 2);
      ctx.stroke();
      for (let i = 0; i < 8; i++) {
        const a = (Math.PI * 2 * i) / 8;
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.lineTo(Math.cos(a) * wr, Math.sin(a) * wr);
        ctx.stroke();
        ctx.fillStyle = '#fff3b8';
        ctx.beginPath();
        ctx.arc(Math.cos(a) * wr, Math.sin(a) * wr, 7, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.beginPath();
      ctx.arc(0, 0, 12, 0, Math.PI * 2);
      ctx.fillStyle = '#fff3b8';
      ctx.fill();
      ctx.restore();
    }

    // Slashes (Dismantle / Cleave / Nanami Crit)
    for (const s of this.slashes) {
      const t = s.life / s.maxLife;
      const alpha = t < 0.12 ? t / 0.12 : 1 - (t - 0.12) / 0.88;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.translate(s.x, s.y);
      ctx.rotate(s.angle);
      ctx.globalAlpha = alpha;
      const grad = ctx.createLinearGradient(-s.len * 0.5, 0, s.len * 0.5, 0);
      grad.addColorStop(0, 'rgba(255,255,255,0)');
      grad.addColorStop(0.25, s.color);
      grad.addColorStop(0.5, '#ffffff');
      grad.addColorStop(0.75, s.color);
      grad.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.strokeStyle = grad;
      ctx.lineWidth = s.width * (1.2 - t * 0.7);
      ctx.beginPath();
      ctx.moveTo(-s.len * 0.5, 0);
      ctx.lineTo(s.len * 0.5, 0);
      ctx.stroke();
      ctx.restore();
    }

    // Beams (Pure Love Beam & Piercing Blood Jet)
    for (const b of this.beams) {
      const t = b.life / b.maxLife;
      const alpha = t < 0.1 ? t / 0.1 : Math.pow(1 - (t - 0.1) / 0.9, 1.3);
      const bw = b.width * (t < 0.15 ? 0.5 + t * 3.4 : 1 - t * 0.45);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = alpha;
      if (b.mode === 'horizontal') {
        ctx.translate(0, b.y);
        const grad = ctx.createLinearGradient(0, -bw, 0, bw);
        grad.addColorStop(0, 'rgba(66,242,224,0)');
        grad.addColorStop(0.22, b.rim);
        grad.addColorStop(0.42, b.outer);
        grad.addColorStop(0.5, b.inner);
        grad.addColorStop(0.58, b.outer);
        grad.addColorStop(0.78, b.rim);
        grad.addColorStop(1, 'rgba(162,92,255,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, -bw, w, bw * 2);
      } else {
        ctx.translate(b.x, b.y);
        ctx.rotate(b.angle);
        const len = Math.max(w, h) * 1.2;
        const grad = ctx.createLinearGradient(0, -bw, 0, bw);
        grad.addColorStop(0, 'rgba(255,40,68,0)');
        grad.addColorStop(0.3, b.outer);
        grad.addColorStop(0.5, b.inner);
        grad.addColorStop(0.7, b.outer);
        grad.addColorStop(1, 'rgba(255,40,68,0)');
        ctx.fillStyle = grad;
        ctx.fillRect(-len * 0.2, -bw, len * 1.2, bw * 2);
      }
      ctx.restore();
    }

    // Fuga flame pillar detonation
    if (this.fuga) {
      const t = this.fuga.life / this.fuga.maxLife;
      const r = this.fuga.maxR * (0.12 + Math.pow(Math.min(1, t * 2.2), 0.5) * 0.9);
      const fade = t < 0.25 ? 1 : Math.pow(1 - (t - 0.25) / 0.75, 1.4);
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.globalAlpha = fade;
      const g = this.vfx.sprites.gold;
      ctx.drawImage(g, this.fuga.x - r, this.fuga.y - r, r * 2, r * 2);
      ctx.restore();
    }

    // Uzumaki spiral vortex
    if (this.uzumaki) {
      const t = this.uzumaki.life / this.uzumaki.maxLife;
      const fade = t < 0.2 ? t / 0.2 : Math.pow(1 - (t - 0.2) / 0.8, 1.2);
      const r = this.uzumaki.maxR * (0.55 + t * 0.55);
      ctx.save();
      ctx.translate(this.uzumaki.x, this.uzumaki.y);
      ctx.rotate(time * 9.5);
      ctx.globalAlpha = fade;
      for (let arm = 0; arm < 3; arm++) {
        ctx.rotate((Math.PI * 2) / 3);
        ctx.beginPath();
        for (let i = 0; i < 42; i++) {
          const frac = i / 41;
          const a = frac * Math.PI * 2.4;
          const rr = frac * r;
          const px = Math.cos(a) * rr;
          const py = Math.sin(a) * rr;
          if (i === 0) ctx.moveTo(px, py);
          else ctx.lineTo(px, py);
        }
        ctx.strokeStyle = arm === 0 ? '#f0d8ff' : '#8b2cff';
        ctx.lineWidth = 6;
        ctx.stroke();
      }
      ctx.beginPath();
      ctx.arc(0, 0, 26, 0, Math.PI * 2);
      ctx.fillStyle = '#070010';
      ctx.fill();
      ctx.restore();
    }

    // Geto ocular spirits
    for (const s of this.spirits) {
      const alpha = s.life < 0.4 ? s.life / 0.4 : s.life > s.maxLife - 0.8 ? (s.maxLife - s.life) / 0.8 : 0.85;
      ctx.save();
      ctx.globalAlpha = alpha;
      ctx.fillStyle = '#0e061a';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#a864ff';
      ctx.lineWidth = 1.6;
      ctx.stroke();
      ctx.fillStyle = '#ff6384';
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size * 0.34, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Choso Supernova orbs
    for (const o of this.orbs) {
      const ox = o.cx + Math.cos(o.angle) * o.dist;
      const oy = o.cy + Math.sin(o.angle) * o.dist;
      ctx.save();
      ctx.globalCompositeOperation = 'lighter';
      ctx.drawImage(this.vfx.sprites.red, ox - 34, oy - 34, 68, 68);
      ctx.restore();
    }

    // Divine Dogs luminous eye trails
    for (const d of this.dogs) {
      ctx.save();
      ctx.fillStyle = d.eye;
      ctx.shadowColor = d.eye;
      ctx.shadowBlur = 18;
      ctx.beginPath();
      ctx.ellipse(d.x, d.y - 8, 12, 4, 0.2, 0, Math.PI * 2);
      ctx.ellipse(d.x + 18, d.y + 4, 12, 4, -0.2, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // Nanami 7:3 Ratio Marks
    for (const m of this.ratioMarks) {
      const alpha = m.life < 0.2 ? m.life / 0.2 : Math.max(0, 1 - (m.life - 0.8) / 1.4);
      ctx.save();
      ctx.translate(m.x, m.y);
      ctx.rotate(m.angle);
      ctx.globalAlpha = alpha;
      ctx.strokeStyle = '#ffd95e';
      ctx.shadowColor = '#f5a623';
      ctx.shadowBlur = 16;
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(-m.len * 0.5, 0);
      ctx.lineTo(m.len * 0.5, 0);
      ctx.stroke();

      // 7:3 division crosshair tick!
      const tx = m.len * (0.7 - 0.5);
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.moveTo(tx, -28);
      ctx.lineTo(tx, 28);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(tx, 0, 16, 0, Math.PI * 2);
      ctx.stroke();
      ctx.restore();
    }

    // Iconic Black Flash pitch-black & crimson impact distortion frame!
    if (this.blackFlashTimer > 0) {
      const ox = this.blackFlashOrigin.x * w;
      const oy = this.blackFlashOrigin.y * h;
      const phase = this.blackFlashTimer > 0.12;
      ctx.save();
      ctx.fillStyle = phase ? 'rgba(6, 0, 4, 0.92)' : 'rgba(255, 22, 46, 0.82)';
      ctx.fillRect(-40, -40, w + 80, h + 80);

      ctx.strokeStyle = phase ? '#ff1c38' : '#080004';
      ctx.lineWidth = 10;
      for (let i = 0; i < 18; i++) {
        const a = (Math.PI * 2 * i) / 18;
        ctx.beginPath();
        ctx.moveTo(ox + Math.cos(a) * 48, oy + Math.sin(a) * 48);
        ctx.lineTo(ox + Math.cos(a + 0.06) * Math.hypot(w, h), oy + Math.sin(a + 0.06) * Math.hypot(w, h));
        ctx.stroke();
      }
      ctx.restore();
    }
  }
}
