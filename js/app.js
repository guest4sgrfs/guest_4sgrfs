import { CursedAudioEngine } from './audio.js';
import { HandTracker } from './tracker.js';
import { HollowPurpleVFX } from './vfx.js';

// DOM refs
const video = document.getElementById('cameraVideo');
const canvas = document.getElementById('sceneCanvas');
const ctx = canvas.getContext('2d');

const startOverlay = document.getElementById('startOverlay');
const loadingOverlay = document.getElementById('loadingOverlay');
const loadingText = document.getElementById('loadingText');
const statusNotice = document.getElementById('statusNotice');

const hudTop = document.getElementById('hudTop');
const hudBottom = document.getElementById('hudBottom');
const stateDot = document.getElementById('stateDot');
const stateKanji = document.getElementById('stateKanji');
const stateLabel = document.getElementById('stateLabel');
const toastEl = document.getElementById('toast');

const btnStartCamera = document.getElementById('btnStartCamera');
const btnStartInteractive = document.getElementById('btnStartInteractive');
const btnMirror = document.getElementById('btnMirror');
const btnAudio = document.getElementById('btnAudio');
const iconAudioOn = document.getElementById('iconAudioOn');
const iconAudioOff = document.getElementById('iconAudioOff');
const btnSkeleton = document.getElementById('btnSkeleton');
const btnSnapshot = document.getElementById('btnSnapshot');
const btnRecord = document.getElementById('btnRecord');
const recordingDot = document.getElementById('recordingDot');
const recordingTime = document.getElementById('recordingTime');
const btnHelp = document.getElementById('btnHelp');
const btnCloseHelp = document.getElementById('btnCloseHelp');
const helpDialog = document.getElementById('helpDialog');
const btnExitMode = document.getElementById('btnExitMode');

const btnTriggerBlue = document.getElementById('btnTriggerBlue');
const btnFireBlue = document.getElementById('btnFireBlue');
const btnTriggerRed = document.getElementById('btnTriggerRed');
const btnFireRed = document.getElementById('btnFireRed');
const btnTriggerMerge = document.getElementById('btnTriggerMerge');
const btnTriggerPurple = document.getElementById('btnTriggerPurple');

const audio = new CursedAudioEngine();
const tracker = new HandTracker();
const vfx = new HollowPurpleVFX();

// App state
let running = false;
let hasCamera = false;
let mirror = true;
let showSkeleton = false;
let stream = null;
let rafId = 0;
let lastTime = 0;
let toastTimer = 0;

// Technique levels & cooldowns
const tech = {
  blueLevel: 0,
  redLevel: 0,
  bluePos: null,
  redPos: null,
  midPos: null,
  blueRadius: 42,
  redRadius: 42,
  purpleRadius: 56,
  mergeCharge: 0,
  mergeAngle: 0,
  chargedHoldTime: 0,
  purpleCooldown: 0,
  bluePulseCooldown: 0,
  redBlastCooldown: 0,
  wasBlueActive: false,
  wasRedActive: false,
  prevBlueGesture: 'open',
  prevRedGesture: 'open'
};

// Manual / Interactive mode state (also works alongside camera via hotkeys/buttons)
const manual = {
  blueOn: false,
  redOn: false,
  merging: false,
  blueNorm: { x: 0.28, y: 0.5 },
  redNorm: { x: 0.72, y: 0.5 },
  dragging: null, // 'blue' | 'red' | null
  lastDragPos: null,
  lastDragTime: 0
};

// Video recording state
let mediaRecorder = null;
let recordedChunks = [];
let recordStartMs = 0;
let recordTimerId = 0;

let width = window.innerWidth;
let height = window.innerHeight;
let dpr = Math.min(window.devicePixelRatio || 1, 2);

function resize() {
  width = window.innerWidth;
  height = window.innerHeight;
  dpr = Math.min(window.devicePixelRatio || 1, 2);
  canvas.width = Math.floor(width * dpr);
  canvas.height = Math.floor(height * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}
window.addEventListener('resize', resize);
resize();

function showToast(msg, duration = 1800) {
  toastEl.textContent = msg;
  toastEl.classList.remove('hidden');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toastEl.classList.add('hidden'), duration);
}

