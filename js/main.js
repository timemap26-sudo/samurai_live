// Puts it together: camera, fingers and keys in; cuts out; screens and the heads-up display.
import { WebGLRenderer, PerspectiveCamera, ColorManagement, LinearSRGBColorSpace, Vector3 } from '../vendor/three/three.min.js';
import { tiles } from './paint.js';
import { U } from './toon.js';
import { STAGES } from './stage.js';
import { Battle } from './battle.js';
import { Hand } from './swing.js';
import * as cam from './tracker.js';
import * as snd from './audio.js';

const $ = id => document.getElementById(id), cv = $('stage'), top2d = $('over2d'), c = top2d.getContext('2d');
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, INK = '#15121d';
const store = { get: (k, d) => { try { return localStorage.getItem('sl.' + k) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('sl.' + k, v); } catch {} } };
const DEBUG = new URLSearchParams(location.search).has('debug');
const STYLES = { ao: { name: '蒼月', glow: [120, 200, 255] }, guren: { name: '紅蓮', glow: [255, 96, 64] }, kin: { name: '金獅子', glow: [255, 205, 84] } };

let W = 0, H = 0, M = 0, D = 1, scene = 'menu', mode = 'touch', style = STYLES[store.get('blade', 'ao')] ? store.get('blade', 'ao') : 'ao', from = clamp(+store.get('stage', 0) || 0, 0, STAGES.length - 1), pipRight = store.get('pip') === 'r', wake = null;
let phase = '', since = 0, ready = 0, moving = false, seenHand = false, lost = 0, ouch = 0, words = [];

// ---------- picture
ColorManagement.enabled = false;
let gl; try { gl = new WebGLRenderer({ canvas: cv, antialias: true, stencil: true, powerPreference: 'high-performance' }); } catch (e) { console.error(e); }
const eye = new PerspectiveCamera(48, 1, .12, 420), V = new Vector3(); let B, scale = 1, slowFor = 0, fastFor = 0, fps = 60, before = 0, capped = false;
function resize() {
  W = innerWidth; H = innerHeight; M = Math.min(W, H); D = Math.min(devicePixelRatio || 1, 1.5); top2d.width = Math.round(W * D); top2d.height = Math.round(H * D); c.setTransform(D, 0, 0, D, 0, 0);
  if (!gl) return; gl.setPixelRatio(Math.min(devicePixelRatio || 1, 2) * scale); gl.setSize(W, H, false); eye.aspect = W / H; eye.updateProjectionMatrix(); if (B) B.aspect = W / H;
}
/** Keep it smooth: give up sharpness first, then some of the crowd. */
function adapt(ms, dt) {
  fps += (1000 / Math.max(1, ms) - fps) * .05; if (scene !== 'play' || document.hidden || capped) return; if (fps < 46) { slowFor += dt; fastFor = 0; } else { slowFor = 0; fastFor += dt; }
  if (slowFor > 1.6) { slowFor = 0; if (before && fps > 28 && fps < 31.5 && Math.abs(fps - before) < 1.5) { capped = true; scale = 1; B.cap = 34; resize(); return; } before = fps; // low power mode holds the screen at 30: nothing to gain by drawing less
    if (scale > .55) { scale = Math.max(.5, scale - .17); resize(); } else if (B.cap > 16) B.cap -= 5; }
  else if (fastFor > 25 && fps > 57 && scale < .95) { fastFor = 0; scale = Math.min(1, scale + .12); resize(); }
}

