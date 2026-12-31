import { CursedAudioEngine } from './audio.js';
import { CHARACTERS, CHARACTER_BY_ID } from './characters.js';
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

const gestureHint = document.getElementById('gestureHint');
const characterBar = document.getElementById('characterBar');
const manualControls = document.getElementById('manualControls');

const btnStartCamera = document.getElementById('btnStartCamera');
const btnStartInteractive = document.getElementById('btnStartInteractive');
const btnFlipCamera = document.getElementById('btnFlipCamera');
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
const helpEyebrow = document.getElementById('helpEyebrow');
const helpTitle = document.getElementById('helpTitle');
const guideSteps = document.getElementById('guideSteps');
const shortcutRow = document.getElementById('shortcutRow');
const btnExitMode = document.getElementById('btnExitMode');

const audio = new CursedAudioEngine();
const tracker = new HandTracker();
const vfx = new HollowPurpleVFX();

// App state
let running = false;
let hasCamera = false;
let facingMode = 'user';
let mirror = true;
let showSkeleton = false;
let stream = null;
let rafId = 0;
let lastTime = 0;
let toastTimer = 0;
let activeCharId = 'gojo';

// Technique state & cooldowns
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
  actionCooldown: 0,
  domainCooldown: 0,
  wasBlueActive: false,
  wasRedActive: false,
  prevBlueGesture: 'open',
  prevRedGesture: 'open'
};

// Manual / Interactive mode state
const manual = {
  blueOn: false,
  redOn: false,
  merging: false,
  blueNorm: { x: 0.28, y: 0.5 },
  redNorm: { x: 0.72, y: 0.5 },
  dragging: null,
  lastDragPos: null,
  lastDragTime: 0,
  lastDragVel: null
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

function currentChar() {
  return CHARACTER_BY_ID[activeCharId] || CHARACTERS[0];
}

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

// Render dynamic character selector bar
function renderCharacterBar() {
  characterBar.innerHTML = '';
  for (const ch of CHARACTERS) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.role = 'tab';
    btn.className = `char-pill${ch.id === activeCharId ? ' active' : ''}`;
    btn.setAttribute('aria-selected', String(ch.id === activeCharId));
    btn.dataset.charId = ch.id;

    const dot = document.createElement('span');
    dot.className = 'char-dot';
    dot.style.backgroundColor = ch.accent;
    dot.style.color = ch.accent;

    const text = document.createElement('span');
    text.textContent = ch.name;

    btn.append(dot, text);
    btn.addEventListener('click', () => selectCharacter(ch.id));
    characterBar.appendChild(btn);
  }
}

// Render active character technique action buttons
function renderActionBar() {
  const ch = currentChar();
  gestureHint.textContent = ch.hint;
  manualControls.innerHTML = '';

  for (const act of ch.actions) {
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `tech-btn ${act.kind}${act.subtle ? ' subtle' : ''}`;
    btn.dataset.actionId = act.id;
    btn.title = `${act.label} (${act.hotkey})`;

    const kanji = document.createElement('span');
    kanji.lang = 'ja';
    kanji.textContent = act.kanji;

    btn.append(kanji, ` ${act.label}`);
    btn.addEventListener('click', () => triggerAction(act.id));
    manualControls.appendChild(btn);
  }
  syncActionButtons();
}

function syncActionButtons() {
  const ch = currentChar();
  const domainOn = vfx.fx.domain?.id === ch.domainId;
  for (const btn of manualControls.querySelectorAll('.tech-btn')) {
    const id = btn.dataset.actionId;
    let active = false;
    if (id === 'blue_toggle') active = manual.blueOn || tech.blueLevel > 0.35;
    else if (id === 'red_toggle') active = manual.redOn || tech.redLevel > 0.35;
    else if (id === 'merge') active = manual.merging || tech.mergeCharge > 0.15;
    else if (id === 'domain') active = domainOn;
    else if (id === 'rika') active = vfx.fx.rikaAlpha > 0.5;
    else if (id === 'mahoraga') active = vfx.fx.mahoraga.active;
    btn.classList.toggle('active', active);
  }
}