function setStatusBadge(mode, kanji, label) {
  stateDot.className = `state-dot ${mode}`;
  stateKanji.textContent = kanji;
  stateLabel.textContent = label;
}

function syncManualButtons() {
  btnTriggerBlue.classList.toggle('active', manual.blueOn || tech.blueLevel > 0.35);
  btnTriggerRed.classList.toggle('active', manual.redOn || tech.redLevel > 0.35);
  btnTriggerMerge.classList.toggle('active', manual.merging || tech.mergeCharge > 0.15);
}

function fireBluePulse() {
  audio.unlock();
  if (tech.bluePulseCooldown > 0) return;

  // Summon Blue briefly if not already active
  if (!tech.bluePos) {
    manual.blueOn = true;
    tech.bluePos = { x: manual.blueNorm.x * width, y: manual.blueNorm.y * height };
    tech.blueLevel = Math.max(tech.blueLevel, 0.85);
  }
  const pos = tech.bluePos || { x: width * 0.28, y: height * 0.5 };
  vfx.triggerBlueVortex(pos.x, pos.y, width, height);
  audio.playBluePull();
  tech.bluePulseCooldown = 0.65;
  setStatusBadge('blue', '蒼', 'MAX OUTPUT: BLUE');
  showToast('Lapse: Blue — Maximum Output', 1400);
}

function fireRedBlast(dirX = 0, dirY = 0) {
  audio.unlock();
  if (tech.redBlastCooldown > 0) return;

  if (!tech.redPos) {
    manual.redOn = true;
    tech.redPos = { x: manual.redNorm.x * width, y: manual.redNorm.y * height };
    tech.redLevel = Math.max(tech.redLevel, 0.85);
  }
  const pos = tech.redPos || { x: width * 0.72, y: height * 0.5 };
  vfx.triggerRedBlast(pos.x, pos.y, width, height, dirX, dirY);
  audio.playRedBlast();
  tech.redBlastCooldown = 0.55;
  setStatusBadge('red', '赫', 'REVERSAL: RED');
  showToast('Reversal: Red — Blast!', 1400);
}

function fireHollowPurple(customX, customY) {
  audio.unlock();
  if (tech.purpleCooldown > 0.35) return;

  const x = customX ?? (tech.midPos ? tech.midPos.x : width * 0.5);
  const y = customY ?? (tech.midPos ? tech.midPos.y : height * 0.48);

  vfx.triggerHollowPurple(x, y, width, height);
  audio.playHollowPurpleBlast();

  tech.mergeCharge = 0;
  tech.chargedHoldTime = 0;
  tech.purpleCooldown = 2.05;
  manual.merging = false;
  setStatusBadge('purple', '茈', 'HOLLOW PURPLE');
}

async function startCameraMode() {
  audio.unlock();
  statusNotice.textContent = '';

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    statusNotice.textContent = 'Camera API unavailable in this browser. Try Interactive Mode instead.';
    return;
  }

  loadingOverlay.classList.remove('hidden');
  loadingText.textContent = 'Requesting camera access...';

  try {
    stream = await navigator.mediaDevices.getUserMedia({
      video: {
        facingMode: 'user',
        width: { ideal: 1280 },
        height: { ideal: 720 }
      },
      audio: false
    });
    video.srcObject = stream;
    await video.play();
    hasCamera = true;

    try {
      if (!tracker.ready) {
        await tracker.init((msg) => {
          loadingText.textContent = msg;
        });
      }
    } catch (err) {
      console.warn('MediaPipe failed to load:', err);
      showToast('Hand model blocked/offline — camera active with manual controls', 3200);
    }

    loadingOverlay.classList.add('hidden');
    enterExperience();
  } catch (err) {
    loadingOverlay.classList.add('hidden');
    if (err.name === 'NotAllowedError') {
      statusNotice.textContent = 'Camera permission denied. Allow access or use Interactive Mode.';
    } else if (err.name === 'NotFoundError') {
      statusNotice.textContent = 'No camera detected. Try Interactive Mode to test all techniques.';
    } else {
      statusNotice.textContent = `Could not start camera (${err.message || err.name}).`;
    }
  }
}