// ---------- heads-up display
const bar = (el, k) => { el.style.transform = `scaleX(${clamp(k, 0, 1)})`; };
let wasFull = false;
const ui = {
  word(text, on, o = {}) { if (o.at) words = words.filter(w => w.at !== o.at); words.push({ text, on: on ? [on.x, 2.5 * on.s, on.z] : null, at: o.at, size: o.size || .1, col: o.col || '#fff', t: 0, l: o.l || .8 }); if (words.length > 8) words.shift(); },
  title(big, place, n) { const [p, h] = $('card').children; p.textContent = `第${kanji(n)}幕・${place}`; h.textContent = big; $('card').classList.remove('on'); void $('card').offsetWidth; $('card').classList.add('on'); },
  hud() {
    const h = B.hero, k = h.hp / h.max, full = B.rage >= 1; bar($('hp').children[0], k); bar($('hp').children[1], k); $('hp').classList.toggle('low', k < .3); $('ko').firstChild.textContent = B.ko; if (h.musou <= 0) bar($('rage').firstChild, B.rage); $('rage').classList.toggle('full', full); $('musou').classList.toggle('full', full);
    if (full && !wasFull) snd.play('full'); wasFull = full; if (B.boss) bar($('boss').querySelector('i'), B.boss.hp / B.boss.max);
  },
  heal() { ui.hud(); }, ouch(d) { ouch = Math.min(1, .45 + d * .05); navigator.vibrate?.(60); }, vibrate() { navigator.vibrate?.(12); },
  boss(f) { $('boss').classList.toggle('on', !!f); if (f) { $('boss').firstChild.textContent = B.stage.info.bossName; bar($('boss').querySelector('i'), f.hp / f.max); } },
  next() { curtain(() => { const h = B.hero; h.hp = Math.min(h.max, h.hp + 40); let i = B.index + 1; if (i >= STAGES.length) { i = 0; B.round++; } B.load(i, 1); B.parade(); B.begin(); ui.hud(); }); },
  over: finish,
};
const NUM = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
const kanji = n => n <= 10 ? NUM[n] : n < 20 ? '十' + NUM[n - 10] : n < 100 ? NUM[n / 10 | 0] + '十' + NUM[n % 10] : String(n);
let hintNow = ''; const setHint = t => { if (t !== hintNow) { hintNow = t; $('hint').textContent = t; $('hint').classList.toggle('on', !!t); } };
let drop = 0; function curtain(fn) { const id = ++drop; $('veil').classList.add('on'); setTimeout(() => { if (id !== drop) return; fn(); last = performance.now(); setTimeout(() => $('veil').classList.remove('on'), 60); }, 370); }
const go = s => { scene = s; document.body.dataset.scene = s; };

/** Every cut, whatever it came from. src.u: [right, up], may still sharpen for a moment. */
function slash(src, hand) {
  lost = 0; if (scene === 'over') { if (since > 1.1) begin(); return; } if (scene !== 'play') return;
  if (B.stroke(src, hand) && B.phase === 'ready' && !ready) { ready = .55; setHint(''); }
}