function renderHelpDialog() {
  const ch = currentChar();
  helpEyebrow.textContent = ch.jp;
  helpTitle.textContent = `${ch.fullName} — Techniques`;
  guideSteps.innerHTML = '';

  for (const act of ch.actions) {
    const li = document.createElement('li');
    const badge = document.createElement('span');
    badge.className = `step-badge ${act.kind}`;
    badge.lang = 'ja';
    badge.textContent = act.kanji;

    const body = document.createElement('div');
    const title = document.createElement('strong');
    title.textContent = `${act.label} (${act.hotkey})`;
    const p = document.createElement('p');
    p.textContent = act.desc;

    body.append(title, p);
    li.append(badge, body);
    guideSteps.appendChild(li);
  }

  shortcutRow.innerHTML = `
    <span class="shortcut"><kbd>[</kbd><kbd>]</kbd> Switch Character</span>
    <span class="shortcut"><kbd>D</kbd> Domain</span>
    <span class="shortcut"><kbd>Space</kbd> Ultimate</span>
    <span class="shortcut"><kbd>S</kbd> Snapshot</span>
  `;
}

function selectCharacter(id) {
  if (!CHARACTER_BY_ID[id]) return;
  audio.unlock();
  activeCharId = id;
  const ch = currentChar();

  // Clean previous character persistent effects when switching
  vfx.fx.clearCharacterState();
  manual.merging = false;
  tech.mergeCharge = 0;

  if (id === 'gojo' && !hasCamera) {
    manual.blueOn = true;
    manual.redOn = true;
    manual.blueNorm = { x: 0.28, y: 0.48 };
    manual.redNorm = { x: 0.72, y: 0.48 };
  } else if (id !== 'gojo') {
    manual.blueOn = false;
    manual.redOn = false;
  }

  renderCharacterBar();
  renderActionBar();
  renderHelpDialog();
  setStatusBadge('both', ch.jp[0], `${ch.name.toUpperCase()} READY`);
  showToast(`${ch.fullName} (${ch.jp})`, 1400);
}

