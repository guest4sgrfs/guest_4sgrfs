/**
 * Real-time two-hand tracker powered by MediaPipe Tasks Vision HandLandmarker.
 * Includes persistent Blue/Red hand identity tracking, overlap grace persistence
 * (so hands merging/clapping never cause flickering drops), and forward-thrust detection.
 */

const MEDIAPIPE_VERSION = '0.10.14';
const MEDIAPIPE_CDN = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/vision_bundle.mjs`;
const MEDIAPIPE_WASM = `https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${MEDIAPIPE_VERSION}/wasm`;
const HAND_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

export const HAND_CONNECTIONS = [
  [0, 1], [1, 2], [2, 3], [3, 4],
  [0, 5], [5, 6], [6, 7], [7, 8],
  [5, 9], [9, 10], [10, 11], [11, 12],
  [9, 13], [13, 14], [14, 15], [15, 16],
  [13, 17], [17, 18], [18, 19], [19, 20],
  [0, 17]
];

const GRACE_MS = 380;

function dist2D(a, b) {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

function classifyGesture(landmarks) {
  const wrist = landmarks[0];
  const scale = Math.max(0.05, dist2D(wrist, landmarks[9]));

  const thumbTip = landmarks[4];
  const indexTip = landmarks[8];
  const middleTip = landmarks[12];
  const ringTip = landmarks[16];
  const pinkyTip = landmarks[20];

  const isExtended = (tip, pip) => dist2D(wrist, tip) > dist2D(wrist, pip) * 1.12;
  const indexExt = isExtended(indexTip, landmarks[6]);
  const middleExt = isExtended(middleTip, landmarks[10]);
  const ringExt = isExtended(ringTip, landmarks[14]);
  const pinkyExt = isExtended(pinkyTip, landmarks[18]);

  const pinchDist = dist2D(thumbTip, indexTip) / scale;
  if (pinchDist < 0.38) return 'pinch';
  if (indexExt && !middleExt && !ringExt && !pinkyExt) return 'point';
  if (indexExt && middleExt && !ringExt && !pinkyExt) return 'domain';
  if (!indexExt && !middleExt && !ringExt && !pinkyExt) return 'fist';
  return 'open';
}

function extractPalmPoint(landmarks, mirror) {
  // Average wrist + 4 MCP joints for a rock-steady palm center
  const indices = [0, 5, 9, 13, 17];
  let x = 0;
  let y = 0;
  for (const i of indices) {
    x += landmarks[i].x;
    y += landmarks[i].y;
  }
  x /= indices.length;
  y /= indices.length;

  // Offset slightly above the palm center toward the middle knuckle/fingertips
  // so orbs float visually right in front of the hand.
  const indexTip = landmarks[8];
  const middleMcp = landmarks[9];
  const fx = x * 0.65 + (middleMcp.x * 0.6 + indexTip.x * 0.4) * 0.35;
  const fy = y * 0.65 + (middleMcp.y * 0.6 + indexTip.y * 0.4) * 0.35;

  const scale = Math.max(0.04, dist2D(landmarks[0], landmarks[9]));
  const gesture = classifyGesture(landmarks);

  return {
    nx: mirror ? 1 - fx : fx,
    ny: fy,
    scale,
    gesture,
    landmarks: mirror
      ? landmarks.map((pt) => ({ x: 1 - pt.x, y: pt.y, z: pt.z }))
      : landmarks.map((pt) => ({ x: pt.x, y: pt.y, z: pt.z }))
  };
}

export class HandTracker {
  constructor() {
    this.landmarker = null;
    this.ready = false;
    this.lastVideoTime = -1;

    // Smoothed persistent slots for Left (Blue) and Right (Red) orbs
    this.slots = {
      blue: this._createSlot(),
      red: this._createSlot()
    };
  }

  _createSlot() {
    return {
      active: false,
      visible: false,
      nx: 0.5,
      ny: 0.5,
      vx: 0,
      vy: 0,
      scale: 0.14,
      dScale: 0,
      gesture: 'open',
      landmarks: null,
      lastSeen: -Infinity
    };
  }

  async init(onProgress = () => {}) {
    onProgress('Loading vision runtime...');
    const vision = await import(MEDIAPIPE_CDN);
    const { HandLandmarker, FilesetResolver } = vision;

    onProgress('Loading hand tracking model...');
    const filesetResolver = await FilesetResolver.forVisionTasks(MEDIAPIPE_WASM);

    try {
      this.landmarker = await HandLandmarker.createFromOptions(filesetResolver, {
        baseOptions: {
          modelAssetPath: HAND_MODEL_URL,
          delegate: 'GPU'
        },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.52,
        minHandPresenceConfidence: 0.48,
        minTrackingConfidence: 0.48
      });
    } catch {
      // Automatic CPU fallback for devices without WebGL/GPU delegate support
      this.landmarker = await HandLandmarker.createFromOptions(filesetResolver, {
        baseOptions: {
          modelAssetPath: HAND_MODEL_URL,
          delegate: 'CPU'
        },
        runningMode: 'VIDEO',
        numHands: 2,
        minHandDetectionConfidence: 0.52,
        minHandPresenceConfidence: 0.48,
        minTrackingConfidence: 0.48
      });
    }

    this.ready = true;
  }

  detect(video, nowMs, mirror = true) {
    if (!this.ready || !this.landmarker || video.readyState < 2) {
      return this._snapshot(nowMs);
    }

    if (video.currentTime === this.lastVideoTime) {
      return this._snapshot(nowMs);
    }
    this.lastVideoTime = video.currentTime;

    const results = this.landmarker.detectForVideo(video, nowMs);
    const detected = (results.landmarks || []).map((lm) => extractPalmPoint(lm, mirror));

    this._assignSlots(detected, nowMs);
    return this._snapshot(nowMs);
  }

  _assignSlots(detected, nowMs) {
    const blue = this.slots.blue;
    const red = this.slots.red;

    if (detected.length >= 2) {
      // Take the two most confident/first hands.
      // When previously both active, assign via minimum total travel distance to stop Blue/Red swapping mid-merge.
      const h0 = detected[0];
      const h1 = detected[1];

      const bothRecent = blue.visible && red.visible;
      if (bothRecent) {
        const directCost =
          Math.hypot(h0.nx - blue.nx, h0.ny - blue.ny) +
          Math.hypot(h1.nx - red.nx, h1.ny - red.ny);
        const swapCost =
          Math.hypot(h1.nx - blue.nx, h1.ny - blue.ny) +
          Math.hypot(h0.nx - red.nx, h0.ny - red.ny);
        if (directCost <= swapCost) {
          this._updateSlot(blue, h0, nowMs);
          this._updateSlot(red, h1, nowMs);
        } else {
          this._updateSlot(blue, h1, nowMs);
          this._updateSlot(red, h0, nowMs);
        }
      } else {
        // Viewer's left side = Blue (蒼), viewer's right side = Red (赫)
        if (h0.nx <= h1.nx) {
          this._updateSlot(blue, h0, nowMs);
          this._updateSlot(red, h1, nowMs);
        } else {
          this._updateSlot(blue, h1, nowMs);
          this._updateSlot(red, h0, nowMs);
        }
      }
    } else if (detected.length === 1) {
      const h = detected[0];
      const blueRecent = nowMs - blue.lastSeen < GRACE_MS;
      const redRecent = nowMs - red.lastSeen < GRACE_MS;

      if (blueRecent && redRecent) {
        // Likely hands just overlapped during a clap/merge — keep the closer slot updated
        // and gently pull the other slot toward it so the merge stays locked!
        const db = Math.hypot(h.nx - blue.nx, h.ny - blue.ny);
        const dr = Math.hypot(h.nx - red.nx, h.ny - red.ny);
        if (db < 0.22 && dr < 0.22) {
          this._updateSlot(blue, h, nowMs);
          this._updateSlot(red, h, nowMs);
        } else if (db <= dr) {
          this._updateSlot(blue, h, nowMs);
        } else {
          this._updateSlot(red, h, nowMs);
        }
      } else if (blueRecent && !redRecent) {
        this._updateSlot(blue, h, nowMs);
      } else if (redRecent && !blueRecent) {
        this._updateSlot(red, h, nowMs);
      } else {
        // First hand appearing: screen left = Blue, screen right = Red
        if (h.nx < 0.5) {
          this._updateSlot(blue, h, nowMs);
        } else {
          this._updateSlot(red, h, nowMs);
        }
      }
    }

    // Apply grace persistence expiration
    if (nowMs - blue.lastSeen > GRACE_MS) {
      blue.active = false;
      blue.visible = false;
      blue.landmarks = null;
    }
    if (nowMs - red.lastSeen > GRACE_MS) {
      red.active = false;
      red.visible = false;
      red.landmarks = null;
    }
  }

  _updateSlot(slot, obs, nowMs) {
    const dt = Math.max(0.012, Math.min(0.1, (nowMs - slot.lastSeen) / 1000 || 0.016));
    const smooth = slot.visible ? 0.36 : 1;

    const prevX = slot.nx;
    const prevY = slot.ny;
    const prevScale = slot.scale;

    slot.nx = slot.visible ? slot.nx + (obs.nx - slot.nx) * smooth : obs.nx;
    slot.ny = slot.visible ? slot.ny + (obs.ny - slot.ny) * smooth : obs.ny;
    slot.scale = slot.visible ? slot.scale + (obs.scale - slot.scale) * 0.28 : obs.scale;

    if (slot.visible && nowMs - slot.lastSeen < 160) {
      slot.vx = slot.vx * 0.55 + ((slot.nx - prevX) / dt) * 0.45;
      slot.vy = slot.vy * 0.55 + ((slot.ny - prevY) / dt) * 0.45;
      slot.dScale = slot.dScale * 0.5 + ((slot.scale - prevScale) / dt) * 0.5;
    } else {
      slot.vx = 0;
      slot.vy = 0;
      slot.dScale = 0;
    }

    slot.gesture = obs.gesture;
    slot.landmarks = obs.landmarks;
    slot.lastSeen = nowMs;
    slot.active = true;
    slot.visible = true;
  }

  _snapshot(nowMs) {
    return {
      blue: { ...this.slots.blue, fresh: nowMs - this.slots.blue.lastSeen < 120 },
      red: { ...this.slots.red, fresh: nowMs - this.slots.red.lastSeen < 120 },
      handCount: (this.slots.blue.active ? 1 : 0) + (this.slots.red.active ? 1 : 0)
    };
  }

  dispose() {
    if (this.landmarker) {
      this.landmarker.close();
      this.landmarker = null;
    }
    this.ready = false;
  }
}