// ---------- camera
const hands = [new Hand(0), new Hand(1)]; let main = 0, twoUntil = 0, shown = [], raised = 0, still = 0, live = {};
/** Both fists on one stick, one above the other: that is a single sword. */
function sharedStick(a, b) {
  const s = a.stick || b.stick; if (!s) return false; const dx = a.pos.x - b.pos.x, dy = a.pos.y - b.pos.y, off = (p, q) => Math.abs(Math.sin(p - q));
  return Math.hypot(dx, dy) < (a.palm + b.palm) * 1.8 && off(Math.atan2(dy, dx), s.ang) < .4 && (!a.stick || !b.stick || off(a.stick.ang, b.stick.ang) < .35);
}
/** Which hands carry a sword: two when both hold sticks (or in two-sword mode), otherwise one. */
function wield(seen, now) {
  if (seen.length < 2) { if (seen.length && now > twoUntil && now - hands[main].seen > 400) main = seen[0].id; return now < twoUntil ? seen : seen.filter(h => h.id === main); }
  const [a, b] = seen; if (sharedStick(a, b)) twoUntil = 0; else if ((a.stick && b.stick) || (mode === 'front' && $('dual').checked)) twoUntil = now + 1200;
  if (now < twoUntil) return seen; const cur = hands[main], alt = hands[1 - main]; if (alt.stick && !cur.stick) main = alt.id; return seen.filter(h => h.id === main);
}
const flip = () => mode === 'front' ? -1 : 1;
/** Turns a stroke seen by the camera into one seen by the player. */
const facing = s => { const m = flip(); return { get u() { return [s.u[0] * m, -s.u[1]]; } }; };
function readCamera(now, dt) {
  const two = now < twoUntil, r = cam.poll(now, hands.filter(h => h.known && now - h.seen < 1500).map(h => h.zone)), vw = cam.video.videoWidth || 1280, vh = cam.video.videoHeight || 720, asp = vw / vh;
  // on screen the two swords must be the ones on the player's left and right
  const right = h => { const o = hands[1 - h.id]; return !o.known || now - o.seen > 900 ? 1 : (h.pos.x - o.pos.x) * flip() >= 0 ? 1 : -1; }, cut = h => s => { if (s) slash(facing(s), now < twoUntil ? right(h) : 1); };
  if (r.hands) {
    const back = now - Math.max(hands[0].seen, hands[1].seen) > 1500, late = r.hands.map(h => [hands[h.id], hands[h.id].see(h, r.t, asp, cam.motion)]);
    shown = wield(r.hands.map(h => hands[h.id]), now); for (const [h, s] of late) if (s && shown.includes(h)) cut(h)(s);
    if (shown.length) { if (back || !seenHand) snd.play('draw'); seenHand = true; lost = 0; }
  }
  if (r.frame) { if (now < twoUntil) for (const h of hands) cut(h)(h.frame(r.frame, cam.motion, hands[1 - h.id].known ? hands[1 - h.id].pos : null)); else cut(hands[main])(hands[main].frame(r.frame, cam.motion, null)); }
  if (now - Math.max(hands[0].seen, hands[1].seen) > 600) shown = [];
  // the hero holds the sword the way the player does
  const mirror = (h, m) => { const on = h.known && now - h.seen < 450 && h.ang !== null ? 1 : 0, f = flip(); m.on = lerp(m.on || 0, on, 1 - Math.exp(-9 * dt)); if (on) { const k = 1 - Math.exp(-24 * dt), to = { x: clamp((h.pos.x / asp - .5) * f * 2.6, -1.2, 1.2), y: clamp((.56 - h.pos.y) * 2.6, -1.1, 1.3), dx: Math.cos(h.ang) * f, dy: -Math.sin(h.ang) }; for (const q in to) m[q] = lerp(m[q] ?? to[q], to[q], k); } return m; };
  B.twin = two; if (two) { const o = hands[0].known && hands[1].known && right(hands[0]) < 0 ? [1, 0] : [0, 1]; B.mirror = mirror(hands[o[0]], live[o[0]] ||= {}); B.mirror.left = mirror(hands[o[1]], live[o[1]] ||= {}); } else { B.mirror = mirror(hands[main], live[main] ||= {}); B.mirror.left = null; }
  // blade held level and still: guard. Sword held high with a full gauge: 無雙.
  const h = hands[main], fresh = h.known && now - h.seen < 400, v = fresh ? Math.hypot(...h.velocity(2)) : 99, calm = v < 7; const m = B.mirror;
  still = fresh && calm && Math.abs(m.dx) > .86 ? still + dt : 0; B.hero.block = still > .16 ? 1 : 0;
  raised = fresh && calm && m.dy > .55 && h.pos.y < .33 ? raised + dt : 0; if (raised > .38 && B.rage >= 1) { raised = 0; B.musou(); ui.hud(); }
}
const forgetHands = () => { hands.forEach(h => h.reset()); shown = []; twoUntil = 0; live = {}; still = raised = 0; cam.fresh(); };

