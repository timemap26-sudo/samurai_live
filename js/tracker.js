// Camera + MediaPipe hand landmarks → sword poses in screen pixels.
const WASM_BYTES = 11153617, MODEL_BYTES = 7819105;
import { findStick, SIZE, REACH } from './stick.js';
let landmarker, fileset, modelBuf, HandLandmarker, stream, delegate = new URLSearchParams(location.search).has('cpu') ? 'CPU' : 'GPU', loading, handsWanted = 1;
export const video = document.createElement('video');
/** The exact frame the last detection ran on, shown in the side window. */
export const still = document.createElement('canvas'); const sctx = still.getContext('2d', { alpha: false });
video.playsInline = true; video.muted = true; video.setAttribute('playsinline', '');

async function pull(url, total, onBytes) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`);
  if (!r.body?.getReader) { const b = new Uint8Array(await r.arrayBuffer()); onBytes(total); return b; }
  const rd = r.body.getReader(), chunks = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; chunks.push(value); n += value.length; onBytes(Math.min(n, total)); }
  const b = new Uint8Array(n); let o = 0; for (const c of chunks) { b.set(c, o); o += c.length; } return b;
}

async function build() {
  const opts = d => ({ baseOptions: { modelAssetBuffer: modelBuf.slice(), delegate: d }, runningMode: 'VIDEO', numHands: handsWanted,
    minHandDetectionConfidence: .3, minHandPresenceConfidence: .3, minTrackingConfidence: .3 });
  try { landmarker = await HandLandmarker.createFromOptions(fileset, opts(delegate)); }
  catch (e) { if (delegate === 'CPU') throw e; delegate = 'CPU'; landmarker = await HandLandmarker.createFromOptions(fileset, opts('CPU')); }
}

export function load(onProgress) {
  return loading ||= (async () => {
    const got = [0, 0], upd = i => n => { got[i] = n; onProgress((got[0] + got[1]) / (WASM_BYTES + MODEL_BYTES)); };
    const base = new URL('../', import.meta.url);
    const [mod, wasm, model] = await Promise.all([
      import('../vendor/mediapipe/vision_bundle.mjs'),
      pull(new URL('vendor/mediapipe/wasm/vision_wasm_internal.wasm', base), WASM_BYTES, upd(0)),
      pull(new URL('models/hand_landmarker.task', base), MODEL_BYTES, upd(1)),
    ]);
    HandLandmarker = mod.HandLandmarker; modelBuf = model;
    fileset = { wasmLoaderPath: new URL('vendor/mediapipe/wasm/vision_wasm_internal.js', base).href,
      wasmBinaryPath: URL.createObjectURL(new Blob([wasm], { type: 'application/wasm' })) };
    await build();
  })().catch(e => { loading = null; throw e; });
}

export async function setHands(n) { if (n === handsWanted) return; handsWanted = n; if (landmarker) await landmarker.setOptions({ numHands: n }); }

export async function openCamera(facing) {
  closeCamera();
  if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('no camera api'), { name: 'NoApi' });
  stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 60 } } });
  video.srcObject = stream; await video.play();
  lastTime = -1; tile = 0; wide = 0; wait = 400; slots.length = 0; still.width = still.height = 2;
}
export function closeCamera() { stream?.getTracks().forEach(t => t.stop()); stream = null; video.srcObject = null; }
export const live = () => !!stream && video.readyState >= 2;
/** iPadOS can suspend the camera in the background; wake it when we return. */
export function nudge() { if (stream && video.paused) video.play().catch(() => {}); return !stream || stream.getVideoTracks()[0]?.readyState === 'live'; }

// ---- One Euro filter: steady when still, no lag in a swing
class Euro {
  constructor(min, beta) { this.min = min; this.beta = beta; this.x = null; this.d = 0; }
  f(x, dt) {
    if (this.x === null) { this.x = x; return x; }
    const a = c => 1 / (1 + 1 / (2 * Math.PI * c * dt)), dx = (x - this.x) / dt;
    this.d += a(1.5) * (dx - this.d);
    return this.x += a(this.min + this.beta * Math.abs(this.d)) * (x - this.x);
  }
}
const slots = []; let lastTime = -1, stamp = 0, fails = 0;
const patch = document.createElement('canvas'); patch.width = patch.height = SIZE; const pctx = patch.getContext('2d', { willReadFrequently: true, alpha: false });
const zoom = document.createElement('canvas'); zoom.width = zoom.height = 512; const zctx = zoom.getContext('2d', { alpha: false }); let tile = 0, wide = 0, wait = 400;
export const hasStill = () => still.width > 2;
const norm = v => { const d = Math.hypot(...v) || 1; return v.map(a => a / d); };

const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
/**
 * Real stick in the fist? Needs several agreeing frames, and it must travel or turn with the hand:
 * a door frame or shelf that happens to line up with the fist stays put. A fast swing blurs the stick away, so the last angle between stick and knuckles carries the blade through the blur.
 */
function stickAngle(s, h, vw, vh, mirror) {
  const at = i => [h.raw[i].x * vw, h.raw[i].y * vh], g = [0, 0];
  for (const i of [5, 9, 13, 17, 6, 10, 14, 18]) { const q = at(i); g[0] += q[0] / 8; g[1] += q[1] / 8; }
  const a = at(5), b = at(17), w = at(0), m = at(9), palm = Math.max(Math.hypot(m[0] - w[0], m[1] - w[1]), Math.hypot(a[0] - b[0], a[1] - b[1]) * 1.15);
  if (palm < 14) return null;
  const axis = Math.atan2(a[1] - b[1], a[0] - b[0]), R = palm * REACH;
  pctx.fillStyle = '#000'; pctx.fillRect(0, 0, SIZE, SIZE); pctx.drawImage(video, g[0] - R, g[1] - R, R * 2, R * 2, 0, 0, SIZE, SIZE);
  const f = findStick(pctx.getImageData(0, 0, SIZE, SIZE).data, axis, s.conf > .2 ? axis + s.rel : null);
  if (f) {
    const rel = wrap(f.ang - axis), agree = s.conf > 0 && Math.abs(wrap(rel - s.rel)) < .45;
    if (agree) { s.rel = wrap(s.rel + wrap(rel - s.rel) * .4); s.len += (f.len - s.len) * .2; s.conf = Math.min(1.6, s.conf + .2); }
    else if (s.conf <= .2) {
      if (!s.from || Math.abs(wrap(rel - s.rel)) > .45) { s.moves = false; s.from = [g[0], g[1], f.ang]; } // same stick after a gap keeps its evidence
      s.rel = rel; s.len = f.len; s.conf = .2;
    }
    else s.conf -= .15;
    if (agree && !s.moves) {
      const [x, y, a0] = s.from, side = q => Math.abs((g[0] - x) * Math.sin(q) - (g[1] - y) * Math.cos(q));
      s.moves = Math.min(side(f.ang), side(a0)) > palm || Math.abs(wrap(f.ang - a0)) > .22;
    }
    s.found = agree ? f.ang : null;
  } else { s.conf = Math.max(0, s.conf - .06); s.found = null; }
  s.held = s.held ? s.conf >= .3 : s.moves && s.conf >= .9;
  if (!s.held) return null;
  const ang = s.found ?? axis + s.rel;
  return { ang: mirror ? Math.PI - ang : ang, len: s.len * palm / vh, seen: s.found !== null };
}

/** Runs detection when the camera has a new frame. Returns null when there is nothing new. */
export function detect(view) {
  if (!live() || video.currentTime === lastTime) return null;
  lastTime = video.currentTime;
  if (still.width !== video.videoWidth || still.height !== video.videoHeight) { still.width = video.videoWidth; still.height = video.videoHeight; }
  sctx.drawImage(video, 0, 0);
  if (!landmarker) return null;
  const now = performance.now(); stamp = Math.max(stamp + 1, now);
  // A fist a metre away is tiny in a wide frame. While no hand is tracked, look at square close-ups in
  // turn; once found, stay on that crop, because the tracker follows the hand in crop coordinates.
  const vw0 = video.videoWidth, vh0 = video.videoHeight, sq = Math.min(vw0, vh0), k = [0, .5, 0, 1][tile];
  const cx = tile ? (vw0 - sq) * k : 0, cy = tile ? (vh0 - sq) * k : 0, cw = tile ? sq : vw0, ch = tile ? sq : vh0;
  let res;
  try {
    if (tile) zctx.drawImage(video, cx, cy, sq, sq, 0, 0, 512, 512);
    res = landmarker.detectForVideo(tile ? zoom : video, stamp); fails = 0;
  }
  catch (e) {
    if (++fails === 3 && delegate === 'GPU') { console.warn('GPU tracking failed, using CPU', e); const old = landmarker; landmarker = null; delegate = 'CPU'; try { old.close(); } catch {} build().catch(console.error); }
    return null;
  }
  const { scale, ox, oy, vw, vh, mirror, W, H } = view, out = [];
  if (!res.landmarks.length) tile = (tile + 1) % 4;
  else if (!tile) { wide = now; if (res.landmarks.length > 1) wait = 400; }
  else if (handsWanted > 1 && res.landmarks.length < 2) { // the other hand may be outside this crop: glance at the whole frame, less and less often
    if (now - wide > wait) { tile = 0; wide = now; wait = Math.min(12000, wait * 2); }
  }
  for (const crop of res.landmarks) {
    const lm = crop.map(q => ({ x: (cx + q.x * cw) / vw0, y: (cy + q.y * ch) / vh0, z: q.z * cw / vw0 }));
    const p = lm.map(q => [mirror ? W - (ox + q.x * vw * scale) : ox + q.x * vw * scale, oy + q.y * vh * scale, q.z * vw * scale]);
    const mid = (...i) => [0, 1, 2].map(k => i.reduce((s, j) => s + p[j][k], 0) / i.length), sub = (a, b) => a.map((v, i) => v - b[i]);
    const grip = mid(5, 9, 13, 17, 6, 10, 14, 18);
    const palm = Math.max(Math.hypot(...sub(p[9], p[0])), Math.hypot(...sub(p[5], p[17])) * 1.15);
    // the handle lies across the fingers: little finger → index finger
    const axis = sub(mid(5, 5, 6), mid(17, 17, 18)); axis[2] *= .7;
    let edge = sub(p[9], p[0]);
    out.push({ grip, palm, axis, edge, raw: lm });
  }
  // keep each hand on its own filter slot
  const used = new Set(), poses = [], pairs = [], mine = new Map();
  for (const h of out) for (const c of slots) if (now - c.t < 500) { const d = Math.hypot(c.x - h.grip[0], c.y - h.grip[1]); if (d < Math.max(W, H) * .5) pairs.push([d, h, c]); }
  for (const [, h, c] of pairs.sort((a, b) => a[0] - b[0])) if (!mine.has(h) && !used.has(c)) { mine.set(h, c); used.add(c); }
  for (const h of out) {
    let s = mine.get(h);
    if (!s) {
      s = slots.find(c => !used.has(c) && now - c.t >= 500);
      if (!s) { if (slots.length >= 2) continue; s = { id: slots.length }; slots.push(s); }
      Object.assign(s, { t: now - 33, g: [0, 0, 0].map(() => new Euro(2.2, .012)), a: [0, 0, 0].map(() => new Euro(1.6, 1.3)), e: [0, 0, 0].map(() => new Euro(1.2, .8)), k: new Euro(.8, .002), conf: 0, rel: 0, len: 0, held: false, found: null, moves: false, from: null });
    }
    used.add(s);
    const dt = Math.min(.2, Math.max(.008, (now - s.t) / 1000));
    let a = norm(h.axis);
    const flat = Math.hypot(a[0], a[1]), MIN = .72; // never let the blade vanish straight into the lens
    if (flat < MIN) { const k = MIN / (flat || 1e-3); a = [a[0] * k, a[1] * k, Math.sign(a[2]) * Math.sqrt(1 - MIN * MIN)]; }
    const stick = stickAngle(s, h, vw, vh, mirror);
    if (stick) a = [Math.cos(stick.ang), Math.sin(stick.ang), a[2] * .2];
    a = norm(a.map((v, i) => s.a[i].f(v, dt)));
    let e = norm(h.edge); const dp = e[0] * a[0] + e[1] * a[1] + e[2] * a[2];
    e = norm(norm(e.map((v, i) => v - dp * a[i])).map((v, i) => s.e[i].f(v, dt)));
    const g = h.grip.map((v, i) => s.g[i].f(v, dt)), palm = s.k.f(h.palm, dt);
    Object.assign(s, { t: now, x: h.grip[0], y: h.grip[1] });
    poses.push({ id: s.id, x: g[0], y: g[1], a, e, palm, raw: h.raw, stick, t: now });
  }
  return poses;
}
export const info = () => delegate;