function startInteractiveMode() {
  audio.unlock();
  hasCamera = false;
  manual.blueOn = true;
  manual.redOn = true;
  manual.merging = false;
  manual.blueNorm = { x: 0.28, y: 0.48 };
  manual.redNorm = { x: 0.72, y: 0.48 };
  enterExperience();
  showToast('Drag orbs to aim, flick to blast, or bring together for Purple', 3000);
}

function enterExperience() {
  startOverlay.classList.add('hidden');
  hudTop.classList.remove('hidden');
  hudBottom.classList.remove('hidden');
  running = true;
  lastTime = performance.now();
  cancelAnimationFrame(rafId);
  rafId = requestAnimationFrame(loop);
}

function exitExperience() {
  running = false;
  cancelAnimationFrame(rafId);
  stopRecording();

  if (stream) {
    stream.getTracks().forEach((track) => track.stop());
    stream = null;
  }
  video.srcObject = null;
  hasCamera = false;
  manual.blueOn = false;
  manual.redOn = false;
  manual.merging = false;
  tech.mergeCharge = 0;
  tech.blueLevel = 0;
  tech.redLevel = 0;

  hudTop.classList.add('hidden');
  hudBottom.classList.add('hidden');
  startOverlay.classList.remove('hidden');
}

function saveSnapshot() {
  const link = document.createElement('a');
  link.download = `hollow-purple-${Date.now()}.png`;
  link.href = canvas.toDataURL('image/png');
  link.click();
  showToast('Snapshot saved');
}