// ---------- fingers: draw a line and the hero cuts along it
const fingers = new Map(); let stick = null;
const pipBox = () => { if (mode === 'touch' || !cam.live()) return null; const r = cam.video.videoWidth / cam.video.videoHeight, w = r > 1 ? M * (H > W ? .3 : .3) : M * .21, h = w / r, b = M * .016, m = M * .03 + b, over = scene === 'over'; return { x: (over ? W >= H : pipRight) ? W - w - m : m, y: H - h - m, w, h, b }; };
function side(r) { pipRight = r; store.set('pip', r ? 'r' : 'l'); document.body.dataset.pip = r ? 'r' : 'l'; }
cv.addEventListener('pointerdown', e => {
  snd.unlock(); if (scene !== 'play' && scene !== 'over') return; const b = pipBox(), x = e.clientX, y = e.clientY; if (b && x > b.x - b.b && x < b.x + b.w + b.b && y > b.y - b.b && y < b.y + b.h + b.b) { side(!pipRight); return; }
  try { cv.setPointerCapture(e.pointerId); } catch {}
  if (mode === 'touch' && !stick && scene === 'play' && x < W * .36 && y > H * .5) { stick = { id: e.pointerId, x0: x, y0: y, x, y }; return; }
  fingers.set(e.pointerId, { pts: [{ x, y, t: e.timeStamp }], from: { x, y }, down: performance.now(), src: null, cuts: 0 });
});
function drag(e) {
  if (stick?.id === e.pointerId) { stick.x = e.clientX; stick.y = e.clientY; return; }
  const f = fingers.get(e.pointerId); if (!f) return;
  for (const q of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) {
    const P = f.pts, a = { x: q.clientX, y: q.clientY, t: q.timeStamp }, z = P[P.length - 1]; if (a.t <= z.t) continue; P.push(a); while (P.length > 2 && a.t - P[0].t > 60) P.shift();
    const o = P[0], dt = Math.max(4, a.t - o.t) / 1000, vx = (a.x - o.x) / dt, vy = (a.y - o.y) / dt, v = Math.hypot(vx, vy), S = f.src;
    if (S) { const along = (vx * S.u[0] - vy * S.u[1]) / (v || 1); if (v < M * .5 || along < .25) { f.src = null; f.from = { x: a.x, y: a.y }; } else { if (a.t - S.t < 90) { const dx = a.x - f.from.x, dy = a.y - f.from.y, d = Math.hypot(dx, dy) || 1; S.u = [dx / d, -dy / d]; } continue; } }
    if (v < M * .9) { f.from = { x: a.x, y: a.y }; continue; } const dx = a.x - f.from.x, dy = a.y - f.from.y, d = Math.hypot(dx, dy); if (d < M * .055) continue;
    f.src = { u: [dx / d, -dy / d], t: a.t }; f.cuts++; slash(f.src, 1);
  }
}
const TAPS = [[-.92, -.39], [.95, .3], [-.5, .87], [0, -1]]; let taps = 0;
function lift(e) { if (stick?.id === e.pointerId) stick = null; const f = fingers.get(e.pointerId); if (!f) return; fingers.delete(e.pointerId); if (!f.cuts && performance.now() - f.down < 260 && e.type === 'pointerup') slash({ u: TAPS[taps++ % 4] }, 1); }
addEventListener('pointermove', drag); addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
for (const n of ['gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(n, e => e.preventDefault());
document.addEventListener('touchmove', e => { if (scene !== 'menu') e.preventDefault(); }, { passive: false });

// ---------- keys
const keys = new Set(), CUT = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
addEventListener('keydown', e => {
  if (e.code === 'Escape') { if (scene === 'play') pause(); else if (scene === 'paused') resume(); return; } if (e.target.matches?.('input,button') && scene !== 'play') return; if (scene !== 'play' && scene !== 'over') return; snd.unlock();
  if (CUT[e.code] || e.code === 'Space') e.preventDefault(); if (e.repeat) return; keys.add(e.code); if (e.code === 'Space') { B.musou(); ui.hud(); return; }
  if (CUT[e.code]) { const u = [0, 0]; for (const k in CUT) if (keys.has(k)) { u[0] += CUT[k][0]; u[1] += CUT[k][1]; } const d = Math.hypot(...u); if (d) slash({ u: [u[0] / d, u[1] / d] }, 1); }
});
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); fingers.clear(); stick = null; });
function readHands(now, dt) {
  const S = B.stick, k = q => keys.has(q) ? 1 : 0; S.x = k('KeyD') - k('KeyA'); S.z = k('KeyS') - k('KeyW'); if (stick) { const r = M * .1, dx = stick.x - stick.x0, dy = stick.y - stick.y0, d = Math.hypot(dx, dy), q = Math.min(1, d / r); if (d > r) { stick.x0 += dx * (1 - r / d); stick.y0 += dy * (1 - r / d); } if (d > 6) { S.x = dx / d * q; S.z = dy / d * q; } } else { const l = Math.hypot(S.x, S.z); if (l > 1) { S.x /= l; S.z /= l; } } if (S.x || S.z) moving = true;
  if (mode === 'touch') { let hold = keys.has('ShiftLeft') || keys.has('ShiftRight'); for (const f of fingers.values()) { const a = f.pts[f.pts.length - 1]; if (!f.src && now - f.down > 240 && now - a.t > 110) hold = true; } B.hero.block = hold ? 1 : 0; B.twin = false; B.mirror = hold ? { on: 1, x: -.1, y: .5, dx: -.98, dy: .1 } : null; }
  else readCamera(now, dt);
}