// ---- GOJO ----
function fireBluePulse() {
  audio.unlock();
  if (tech.bluePulseCooldown > 0) return;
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
  showToast('Lapse: Blue — Maximum Output', 1300);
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
  showToast('Reversal: Red — Blast!', 1300);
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

// Unified dispatcher for ALL 8 characters
function triggerAction(actionId, ctxPos = null, dirAngle = null) {
  audio.unlock();
  const ch = currentChar();
  const pos = ctxPos || tech.midPos || tech.redPos || tech.bluePos || { x: width * 0.5, y: height * 0.48 };

  switch (actionId) {
    // Gojo
    case 'blue_toggle':
      manual.blueOn = !manual.blueOn;
      if (!manual.blueOn) manual.merging = false;
      else manual.blueNorm = { x: 0.28, y: 0.48 };
      break;
    case 'blue_pull':
      fireBluePulse();
      break;
    case 'red_toggle':
      manual.redOn = !manual.redOn;
      if (!manual.redOn) manual.merging = false;
      else manual.redNorm = { x: 0.72, y: 0.48 };
      break;
    case 'red_blast':
      fireRedBlast(0, 0);
      break;
    case 'merge':
      manual.blueOn = true;
      manual.redOn = true;
      manual.merging = !manual.merging;
      manual.blueNorm = manual.merging ? { x: 0.44, y: 0.48 } : { x: 0.28, y: 0.48 };
      manual.redNorm = manual.merging ? { x: 0.56, y: 0.48 } : { x: 0.72, y: 0.48 };
      break;
    case 'purple':
      manual.blueOn = true;
      manual.redOn = true;
      fireHollowPurple(pos.x, pos.y);
      break;

    // Sukuna
    case 'dismantle':
      vfx.fx.triggerDismantle(pos.x, pos.y, width, height, dirAngle);
      audio.playSlash(1.1);
      setStatusBadge('red', '解', 'DISMANTLE');
      break;
    case 'cleave':
      vfx.fx.triggerCleave(pos.x, pos.y, width, height);
      audio.playCleaveFlurry();
      setStatusBadge('red', '捌', 'CLEAVE');
      showToast('Shrine: Cleave', 1200);
      break;
    case 'fuga':
      vfx.fx.triggerFuga(pos.x, pos.y, width, height);
      audio.playFuga();
      setStatusBadge('red', '開', 'FUGA — OPEN');
      showToast('Furnace: Open (開)', 1500);
      break;

    // Yuji
    case 'divergent':
      vfx.fx.triggerDivergentFist(pos.x, pos.y, width, height);
      audio.playDivergentFist();
      setStatusBadge('blue', '径', 'DIVERGENT FIST');
      break;
    case 'barrage':
      vfx.fx.triggerBarrage(width, height);
      for (let i = 0; i < 4; i++) setTimeout(() => audio.playCrack(0.8), i * 100);
      setStatusBadge('red', '連', 'SOUL BARRAGE');
      break;
    case 'black_flash':
      vfx.fx.triggerBlackFlash(pos.x, pos.y, width, height);
      audio.playBlackFlash();
      setStatusBadge('red', '黒', 'BLACK FLASH!');
      showToast('BLACK FLASH (黒閃)', 1500);
      break;

    // Megumi
    case 'dogs':
      vfx.fx.triggerDivineDogs(width, height);
      audio.playSlash(0.7);
      setStatusBadge('blue', '玉', 'DIVINE DOGS');
      break;
    case 'nue':
      vfx.fx.triggerNue(width, height);
      audio.playNueThunder();
      setStatusBadge('purple', '鵺', 'NUE LIGHTNING');
      break;
    case 'mahoraga':
      vfx.fx.triggerMahoraga(width, height);
      audio.playMahoragaWheel();
      setStatusBadge('both', '魔', 'MAHORAGA ADAPT');
      showToast('Eight-Handled Wheel turned', 1400);
      break;

    // Yuta
    case 'rika': {
      const on = vfx.fx.toggleRika(width, height);
      audio.playOrbIgnite('blue');
      setStatusBadge('blue', '里', on ? 'RIKA MANIFESTED' : 'RIKA DISMISSED');
      showToast(on ? 'Rika Manifested' : 'Rika Dismissed', 1200);
      break;
    }
    case 'cursed_speech':
      vfx.fx.triggerCursedSpeech(pos.x, pos.y, width, height);
      audio.playCursedSpeech();
      setStatusBadge('blue', '止', 'CURSED SPEECH: STOP!');
      break;
    case 'love_beam':
      vfx.fx.triggerLoveBeam(pos.x, pos.y, width, height);
      audio.playLoveBeam();
      setStatusBadge('purple', '愛', 'PURE LOVE BEAM');
      showToast('Pure Love Beam!', 1500);
      break;

    // Geto
    case 'swarm':
      vfx.fx.triggerSwarm(width, height);
      audio.playCrack(0.5);
      setStatusBadge('purple', '呪', 'CURSED SWARM');
      break;
    case 'uzumaki':
      vfx.fx.triggerUzumaki(pos.x, pos.y, width, height);
      audio.playUzumaki();
      setStatusBadge('purple', '渦', 'MAXIMUM: UZUMAKI');
      showToast('Maximum: Uzumaki (渦巻)', 1500);
      break;

    // Choso
    case 'supernova':
      vfx.fx.triggerSupernova(pos.x, pos.y);
      audio.playOrbIgnite('red');
      setTimeout(() => audio.playRedBlast(), 640);
      setStatusBadge('red', '超', 'SUPERNOVA');
      break;
    case 'piercing_blood':
      vfx.fx.triggerPiercingBlood(pos.x, pos.y, width, height, dirAngle ?? 0);
      audio.playPiercingBlood();
      setStatusBadge('red', '穿', 'PIERCING BLOOD');
      break;

    // Nanami
    case 'ratio_mark':
      vfx.fx.triggerRatioMark(width, height);
      audio.playCrack(0.45);
      setStatusBadge('both', '七', '7:3 RATIO MARK');
      break;
    case 'ratio_crit':
      vfx.fx.triggerRatioCrit(pos.x, pos.y, width, height);
      audio.playRatioCrit();
      setStatusBadge('both', '十', 'RATIO CRITICAL!');
      break;
    case 'collapse':
      vfx.fx.triggerCollapse(width, height);
      audio.playRedBlast();
      setStatusBadge('both', '瓦', 'COLLAPSE');
      break;

    // Domain Expansion (every character!)
    case 'domain': {
      const opened = vfx.fx.toggleDomain(ch.domainId, ch.domainJp, width, height);
      if (opened) {
        audio.playDomainExpand();
        setStatusBadge('purple', ch.domainJp[0], `${ch.domainName.toUpperCase()}`);
        showToast(`Domain Expansion: ${ch.domainName}`, 2000);
      } else {
        setStatusBadge('idle', '無', 'DOMAIN CLOSED');
        showToast('Domain Closed', 1200);
      }
      break;
    }
  }
  syncActionButtons();
}

function triggerUltimateForCurrent() {
  const ch = currentChar();
  const spaceAction = ch.actions.find((a) => a.hotkey === 'Space');
  if (spaceAction) triggerAction(spaceAction.id);
}

async function openCameraStream(mode) {
  if (stream) {
    stream.getTracks().forEach((track) => track.stop());
    stream = null;
  }
  stream = await navigator.mediaDevices.getUserMedia({
    video: {
      facingMode: mode,
      width: { ideal: 1280 },
      height: { ideal: 720 }
    },
    audio: false
  });
  video.srcObject = stream;
  await video.play();
  hasCamera = true;
  // Default mirror ON for selfie camera, OFF for rear camera
  mirror = mode === 'user';
  btnMirror.setAttribute('aria-pressed', String(mirror));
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
    await openCameraStream(facingMode);

    try {
      if (!tracker.ready) {
        await tracker.init((msg) => {
          loadingText.textContent = msg;
        });
      }
    } catch (err) {
      console.warn('MediaPipe failed to load:', err);
      showToast('Hand model offline — camera active with touch controls', 3200);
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

async function flipCamera() {
  if (!hasCamera) {
    showToast('Enable camera first to switch lenses');
    return;
  }
  facingMode = facingMode === 'user' ? 'environment' : 'user';
  try {
    await openCameraStream(facingMode);
    showToast(facingMode === 'user' ? 'Front camera' : 'Rear camera');
  } catch {
    facingMode = facingMode === 'user' ? 'environment' : 'user';
    showToast('Could not switch camera on this device');
  }
}

function startInteractiveMode() {
  audio.unlock();
  hasCamera = false;
  manual.blueOn = activeCharId === 'gojo';
  manual.redOn = activeCharId === 'gojo';
  manual.merging = false;
  manual.blueNorm = { x: 0.28, y: 0.48 };
  manual.redNorm = { x: 0.72, y: 0.48 };
  enterExperience();
  showToast('Pick a character below — swipe, tap, or use hotkeys!', 2800);
}

function enterExperience() {
  renderCharacterBar();
  renderActionBar();
  renderHelpDialog();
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
  vfx.fx.clearCharacterState();

  hudTop.classList.add('hidden');
  hudBottom.classList.add('hidden');
  startOverlay.classList.remove('hidden');
}

function saveSnapshot() {
  const link = document.createElement('a');
  link.download = `jjk-${activeCharId}-${Date.now()}.png`;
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
    a.download = `jjk-${activeCharId}-${Date.now()}.webm`;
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

function routeCharacterGestures(trackerSnap, bluePos, redPos, handsClose) {
  const bHand = trackerSnap.blue;
  const rHand = trackerSnap.red;
  if (tech.actionCooldown > 0) return;

  // Universal Domain Expansion hand sign (peace / crossed two fingers held by either hand)
  if (
    tech.domainCooldown <= 0 &&
    ((bHand.active && bHand.fresh && bHand.gesture === 'domain' && tech.prevBlueGesture !== 'domain') ||
      (rHand.active && rHand.fresh && rHand.gesture === 'domain' && tech.prevRedGesture !== 'domain'))
  ) {
    triggerAction('domain');
    tech.domainCooldown = 1.6;
    tech.actionCooldown = 0.6;
    return;
  }

  const swipeSpeed = (h) => Math.hypot(h.vx, h.vy);
  const swipeAngle = (h) => Math.atan2(h.vy, h.vx);
  const thrust = (h) => h.dScale > 0.27;
  const pos = (h, fallback) => (h.active ? fallback : { x: width * 0.5, y: height * 0.48 });

  switch (activeCharId) {
    case 'sukuna':
      if (handsClose) {
        triggerAction('cleave', { x: (bluePos.x + redPos.x) * 0.5, y: (bluePos.y + redPos.y) * 0.5 });
        tech.actionCooldown = 0.9;
      } else if (thrust(bHand) || thrust(rHand)) {
        triggerAction('fuga', pos(rHand, redPos || bluePos));
        tech.actionCooldown = 1.35;
      } else if (bHand.fresh && swipeSpeed(bHand) > 1.7) {
        triggerAction('dismantle', bluePos, swipeAngle(bHand));
        tech.actionCooldown = 0.38;
      } else if (rHand.fresh && swipeSpeed(rHand) > 1.7) {
        triggerAction('dismantle', redPos, swipeAngle(rHand));
        tech.actionCooldown = 0.38;
      }
      break;

    case 'yuji':
      if (handsClose && (thrust(bHand) || thrust(rHand) || bHand.gesture === 'fist' || rHand.gesture === 'fist')) {
        triggerAction('black_flash', { x: (bluePos.x + redPos.x) * 0.5, y: (bluePos.y + redPos.y) * 0.5 });
        tech.actionCooldown = 1.05;
      } else if (bHand.fresh && (thrust(bHand) || swipeSpeed(bHand) > 1.9)) {
        triggerAction('divergent', bluePos);
        tech.actionCooldown = 0.65;
      } else if (rHand.fresh && (thrust(rHand) || swipeSpeed(rHand) > 1.9)) {
        triggerAction('divergent', redPos);
        tech.actionCooldown = 0.65;
      }
      break;

    case 'megumi':
      if (handsClose && (bHand.gesture === 'pinch' || rHand.gesture === 'pinch')) {
        triggerAction('mahoraga');
        tech.actionCooldown = 1.0;
      } else if (bHand.fresh && rHand.fresh && swipeSpeed(bHand) > 1.6 && swipeSpeed(rHand) > 1.6) {
        triggerAction('nue');
        tech.actionCooldown = 1.1;
      } else if ((bHand.fresh && swipeSpeed(bHand) > 1.75) || (rHand.fresh && swipeSpeed(rHand) > 1.75)) {
        triggerAction('dogs');
        tech.actionCooldown = 0.85;
      }
      break;

    case 'yuta':
      if (handsClose) {
        triggerAction('love_beam', { x: (bluePos.x + redPos.x) * 0.5, y: (bluePos.y + redPos.y) * 0.5 });
        tech.actionCooldown = 1.4;
      } else if (rHand.fresh && rHand.gesture === 'point' && tech.prevRedGesture !== 'point') {
        triggerAction('cursed_speech', redPos);
        tech.actionCooldown = 0.9;
      } else if (bHand.fresh && bHand.gesture === 'fist' && tech.prevBlueGesture !== 'fist') {
        triggerAction('rika');
        tech.actionCooldown = 0.85;
      }
      break;

    case 'geto':
      if (handsClose) {
        triggerAction('uzumaki', { x: (bluePos.x + redPos.x) * 0.5, y: (bluePos.y + redPos.y) * 0.5 });
        tech.actionCooldown = 1.45;
      } else if ((bHand.fresh && swipeSpeed(bHand) > 1.65) || (rHand.fresh && swipeSpeed(rHand) > 1.65)) {
        triggerAction('swarm');
        tech.actionCooldown = 1.05;
      }
      break;

    case 'choso':
      if ((bHand.fresh && thrust(bHand)) || (rHand.fresh && thrust(rHand))) {
        const p = rHand.fresh ? redPos : bluePos;
        triggerAction('piercing_blood', p, rHand.fresh ? swipeAngle(rHand) : swipeAngle(bHand));
        tech.actionCooldown = 0.95;
      } else if (
        (bHand.fresh && bHand.gesture === 'pinch' && tech.prevBlueGesture !== 'pinch') ||
        (rHand.fresh && rHand.gesture === 'pinch' && tech.prevRedGesture !== 'pinch')
      ) {
        triggerAction('supernova', rHand.fresh ? redPos : bluePos);
        tech.actionCooldown = 1.1;
      }
      break;

    case 'nanami':
      if ((bHand.fresh && thrust(bHand)) || (rHand.fresh && thrust(rHand))) {
        triggerAction('ratio_crit', rHand.fresh ? redPos : bluePos);
        tech.actionCooldown = 0.95;
      } else if ((bHand.fresh && swipeSpeed(bHand) > 1.75) || (rHand.fresh && swipeSpeed(rHand) > 1.75)) {
        triggerAction('ratio_mark');
        tech.actionCooldown = 0.65;
      }
      break;
  }
}

function loop(nowMs) {
  if (!running) return;
  const dt = Math.min(0.05, Math.max(0.004, (nowMs - lastTime) / 1000));
  lastTime = nowMs;

  tech.purpleCooldown = Math.max(0, tech.purpleCooldown - dt);
  tech.bluePulseCooldown = Math.max(0, tech.bluePulseCooldown - dt);
  tech.redBlastCooldown = Math.max(0, tech.redBlastCooldown - dt);
  tech.actionCooldown = Math.max(0, tech.actionCooldown - dt);
  tech.domainCooldown = Math.max(0, tech.domainCooldown - dt);

  const isGojo = activeCharId === 'gojo';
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
      blueTarget = vfx.mapNormalizedToCanvas(trackerSnap.blue.nx, trackerSnap.blue.ny, video, width, height);
    }
    if (trackerSnap.red.active) {
      redActive = true;
      redScale = trackerSnap.red.scale;
      redTarget = vfx.mapNormalizedToCanvas(trackerSnap.red.nx, trackerSnap.red.ny, video, width, height);
    }
  }

  // Merge in manual orbs for Gojo
  if (manual.blueOn && !blueActive) {
    blueActive = true;
    blueTarget = { x: manual.blueNorm.x * width, y: manual.blueNorm.y * height };
  }
  if (manual.redOn && !redActive) {
    redActive = true;
    redTarget = { x: manual.redNorm.x * width, y: manual.redNorm.y * height };
  }

  const baseDim = Math.min(width, height);
  tech.blueRadius = Math.max(30, Math.min(84, hasCamera && trackerSnap?.blue.active ? blueScale * baseDim * 0.42 : baseDim * 0.068));
  tech.redRadius = Math.max(30, Math.min(84, hasCamera && trackerSnap?.red.active ? redScale * baseDim * 0.42 : baseDim * 0.068));

  // Show orbs visually only for Gojo (other characters use their own signature VFX!)
  if (isGojo && blueActive && blueTarget) {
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
    tech.blueLevel = Math.max(0, tech.blueLevel - dt * 4.0);
    if (tech.blueLevel <= 0.02) tech.bluePos = blueTarget || null;
  }
  tech.wasBlueActive = isGojo && blueActive;

  if (isGojo && redActive && redTarget) {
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
    tech.redLevel = Math.max(0, tech.redLevel - dt * 4.0);
    if (tech.redLevel <= 0.02) tech.redPos = redTarget || null;
  }
  tech.wasRedActive = isGojo && redActive;

  let handsClose = false;
  if (blueActive && redActive && blueTarget && redTarget) {
    const dist = Math.hypot(blueTarget.x - redTarget.x, blueTarget.y - redTarget.y);
    handsClose = dist < Math.max(150, baseDim * 0.25);
  }

  if (isGojo) {
    const wantsMerge = (manual.merging && blueActive && redActive) || handsClose;

    if (hasCamera && trackerSnap && !wantsMerge && tech.mergeCharge < 0.12 && tech.purpleCooldown <= 0.2) {
      const bHand = trackerSnap.blue;
      const rHand = trackerSnap.red;
      if (bHand.active && bHand.fresh && bHand.gesture === 'domain' && tech.prevBlueGesture !== 'domain' && tech.domainCooldown <= 0) {
        triggerAction('domain');
        tech.domainCooldown = 1.6;
      } else if (rHand.active && rHand.fresh && rHand.gesture === 'domain' && tech.prevRedGesture !== 'domain' && tech.domainCooldown <= 0) {
        triggerAction('domain');
        tech.domainCooldown = 1.6;
      } else {
        if (bHand.active && bHand.fresh) {
          const enteredPinchOrFist =
            (bHand.gesture === 'pinch' || bHand.gesture === 'fist') &&
            tech.prevBlueGesture !== bHand.gesture;
          const blueThrust = bHand.dScale > 0.28 || Math.hypot(bHand.vx, bHand.vy) > 1.85;
          if ((enteredPinchOrFist || blueThrust) && tech.bluePulseCooldown <= 0) fireBluePulse();
        }
        if (rHand.active && rHand.fresh) {
          const enteredPoint = rHand.gesture === 'point' && tech.prevRedGesture !== 'point';
          const redThrust = rHand.dScale > 0.26 || Math.hypot(rHand.vx, rHand.vy) > 1.7;
          if ((enteredPoint || redThrust) && tech.redBlastCooldown <= 0) {
            fireRedBlast(Math.max(-1.6, Math.min(1.6, rHand.vx * 0.6)), Math.max(-1.6, Math.min(1.6, rHand.vy * 0.6)));
          }
        }
      }
    }

    if (wantsMerge && tech.purpleCooldown <= 0) {
      const rawMidX = (tech.bluePos.x + tech.redPos.x) * 0.5;
      const rawMidY = (tech.bluePos.y + tech.redPos.y) * 0.5;
      tech.midPos = { x: rawMidX, y: rawMidY };
      tech.mergeCharge = Math.min(1, tech.mergeCharge + dt * 0.92);
      tech.mergeAngle += dt * (4 + tech.mergeCharge * 18);
      tech.purpleRadius = Math.max(46, Math.min(110, baseDim * 0.088 * (0.7 + tech.mergeCharge * 0.45)));

      const orbitR = Math.max(4, (1 - tech.mergeCharge) * (manual.merging ? 110 : 62));
      tech.bluePos = {
        x: rawMidX + Math.cos(tech.mergeAngle) * orbitR,
        y: rawMidY + Math.sin(tech.mergeAngle) * orbitR
      };
      tech.redPos = {
        x: rawMidX + Math.cos(tech.mergeAngle + Math.PI) * orbitR,
        y: rawMidY + Math.sin(tech.mergeAngle + Math.PI) * orbitR
      };
      if (tech.mergeCharge > 0.25 && Math.random() < dt * 7.5) audio.playCrack(0.35 + tech.mergeCharge * 0.6);

      if (tech.mergeCharge >= 1) {
        tech.chargedHoldTime += dt;
        const forwardPush =
          hasCamera && trackerSnap && (trackerSnap.blue.dScale > 0.22 || trackerSnap.red.dScale > 0.22);
        if (forwardPush || tech.chargedHoldTime >= 0.42) fireHollowPurple(rawMidX, rawMidY);
      }
    } else if (tech.mergeCharge >= 0.85 && tech.purpleCooldown <= 0 && !handsClose) {
      fireHollowPurple();
    } else {
      tech.mergeCharge = Math.max(0, tech.mergeCharge - dt * 1.4);
      tech.chargedHoldTime = 0;
      if (tech.mergeCharge <= 0.01) tech.midPos = null;
    }

    if (vfx.blast) setStatusBadge('purple', '茈', 'HOLLOW PURPLE');
    else if (tech.mergeCharge > 0.08) setStatusBadge('merge', '茈', `MERGING ${Math.round(tech.mergeCharge * 100)}%`);
    else if (vfx.fx.domain?.id === 'unlimited_void') setStatusBadge('purple', '無', 'UNLIMITED VOID');
    else if (blueActive && redActive) setStatusBadge('both', '∞', 'BLUE & RED READY');
    else if (blueActive) setStatusBadge('blue', '蒼', 'LAPSE: BLUE');
    else if (redActive) setStatusBadge('red', '赫', 'REVERSAL: RED');
    else setStatusBadge('idle', '無', 'GOJO READY');
  } else if (hasCamera && trackerSnap) {
    routeCharacterGestures(trackerSnap, blueTarget, redTarget, handsClose);
  }

  if (trackerSnap) {
    if (trackerSnap.blue.fresh) tech.prevBlueGesture = trackerSnap.blue.gesture;
    if (trackerSnap.red.fresh) tech.prevRedGesture = trackerSnap.red.gesture;
  }

  syncActionButtons();

  audio.update({
    blueLevel: isGojo ? tech.blueLevel : 0,
    redLevel: isGojo ? tech.redLevel : 0,
    mergeCharge: isGojo ? tech.mergeCharge : 0,
    purpleActive: Boolean(vfx.blast)
  });

  vfx.update(dt, tech, width, height);
  vfx.render(ctx, width, height, {
    video,
    mirror,
    hasCamera,
    showSkeleton,
    trackerSnap,
    state: isGojo
      ? tech
      : { ...tech, blueLevel: 0, redLevel: 0, mergeCharge: 0 }
  });

  rafId = requestAnimationFrame(loop);
}

// Pointer drag (Gojo) & swipe gestures (all characters!)
canvas.addEventListener('pointerdown', (e) => {
  if (!running) return;
  audio.unlock();
  const rect = canvas.getBoundingClientRect();
  const px = e.clientX - rect.left;
  const py = e.clientY - rect.top;

  if (activeCharId === 'gojo') {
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
    } else {
      manual.dragging = dBlue <= dRed ? 'blue' : 'red';
      if (manual.dragging === 'blue') manual.blueOn = true;
      else manual.redOn = true;
      manual.merging = false;
    }
  } else {
    manual.dragging = 'swipe';
  }

  manual.lastDragPos = { x: px, y: py };
  manual.lastDragTime = performance.now();
  manual.lastDragVel = null;
  canvas.setPointerCapture?.(e.pointerId);
});

canvas.addEventListener('pointermove', (e) => {
  if (!running || !manual.dragging) return;
  const rect = canvas.getBoundingClientRect();
  const px = Math.max(24, Math.min(width - 24, e.clientX - rect.left));
  const py = Math.max(24, Math.min(height - 24, e.clientY - rect.top));

  if (manual.dragging === 'blue') manual.blueNorm = { x: px / width, y: py / height };
  else if (manual.dragging === 'red') manual.redNorm = { x: px / width, y: py / height };

  const now = performance.now();
  const dt = Math.max(0.016, (now - manual.lastDragTime) / 1000);
  manual.lastDragVel = {
    vx: (px - manual.lastDragPos.x) / dt,
    vy: (py - manual.lastDragPos.y) / dt
  };
  manual.lastDragPos = { x: px, y: py };
  manual.lastDragTime = now;
});

canvas.addEventListener('pointerup', (e) => {
  if (!manual.dragging) return;
  const rect = canvas.getBoundingClientRect();
  const px = e.clientX - rect.left;
  const py = e.clientY - rect.top;
  const speed = manual.lastDragVel ? Math.hypot(manual.lastDragVel.vx, manual.lastDragVel.vy) : 0;
  const angle = manual.lastDragVel ? Math.atan2(manual.lastDragVel.vy, manual.lastDragVel.vx) : 0;

  if (activeCharId === 'gojo') {
    if (speed > 1350 && tech.mergeCharge < 0.25) {
      if (manual.dragging === 'blue') fireBluePulse();
      else if (manual.dragging === 'red') {
        fireRedBlast(
          Math.max(-1.6, Math.min(1.6, manual.lastDragVel.vx / 1200)),
          Math.max(-1.6, Math.min(1.6, manual.lastDragVel.vy / 1200))
        );
      }
    }
  } else {
    // Swipe or tap triggers active character's signature attack at your finger/cursor!
    const map = {
      sukuna: speed > 700 ? 'dismantle' : 'cleave',
      yuji: speed > 900 ? 'black_flash' : 'divergent',
      megumi: speed > 800 ? 'dogs' : 'nue',
      yuta: speed > 800 ? 'cursed_speech' : 'love_beam',
      geto: speed > 800 ? 'swarm' : 'uzumaki',
      choso: speed > 800 ? 'piercing_blood' : 'supernova',
      nanami: speed > 800 ? 'ratio_crit' : 'ratio_mark'
    };
    triggerAction(map[activeCharId] || 'dismantle', { x: px, y: py }, angle);
  }

  manual.dragging = null;
  manual.lastDragVel = null;
});

// Top HUD buttons
btnStartCamera.addEventListener('click', startCameraMode);
btnStartInteractive.addEventListener('click', startInteractiveMode);
btnFlipCamera.addEventListener('click', flipCamera);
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

btnHelp.addEventListener('click', () => {
  renderHelpDialog();
  helpDialog.showModal();
});
btnCloseHelp.addEventListener('click', () => helpDialog.close());
helpDialog.addEventListener('click', (e) => {
  if (e.target === helpDialog) helpDialog.close();
});

// Keyboard shortcuts
window.addEventListener('keydown', (e) => {
  if (!running || e.target.tagName === 'INPUT' || e.target.tagName === 'TEXTAREA') return;
  const key = e.key.toLowerCase();
  const ch = currentChar();

  if (key === '[') {
    const idx = CHARACTERS.findIndex((c) => c.id === activeCharId);
    selectCharacter(CHARACTERS[(idx - 1 + CHARACTERS.length) % CHARACTERS.length].id);
  } else if (key === ']') {
    const idx = CHARACTERS.findIndex((c) => c.id === activeCharId);
    selectCharacter(CHARACTERS[(idx + 1) % CHARACTERS.length].id);
  } else if (key === 's') {
    saveSnapshot();
  } else if (key === 'escape' && helpDialog.open) {
    helpDialog.close();
  } else if (key === ' ') {
    e.preventDefault();
    triggerUltimateForCurrent();
  } else {
    const match = ch.actions.find((a) => a.hotkey.toLowerCase() === key);
    if (match) triggerAction(match.id);
  }
});

// Pre-render character strip
renderCharacterBar();
renderActionBar();
renderHelpDialog();