function startRecording() {
  if (!canvas.captureStream || typeof MediaRecorder === 'undefined') {
    showToast('Video recording is not supported in this browser');
    return;
  }
  const streamOut = canvas.captureStream(30);
  const mimeCandidates = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm'];
  const mimeType = mimeCandidates.find((m) => MediaRecorder.isTypeSupported(m)) || '';
  try {
    mediaRecorder = new MediaRecorder(streamOut, mimeType ? { mimeType } : undefined);
  } catch {
    showToast('Could not start video recorder');
    return;
  }
  recordedChunks = [];
  mediaRecorder.ondataavailable = (e) => {
    if (e.data && e.data.size > 0) recordedChunks.push(e.data);
  };
  mediaRecorder.onstop = () => {
    if (recordedChunks.length === 0) return;
    const blob = new Blob(recordedChunks, { type: mimeType || 'video/webm' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hollow-purple-${Date.now()}.webm`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    showToast('Video clip saved');
  };

  mediaRecorder.start();
  recordStartMs = Date.now();
  btnRecord.classList.add('recording');
  btnRecord.setAttribute('aria-pressed', 'true');
  recordingDot.classList.remove('hidden');
  recordTimerId = setInterval(() => {
    const sec = Math.floor((Date.now() - recordStartMs) / 1000);
    const mm = String(Math.floor(sec / 60)).padStart(2, '0');
    const ss = String(sec % 60).padStart(2, '0');
    recordingTime.textContent = `REC ${mm}:${ss}`;
  }, 250);
}

function stopRecording() {
  clearInterval(recordTimerId);
  btnRecord.classList.remove('recording');
  btnRecord.setAttribute('aria-pressed', 'false');
  recordingDot.classList.add('hidden');
  if (mediaRecorder && mediaRecorder.state !== 'inactive') {
    mediaRecorder.stop();
  }
  mediaRecorder = null;
}

function loop(nowMs) {
  if (!running) return;
  const dt = Math.min(0.05, Math.max(0.004, (nowMs - lastTime) / 1000));
  lastTime = nowMs;

  tech.purpleCooldown = Math.max(0, tech.purpleCooldown - dt);
  tech.bluePulseCooldown = Math.max(0, tech.bluePulseCooldown - dt);
  tech.redBlastCooldown = Math.max(0, tech.redBlastCooldown - dt);

  let trackerSnap = null;
  let blueActive = false;
  let redActive = false;
  let blueTarget = null;
  let redTarget = null;
  let blueScale = 0.14;
  let redScale = 0.14;

  if (hasCamera && tracker.ready) {
    trackerSnap = tracker.detect(video, nowMs, mirror);
    if (trackerSnap.blue.active) {
      blueActive = true;
      blueScale = trackerSnap.blue.scale;
      blueTarget = vfx.mapNormalizedToCanvas(
        trackerSnap.blue.nx,
        trackerSnap.blue.ny,
        video,
        width,
        height
      );
    }
    if (trackerSnap.red.active) {
      redActive = true;
      redScale = trackerSnap.red.scale;
      redTarget = vfx.mapNormalizedToCanvas(
        trackerSnap.red.nx,
        trackerSnap.red.ny,
        video,
        width,
        height
      );
    }
  }

  // Merge in manual/interactive orbs when toggled on
  if (manual.blueOn && !blueActive) {
    blueActive = true;
    blueTarget = { x: manual.blueNorm.x * width, y: manual.blueNorm.y * height };
  }
  if (manual.redOn && !redActive) {
    redActive = true;
    redTarget = { x: manual.redNorm.x * width, y: manual.redNorm.y * height };
  }

  // Smooth orb positions
  const baseDim = Math.min(width, height);
  tech.blueRadius = Math.max(30, Math.min(84, hasCamera && trackerSnap?.blue.active ? blueScale * baseDim * 0.42 : baseDim * 0.068));
  tech.redRadius = Math.max(30, Math.min(84, hasCamera && trackerSnap?.red.active ? redScale * baseDim * 0.42 : baseDim * 0.068));

  if (blueActive && blueTarget) {
    tech.bluePos = tech.bluePos
      ? {
          x: tech.bluePos.x + (blueTarget.x - tech.bluePos.x) * Math.min(1, dt * 16),
          y: tech.bluePos.y + (blueTarget.y - tech.bluePos.y) * Math.min(1, dt * 16)
        }
      : { ...blueTarget };
    tech.blueLevel = Math.min(1, tech.blueLevel + dt * 4.5);
    if (!tech.wasBlueActive) {
      audio.playOrbIgnite('blue');
      vfx.triggerKanji('蒼', tech.bluePos.x, tech.bluePos.y, '#63c8ff', 92);
    }
  } else {
    tech.blueLevel = Math.max(0, tech.blueLevel - dt * 3.2);
    if (tech.blueLevel <= 0.02) tech.bluePos = null;
  }
  tech.wasBlueActive = blueActive;

  if (redActive && redTarget) {
    tech.redPos = tech.redPos
      ? {
          x: tech.redPos.x + (redTarget.x - tech.redPos.x) * Math.min(1, dt * 16),
          y: tech.redPos.y + (redTarget.y - tech.redPos.y) * Math.min(1, dt * 16)
        }
      : { ...redTarget };
    tech.redLevel = Math.min(1, tech.redLevel + dt * 4.5);
    if (!tech.wasRedActive) {
      audio.playOrbIgnite('red');
      vfx.triggerKanji('赫', tech.redPos.x, tech.redPos.y, '#ff5c77', 92);
    }
  } else {
    tech.redLevel = Math.max(0, tech.redLevel - dt * 3.2);
    if (tech.redLevel <= 0.02) tech.redPos = null;
  }
  tech.wasRedActive = redActive;

  // Detect if Blue and Red are close enough to MERGE into Hollow Purple
  let handsClose = false;
  if (blueActive && redActive && tech.bluePos && tech.redPos) {
    const dist = Math.hypot(tech.bluePos.x - tech.redPos.x, tech.bluePos.y - tech.redPos.y);
    const mergeThreshold = Math.max(150, baseDim * 0.25);
    handsClose = dist < mergeThreshold;
  }

  const wantsMerge = (manual.merging && blueActive && redActive) || handsClose;

  // Individual technique camera gestures (only when NOT merging!)
  if (hasCamera && trackerSnap && !wantsMerge && tech.mergeCharge < 0.12 && tech.purpleCooldown <= 0.2) {
    const bHand = trackerSnap.blue;
    const rHand = trackerSnap.red;

    if (bHand.active && bHand.fresh) {
      const enteredPinchOrFist =
        (bHand.gesture === 'pinch' || bHand.gesture === 'fist') &&
        tech.prevBlueGesture !== bHand.gesture;
      const blueThrust = bHand.dScale > 0.28 || Math.hypot(bHand.vx, bHand.vy) > 1.85;
      if ((enteredPinchOrFist || blueThrust) && tech.bluePulseCooldown <= 0) {
        fireBluePulse();
      }
      tech.prevBlueGesture = bHand.gesture;
    }

    if (rHand.active && rHand.fresh) {
      const enteredPoint = rHand.gesture === 'point' && tech.prevRedGesture !== 'point';
      const redThrust = rHand.dScale > 0.26 || Math.hypot(rHand.vx, rHand.vy) > 1.7;
      if ((enteredPoint || redThrust) && tech.redBlastCooldown <= 0) {
        fireRedBlast(Math.max(-1.6, Math.min(1.6, rHand.vx * 0.6)), Math.max(-1.6, Math.min(1.6, rHand.vy * 0.6)));
      }
      tech.prevRedGesture = rHand.gesture;
    }
  }

  // Merge convergence & Hollow Purple firing logic
  if (wantsMerge && tech.purpleCooldown <= 0) {
    const rawMidX = (tech.bluePos.x + tech.redPos.x) * 0.5;
    const rawMidY = (tech.bluePos.y + tech.redPos.y) * 0.5;
    tech.midPos = { x: rawMidX, y: rawMidY };

    tech.mergeCharge = Math.min(1, tech.mergeCharge + dt * 0.92);
    tech.mergeAngle += dt * (4 + tech.mergeCharge * 18);
    tech.purpleRadius = Math.max(46, Math.min(110, baseDim * 0.088 * (0.7 + tech.mergeCharge * 0.45)));

    // Binary spiral orbit animation pulling Blue & Red together around the midpoint
    const orbitR = Math.max(4, (1 - tech.mergeCharge) * (manual.merging ? 110 : 62));
    tech.bluePos = {
      x: rawMidX + Math.cos(tech.mergeAngle) * orbitR,
      y: rawMidY + Math.sin(tech.mergeAngle) * orbitR
    };
    tech.redPos = {
      x: rawMidX + Math.cos(tech.mergeAngle + Math.PI) * orbitR,
      y: rawMidY + Math.sin(tech.mergeAngle + Math.PI) * orbitR
    };

    if (tech.mergeCharge > 0.25 && Math.random() < dt * 7.5) {
      audio.playCrack(0.35 + tech.mergeCharge * 0.6);
    }

    if (tech.mergeCharge >= 1) {
      tech.chargedHoldTime += dt;
      const forwardPush =
        hasCamera &&
        trackerSnap &&
        (trackerSnap.blue.dScale > 0.22 || trackerSnap.red.dScale > 0.22);

      // Fire when thrusting hands forward toward camera OR after brief charged climax!
      if (forwardPush || tech.chargedHoldTime >= 0.42) {
        fireHollowPurple(rawMidX, rawMidY);
      }
    }
  } else {
    // If hands spread apart rapidly right after reaching high charge, unleash Hollow Purple!
    if (tech.mergeCharge >= 0.85 && tech.purpleCooldown <= 0 && !handsClose) {
      fireHollowPurple();
    } else {
      tech.mergeCharge = Math.max(0, tech.mergeCharge - dt * 1.4);
      tech.chargedHoldTime = 0;
      if (tech.mergeCharge <= 0.01) {
        tech.midPos = null;
      }
    }
  }

  // Update Status Badge
  if (vfx.blast) {
    setStatusBadge('purple', '茈', 'HOLLOW PURPLE');
  } else if (tech.mergeCharge > 0.08) {
    setStatusBadge('merge', '茈', `MERGING ${Math.round(tech.mergeCharge * 100)}%`);
  } else if (tech.bluePulseCooldown > 0.2) {
    setStatusBadge('blue', '蒼', 'MAX OUTPUT: BLUE');
  } else if (tech.redBlastCooldown > 0.18) {
    setStatusBadge('red', '赫', 'REVERSAL: RED');
  } else if (blueActive && redActive) {
    setStatusBadge('both', '∞', 'BLUE & RED READY');
  } else if (blueActive) {
    setStatusBadge('blue', '蒼', 'LAPSE: BLUE');
  } else if (redActive) {
    setStatusBadge('red', '赫', 'REVERSAL: RED');
  } else {
    setStatusBadge('idle', '無', 'STANDBY');
  }

  syncManualButtons();

  // Audio + VFX updates
  audio.update({
    blueLevel: tech.blueLevel,
    redLevel: tech.redLevel,
    mergeCharge: tech.mergeCharge,
    purpleActive: Boolean(vfx.blast)
  });

  vfx.update(dt, tech);
  vfx.render(ctx, width, height, {
    video,
    mirror,
    hasCamera,
    showSkeleton,
    trackerSnap,
    state: tech
  });

  rafId = requestAnimationFrame(loop);
}

// Pointer dragging & flick gestures in Interactive Mode (or anytime orbs are active)
canvas.addEventListener('pointerdown', (e) => {
  if (!running) return;
  audio.unlock();
  const rect = canvas.getBoundingClientRect();
  const px = e.clientX - rect.left;
  const py = e.clientY - rect.top;

  const dBlue = tech.bluePos ? Math.hypot(px - tech.bluePos.x, py - tech.bluePos.y) : Infinity;
  const dRed = tech.redPos ? Math.hypot(px - tech.redPos.x, py - tech.redPos.y) : Infinity;

  if (dBlue < 92 && dBlue <= dRed) {
    manual.dragging = 'blue';
    manual.blueOn = true;
    manual.merging = false;
  } else if (dRed < 92) {
    manual.dragging = 'red';
    manual.redOn = true;
    manual.merging = false;
  } else if (tech.bluePos && tech.redPos) {
    // Clicking open space moves whichever orb is closer
    manual.dragging = dBlue <= dRed ? 'blue' : 'red';
    manual.merging = false;
  } else {
    // Summon Blue on left half, Red on right half
    if (px < width * 0.5) {
      manual.blueOn = true;
      manual.blueNorm = { x: px / width, y: py / height };
      manual.dragging = 'blue';
    } else {
      manual.redOn = true;
      manual.redNorm = { x: px / width, y: py / height };
      manual.dragging = 'red';
    }
  }

  manual.lastDragPos = { x: px, y: py };
  manual.lastDragTime = performance.now();
  canvas.setPointerCapture?.(e.pointerId);
});

canvas.addEventListener('pointermove', (e) => {
  if (!running || !manual.dragging) return;
  const rect = canvas.getBoundingClientRect();
  const px = Math.max(24, Math.min(width - 24, e.clientX - rect.left));
  const py = Math.max(24, Math.min(height - 24, e.clientY - rect.top));

  if (manual.dragging === 'blue') {
    manual.blueNorm = { x: px / width, y: py / height };
  } else if (manual.dragging === 'red') {
    manual.redNorm = { x: px / width, y: py / height };
  }

  const now = performance.now();
  const dt = Math.max(0.016, (now - manual.lastDragTime) / 1000);
  const vx = (px - manual.lastDragPos.x) / dt;
  const vy = (py - manual.lastDragPos.y) / dt;
  manual.lastDragVel = { vx, vy };
  manual.lastDragPos = { x: px, y: py };
  manual.lastDragTime = now;
});

canvas.addEventListener('pointerup', () => {
  if (manual.dragging && manual.lastDragVel) {
    const speed = Math.hypot(manual.lastDragVel.vx, manual.lastDragVel.vy);
    // Fast flick releases the individual technique!
    if (speed > 1350 && tech.mergeCharge < 0.25) {
      if (manual.dragging === 'blue') {
        fireBluePulse();
      } else if (manual.dragging === 'red') {
        fireRedBlast(
          Math.max(-1.6, Math.min(1.6, manual.lastDragVel.vx / 1200)),
          Math.max(-1.6, Math.min(1.6, manual.lastDragVel.vy / 1200))
        );
      }
    }
  }
  manual.dragging = null;
  manual.lastDragVel = null;
});

// UI Button Events
btnStartCamera.addEventListener('click', startCameraMode);
btnStartInteractive.addEventListener('click', startInteractiveMode);
btnExitMode.addEventListener('click', exitExperience);

btnMirror.addEventListener('click', () => {
  mirror = !mirror;
  btnMirror.setAttribute('aria-pressed', String(mirror));
  showToast(mirror ? 'Camera mirrored' : 'Camera unmirrored');
});

btnAudio.addEventListener('click', () => {
  audio.unlock();
  const next = !audio.enabled;
  audio.setEnabled(next);
  btnAudio.setAttribute('aria-pressed', String(next));
  iconAudioOn.classList.toggle('hidden', !next);
  iconAudioOff.classList.toggle('hidden', next);
  showToast(next ? 'Sound FX on' : 'Sound FX muted');
});

btnSkeleton.addEventListener('click', () => {
  showSkeleton = !showSkeleton;
  btnSkeleton.setAttribute('aria-pressed', String(showSkeleton));
  showToast(showSkeleton ? 'Hand tracking overlay on' : 'Hand tracking overlay off');
});

btnSnapshot.addEventListener('click', saveSnapshot);

btnRecord.addEventListener('click', () => {
  if (mediaRecorder) stopRecording();
  else startRecording();
});

btnHelp.addEventListener('click', () => helpDialog.showModal());
btnCloseHelp.addEventListener('click', () => helpDialog.close());
helpDialog.addEventListener('click', (e) => {
  if (e.target === helpDialog) helpDialog.close();
});

btnTriggerBlue.addEventListener('click', () => {
  audio.unlock();
  manual.blueOn = !manual.blueOn;
  if (!manual.blueOn) manual.merging = false;
  else manual.blueNorm = { x: 0.28, y: 0.48 };
  syncManualButtons();
});

btnFireBlue.addEventListener('click', fireBluePulse);

btnTriggerRed.addEventListener('click', () => {
  audio.unlock();
  manual.redOn = !manual.redOn;
  if (!manual.redOn) manual.merging = false;
  else manual.redNorm = { x: 0.72, y: 0.48 };
  syncManualButtons();
});

btnFireRed.addEventListener('click', () => fireRedBlast(0, 0));

btnTriggerMerge.addEventListener('click', () => {
  audio.unlock();
  manual.blueOn = true;
  manual.redOn = true;
  manual.merging = !manual.merging;
  if (manual.merging) {
    manual.blueNorm = { x: 0.44, y: 0.48 };
    manual.redNorm = { x: 0.56, y: 0.48 };
  } else {
    manual.blueNorm = { x: 0.28, y: 0.48 };
    manual.redNorm = { x: 0.72, y: 0.48 };
  }
  syncManualButtons();
});

btnTriggerPurple.addEventListener('click', () => {
  manual.blueOn = true;
  manual.redOn = true;
  fireHollowPurple(width * 0.5, height * 0.48);
});

// Keyboard shortcuts
window.addEventListener('keydown', (e) => {
  if (!running || e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
  const key = e.key.toLowerCase();
  if (key === 'b') {
    btnTriggerBlue.click();
  } else if (key === '1' || key === 'q') {
    fireBluePulse();
  } else if (key === 'r') {
    btnTriggerRed.click();
  } else if (key === '2' || key === 'e') {
    fireRedBlast(0, 0);
  } else if (key === 'm') {
    btnTriggerMerge.click();
  } else if (key === ' ') {
    e.preventDefault();
    btnTriggerPurple.click();
  } else if (key === 's') {
    saveSnapshot();
  } else if (key === 'escape' && helpDialog.open) {
    helpDialog.close();
  }
});