// ---------- drawing over the picture
function text(s, x, y, z, col, a = 1, sq = 1) { c.save(); c.globalAlpha = a; c.translate(x, y); c.scale(sq, sq); c.font = `${z}px Brush, serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = z * .17; c.strokeStyle = INK; c.strokeText(s, 0, 0); c.fillStyle = col; c.fillText(s, 0, 0); c.restore(); }
function drawPip() {
  const p = pipBox(); if (!p) return; const { x, y, w, h, b } = p, mir = mode === 'front', seen = shown.length > 0;
  c.fillStyle = INK; c.fillRect(x - b - 3, y - b - 3, w + 2 * b + 6, h + 2 * b + 6); c.fillStyle = seen ? '#f6f2e8' : '#f6c9b8'; c.fillRect(x - b, y - b, w + 2 * b, h + 2 * b); const nx = Math.round((w + 2 * b) / (b / 2)), ny = Math.round((h + 2 * b) / (b / 2)), sw = (w + 2 * b) / nx, sh = (h + 2 * b) / ny; c.fillStyle = seen ? '#2f5e9e' : '#e23b22';
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if ((i + j) % 2 && (i < 2 || j < 2 || i >= nx - 2 || j >= ny - 2)) c.fillRect(x - b + i * sw, y - b + j * sh, sw + .5, sh + .5); c.fillStyle = INK; c.fillRect(x - 3, y - 3, w + 6, h + 6);
  c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip(); c.save(); if (mir) { c.translate(x * 2 + w, 0); c.scale(-1, 1); } c.drawImage(cam.video, x, y, w, h);
  c.lineCap = 'round'; const now = performance.now(), line = (a, z, wd, col) => { c.beginPath(); c.moveTo(...a); c.lineTo(...z); c.lineWidth = wd; c.strokeStyle = col; c.stroke(); };
  for (const q of shown) { // small drawn blade, so it is clear what the camera sees; and the last cut, as it was read
    const X = x + q.pos.x * h, Y = y + q.pos.y * h, l = q.stick ? q.stick.len * h : h * .42, k = [X + Math.cos(q.ang) * l, Y + Math.sin(q.ang) * l], a = [X - Math.cos(q.ang) * l * .25, Y - Math.sin(q.ang) * l * .25]; line(a, k, 7, INK); line(a, k, 3.5, q.stick ? '#ffcf5c' : '#fff');
    const s = q.stroke; if (s && now - s.t < 450) { const f = [x + s.from.x * h, y + s.from.y * h], L = h * .55, t = [f[0] + s.u[0] * L, f[1] + s.u[1] * L]; c.globalAlpha = 1 - (now - s.t) / 450; line(f, t, 11, INK); line(f, t, 6, '#ff6a4d'); c.globalAlpha = 1; } }
  c.restore(); c.restore();
}
/** Where everybody is, seen from above. */
function drawMap() {
  const r = M * .078, x = W - r - 22, y = (H > W ? 104 : 96) + r, k = r / 17, h = B.hero; c.save(); c.globalAlpha = .82; c.fillStyle = 'rgba(21,18,29,.62)'; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke(); c.clip(); c.globalAlpha = 1; c.translate(x, y); c.rotate(B.cam.yaw);
  for (const f of B.foes) { if (f.hp <= 0) continue; const big = f.boss || f.off; c.fillStyle = big ? '#ffcf5c' : '#ff5a3c'; c.beginPath(); c.arc((f.x - h.x) * k, (f.z - h.z) * k, big ? 5 : 2.4, 0, 7); c.fill(); } c.rotate(-h.yaw); c.fillStyle = '#9fdcff'; c.beginPath(); c.moveTo(0, -6); c.lineTo(4.5, 5); c.lineTo(-4.5, 5); c.fill(); c.restore();
}
function overlay() {
  c.clearRect(0, 0, W, H); if (scene === 'menu' || scene === 'loading' || scene === 'error') return;
  const h = B.hero, low = h.hp > 0 && h.hp < 30 ? .3 + .15 * Math.sin(performance.now() / 180) : 0, red = Math.max(ouch, low);
  if (red > .02) { const g = c.createRadialGradient(W / 2, H / 2, M * .34, W / 2, H / 2, Math.hypot(W, H) * .55); g.addColorStop(0, 'rgba(226,59,34,0)'); g.addColorStop(1, `rgba(226,59,34,${red * .75})`); c.fillStyle = g; c.fillRect(0, 0, W, H); }
  if (h.musou > 0) { c.save(); c.translate(W / 2, H / 2); c.fillStyle = 'rgba(255,255,255,.34)'; const R = Math.hypot(W, H) / 2, n = 22, s = performance.now() / 70 | 0; for (let i = 0; i < n; i++) { const a = (i + (s * 7 + i * 13) % 10 / 10) / n * 6.283, r0 = R * (.68 + ((s * 3 + i * 29) % 17) / 70), w = .012; c.beginPath(); c.moveTo(Math.cos(a) * r0, Math.sin(a) * r0); c.lineTo(Math.cos(a - w) * R * 1.1, Math.sin(a - w) * R * 1.1); c.lineTo(Math.cos(a + w) * R * 1.1, Math.sin(a + w) * R * 1.1); c.fill(); } c.restore(); bar($('rage').firstChild, h.musou / 4.6); }
  if (B.cam.shot) { const k = clamp(Math.min(B.cam.shot.t * 7, (B.cam.shot.l - B.cam.shot.t) * 7), 0, 1) * H * .085; c.fillStyle = INK; c.fillRect(0, 0, W, k); c.fillRect(0, H - k, W, k); }
  drawPip(); if (scene === 'play') { if (!B.cam.shot && B.phase !== 'intro') drawMap();
    if (B.combo >= 5) { const z = M * (H > W ? .085 : .1), k = 1 + .25 * Math.max(0, 1 - (2.6 - B.comboT) * 7); c.globalAlpha = clamp(B.comboT * 2, 0, 1); text(`${B.combo}`, W - M * .16, H * .43, z * 1.5, B.combo >= 100 ? '#ff6a4d' : B.combo >= 30 ? '#ffdf6b' : '#fff', clamp(B.comboT * 2, 0, 1), k); text('連擊', W - M * .16, H * .43 + z * 1.12, z * .62, '#fff', clamp(B.comboT * 2, 0, 1)); c.globalAlpha = 1; }
    if (stick) { const r = M * .1; c.lineWidth = 4; c.strokeStyle = 'rgba(246,242,232,.55)'; c.beginPath(); c.arc(stick.x0, stick.y0, r, 0, 7); c.stroke(); c.fillStyle = 'rgba(246,242,232,.75)'; c.beginPath(); c.arc(stick.x, stick.y, r * .42, 0, 7); c.fill(); } }
  for (const w of words) { const k = w.t / w.l, pop = 1 + .7 * Math.max(0, 1 - w.t * 9), a = clamp((1 - k) * 4, 0, 1), z = w.size * Math.min(M, W * .8); let x = W / 2, y = H * (w.at === 'top' ? .25 : w.at === 'low' ? .74 : .42); if (w.on) { V.set(...w.on).project(eye); if (V.z > 1) continue; x = (V.x * .5 + .5) * W; y = (.5 - V.y * .5) * H - k * z * .6; } text(w.text, x, y, z, w.col, a, pop); }
  if (DEBUG) { c.fillStyle = '#0f0'; c.font = '14px monospace'; c.textAlign = 'left'; c.textBaseline = 'top'; const i = gl.info.render; c.fillText(`${fps.toFixed(0)} fps x${scale.toFixed(2)} ${i.triangles / 1000 | 0}k tris ${i.calls} calls ${cam.info()} hands ${shown.length} v ${shown[0] ? Math.hypot(...shown[0].velocity()).toFixed(0) : '-'} foes ${B.foes.length} ${B.phase}`, 20, 90); }
}

// ---------- loop
function hints() {
  if (B.cam.shot) return setHint('');
  if (B.phase === 'ready') { if (ready) return; return setHint(seenHand ? shown.length > 1 ? '兩支棍子，雙刀！揮下去就開戰' : shown[0]?.stick ? '認出棍子了，揮下去就開戰' : '揮刀，開戰' : since < 9 ? (mode === 'rear' ? '把另一隻手伸到鏡頭前，握拳像拿著刀' : '面對鏡頭，舉起拳頭，或握一支棍子') : '還看不到手。離鏡頭約一公尺、開亮一點，或直接用手指劃'); }
  if (!['fight', 'boss'].includes(B.phase)) return setHint(''); if (mode !== 'touch' && lost > 2.5 && since > 4) return setHint('看不到你的手，把拳頭舉到鏡頭前');
  if (B.rage >= 1) return setHint(mode === 'touch' ? '無雙滿了，按「無雙」' : '無雙滿了，把刀高舉過頭'); if (mode === 'touch' && B.ko < 6) return setHint(moving ? '在畫面上劃，往哪邊劃就往哪邊斬' : '劃過畫面就斬。左下角拖曳可以走動'); if (B.phase === 'fight' && B.ko >= 6 && B.ko < 14 && B.round === 0) return setHint(mode === 'touch' ? '按住不動是防禦' : '把刀橫著舉好不動，就是防禦'); setHint('');
}
let last = performance.now();
function tick(dt, now, blind) {
  since += dt; if (scene === 'play' || scene === 'over') { lost += dt; readHands(now, dt); if (ready > 0 && (ready -= dt) <= 0) { ready = 0; B.begin(); } }
  if (scene !== 'paused') { B.step(dt, now); if (scene === 'play') hints(); ouch = Math.max(0, ouch - dt * 1.7); for (const w of words) w.t += dt; words = words.filter(w => w.t < w.l); } B.aimCamera(eye); if (blind) return; gl.render(B.scene, eye); overlay(); if (B.phase !== phase) { phase = B.phase; ui.hud(); }
}
function frame(now) {
  requestAnimationFrame(frame); const ms = now - last; if (scene !== 'play' && scene !== 'over' && ms < 30) return; last = now; if (!B || document.hidden) return; adapt(ms, Math.min(.1, ms / 1000)); tick(clamp(ms / 1000, .001, .05), performance.now());
}

// ---------- flow
function reset(i) { B.reset(); B.load(i, 1); words = []; ouch = 0; wasFull = false; drop++; $('veil').classList.remove('on'); ui.boss(null); ui.hud(); setHint(''); fingers.clear(); stick = null; ready = 0; }
function begin() {
  const i = scene === 'over' ? B.index : from, cam1 = mode !== 'touch'; document.body.dataset.cam = cam1 ? '1' : ''; forgetHands(); main = 0; reset(i); B.parade(); since = 0; lost = 0; snd.music(false); go('play'); keepAwake(); last = performance.now();
  if (cam1 && !seenHand) B.phase = 'ready'; else B.begin();
}
async function keepAwake() { try { wake = await navigator.wakeLock?.request('screen'); } catch {} }
function finish() {
  const best = +store.get('best3', 0), rec = B.score > best; if (rec) store.set('best3', B.score); const n = B.round * STAGES.length + B.index;
  $('rank').textContent = n >= 8 || B.ko >= 700 ? '無雙' : B.ko >= 400 ? '劍聖' : B.ko >= 220 ? '劍豪' : B.ko >= 90 ? '武士' : B.ko >= 30 ? '浪人' : '足輕'; $('best').textContent = rec ? '新紀錄！' : `最高紀錄 ${best}`;
  $('oScore').textContent = B.score; $('oKills').textContent = B.ko; $('oCombo').textContent = B.best; setHint(''); since = 0; ui.boss(null); go('over');
}
let run = 0;
async function start(m) {
  snd.unlock(); mode = m; seenHand = false; const id = ++run; if (m === 'touch') { cam.closeCamera(); return begin(); }
  go('loading'); $('fill').style.transform = 'scaleX(0)'; $('loadtext').textContent = '準備鏡頭…'; const show = k => { $('fill').style.transform = `scaleX(${k})`; $('loadtext').textContent = k < 1 ? `下載手部追蹤 ${Math.round(k * 100)}%（約 19 MB，只有第一次）` : '快好了…'; };
  let step = 'camera'; try { await cam.openCamera(m === 'front' ? 'user' : 'environment'); if (id !== run) return; step = 'model'; await cam.load(show); if (id !== run) return; begin(); }
  catch (e) { if (id !== run) return; console.error(e); cam.closeCamera(); fail(step, e); }
}
function fail(step, e) {
  const deny = e.name === 'NotAllowedError' || e.name === 'SecurityError';
  const [a, b] = step === 'gl' ? ['這台裝置畫不出 3D', '請更新系統，或換一個瀏覽器再開一次。'] : step === 'model' ? ['手部追蹤沒有載入', '檢查一下網路，再試一次。'] :
    deny ? ['沒有鏡頭權限', '在 Safari 網址列旁的選單打開「網站設定」，把「相機」改成「允許」，再試一次。'] :
    e.name === 'NoApi' ? ['這個瀏覽器不能用鏡頭', '如果是從 LINE、Facebook 之類的 App 點進來，請改用 Safari 開啟這個網址。'] :
    ['打不開鏡頭', '可能有其他 App 正在使用鏡頭。關掉它們，再試一次。'];
  $('errTitle').textContent = a; $('errText').textContent = b; go('error');
}
function menu() { run++; snd.music(false); cam.closeCamera(); wake?.release?.().catch(() => {}); wake = null; document.body.dataset.cam = ''; mode = 'touch'; reset(from); go('menu'); }
const soundLabel = () => { $('mute').textContent = `聲音：${snd.muted ? '關' : '開'}`; };
function pause() { if (scene !== 'play') return; fingers.clear(); stick = null; keys.clear(); snd.music(false); soundLabel(); go('paused'); }
async function resume() { snd.unlock(); if (mode !== 'touch' && !cam.nudge()) { try { await cam.openCamera(mode === 'front' ? 'user' : 'environment'); } catch (e) { cam.closeCamera(); return fail('camera', e); } } forgetHands(); lost = 0; last = performance.now(); go('play'); if (['fight', 'boss', 'intro', 'clear'].includes(B.phase)) snd.music(true); keepAwake(); }

$('front').onclick = () => start('front'); $('rear').onclick = () => start('rear'); $('touch').onclick = $('errTouch').onclick = () => start('touch');
$('retry').onclick = () => start(mode); $('pause').onclick = pause; $('resume').onclick = resume; $('again').onclick = () => { snd.unlock(); begin(); }; $('musou').onclick = () => { B.musou(); ui.hud(); };
$('quit').onclick = $('home').onclick = $('errHome').onclick = menu; $('mute').onclick = () => { snd.setMuted(!snd.muted); soundLabel(); };
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); else cam.nudge(); }); addEventListener('resize', resize);

const pick = (box, name, value, on, inner) => { const l = document.createElement('label'); l.innerHTML = `<input type="radio" name="${name}" value="${value}" ${on ? 'checked' : ''}>${inner}`; $(box).append(l); return l; };
for (const [k, s] of Object.entries(STYLES)) pick('blades', 'blade', k, k === style, `<i></i>${s.name}`).style.setProperty('--g', s.glow); STAGES.forEach((s, i) => pick('stages', 'place', i, i === from, s.name));
const paintBlade = () => B?.fx.glow.set(...STYLES[style].glow.map(v => v / 255)); $('blades').onchange = e => { style = e.target.value; store.set('blade', style); paintBlade(); }; $('stages').onchange = e => { from = +e.target.value; store.set('stage', from); curtain(() => reset(from)); };
$('dual').checked = store.get('dual') === '1'; $('dual').onchange = e => store.set('dual', e.target.checked ? '1' : '0'); side(pipRight);

if (gl) { gl.outputColorSpace = LinearSRGBColorSpace; U.tiles.value = tiles(); B = new Battle(ui); resize(); paintBlade(); reset(from); cv.addEventListener('webglcontextlost', e => { e.preventDefault(); pause(); }); requestAnimationFrame(frame); } else { resize(); fail('gl', {}); }
if (DEBUG) window.__sl = { get B() { return B; }, hands, slash, tick, start, get scene() { return scene; }, get shown() { return shown; }, ui, begin };
document.fonts?.load('40px Brush', '斬').catch(() => {});
