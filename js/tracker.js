// Camera in, hand poses and movement out. The hand model runs in a worker so it never holds up a frame.
import { Detector } from './core.js';
import { Motion } from './motion.js';
const WASM_BYTES = 11153617, MODEL_BYTES = 7819105, Q = new URLSearchParams(location.search), only = Q.has('cpu') ? 'CPU' : Q.has('gpu') ? 'GPU' : null;
let engine = null, stream, loading, busy = false, gen = 0, lastTime = -1, result = null, ms = 0, label = '';
export const motion = new Motion();
export const video = document.createElement('video');
video.playsInline = true; video.muted = true; video.setAttribute('playsinline', '');

async function pull(url, total, onBytes) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`);
  if (!r.body?.getReader) { const b = new Uint8Array(await r.arrayBuffer()); onBytes(total); return b; }
  const rd = r.body.getReader(), chunks = []; let n = 0;
  for (;;) { const { done, value } = await rd.read(); if (done) break; chunks.push(value); n += value.length; onBytes(Math.min(n, total)); }
  const b = new Uint8Array(n); let o = 0; for (const c of chunks) { b.set(c, o); o += c.length; } return b;
}
const deliver = (hands, t, g, took) => { busy = false; ms = took; if (g === gen) result = { hands, t }; };

function startWorker(fileset, model) {
  return new Promise((ok, no) => {
    const w = new Worker(new URL('./worker.js', import.meta.url)), timer = setTimeout(() => no(new Error('worker timeout')), 40000);
    const fail = e => { clearTimeout(timer); w.terminate(); no(e); };
    w.onerror = e => fail(new Error(e.message || 'worker error'));
    w.onmessage = ({ data: m }) => {
      if (m.type === 'hands') deliver(m.hands, m.t, m.gen, m.ms);
      else if (m.type === 'error') fail(new Error(m.message));
      else if (m.type === 'ready') {
        clearTimeout(timer); label = `worker ${m.delegate}`;
        // if it dies later, carry on without it
        const lost = () => { w.terminate(); busy = true; startInline(fileset, model).then(e => { engine = e; busy = false; }); };
        w.onerror = lost; const on = w.onmessage; w.onmessage = e => e.data.type === 'error' ? lost() : on(e);
        ok({ reset: () => w.postMessage({ type: 'reset' }), async send(t) {
          const k = Math.min(1, 960 / Math.max(video.videoWidth, video.videoHeight));
          const bmp = await createImageBitmap(video, { resizeWidth: Math.round(video.videoWidth * k), resizeHeight: Math.round(video.videoHeight * k) }).catch(() => createImageBitmap(video));
          w.postMessage({ type: 'frame', bmp, t, gen }, [bmp]);
        } });
      }
    };
    w.postMessage({ type: 'init', fileset, model, only });
  });
}
async function startInline(fileset, model) {
  const { HandLandmarker } = await import('../vendor/mediapipe/vision_bundle.mjs'), d = new Detector(HandLandmarker, fileset, model);
  await d.init(only || 'GPU').catch(() => d.init('CPU')); label = `inline ${d.delegate}`;
  const run = (t, g) => { let h = []; try { h = d.detect(video, video.videoWidth, video.videoHeight, t); } catch (e) { console.warn(e); } deliver(h, t, g, d.ms); };
  return { reset: () => d.reset(), async send(t) { const g = gen; if (window.__defer) window.__defer(() => run(t, g)); else run(t, g); } };
}
export function load(onProgress) {
  return loading ||= (async () => {
    const got = [0, 0], upd = i => n => { got[i] = n; onProgress((got[0] + got[1]) / (WASM_BYTES + MODEL_BYTES)); }, base = new URL('../', import.meta.url);
    const [wasm, model] = await Promise.all([pull(new URL('vendor/mediapipe/wasm/vision_wasm_internal.wasm', base), WASM_BYTES, upd(0)), pull(new URL('models/hand_landmarker.task', base), MODEL_BYTES, upd(1))]);
    const fileset = { wasmLoaderPath: new URL('vendor/mediapipe/wasm/vision_wasm_internal.js', base).href, wasmBinaryPath: URL.createObjectURL(new Blob([wasm], { type: 'application/wasm' })) };
    engine = await (Q.has('inline') || typeof Worker === 'undefined' || !self.createImageBitmap ? startInline(fileset, model) : startWorker(fileset, model).catch(e => { console.warn('worker tracking failed', e); return startInline(fileset, model); }));
  })().catch(e => { loading = null; throw e; });
}

export async function openCamera(facing) {
  closeCamera();
  if (!navigator.mediaDevices?.getUserMedia) throw Object.assign(new Error('no camera api'), { name: 'NoApi' });
  stream = await navigator.mediaDevices.getUserMedia({ audio: false, video: { facingMode: { ideal: facing }, width: { ideal: 1280 }, height: { ideal: 720 }, frameRate: { ideal: 60 } } });
  video.srcObject = stream; await video.play(); fresh();
}
export function fresh() { gen++; lastTime = -1; result = null; motion.reset(); engine?.reset(); }
export function closeCamera() { stream?.getTracks().forEach(t => t.stop()); stream = null; video.srcObject = null; }
export const live = () => !!stream && video.readyState >= 2 && video.videoWidth > 0;
/** iPadOS can suspend the camera in the background; wake it when we return. */
export function nudge() { if (stream && video.paused) video.play().catch(() => {}); return !stream || stream.getVideoTracks()[0]?.readyState === 'live'; }
export const info = () => `${label} ${ms.toFixed(0)}ms`;

/**
 * Call every display frame. zones: where the hands are, so they are not mistaken for background.
 * → { hands, t }: the model's answer for the picture taken at t; { frame }: time of a new camera picture.
 */
export function poll(now, zones) {
  const out = { hands: null, t: 0, frame: 0 };
  if (live() && video.currentTime !== lastTime) {
    lastTime = video.currentTime; out.frame = now; motion.grab(video, video.videoWidth, video.videoHeight, now, zones);
    if (engine && !busy) { busy = true; engine.send(now).catch(() => { busy = false; }); }
  }
  if (result) { out.hands = result.hands; out.t = result.t; result = null; }
  return out;
}
