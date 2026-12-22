// Ink, sparks, sliced halves, petals, floating words.
import { INK } from './art.js';
const R = Math.random, pool = [];
export const fx = { ink: [], halves: [], flashes: [], words: [], petals: [], smoke: [], rings: [] };
export function clearFx() { fx.halves.forEach(free); for (const k in fx) if (k !== 'petals') fx[k].length = 0; }
const free = h => { h.cv.width = h.cv.height = 1; pool.push(h.cv); };

export function ink(x, y, dx, dy, n, size, cols = [INK, INK, '#e23b22', '#a92316']) {
  if (fx.ink.length > 260) return;
  for (let i = 0; i < n; i++) { const a = (R() - .5) * 1.5, v = (300 + R() * 1100) * (R() < .5 ? 1 : .6), c = Math.cos(a), s = Math.sin(a), q = R() < .25 ? -1 : 1;
    fx.ink.push({ x, y, vx: (dx * c - dy * s) * v * q, vy: (dx * s + dy * c) * v * q - 160, r: size * (.2 + R() * R()), t: 0, l: .45 + R() * .5, col: cols[R() * cols.length | 0] }); }
}
export const sparks = (x, y, n = 22) => { ink(x, y, 0, -1, n, 7, ['#fff', '#ffdf6b', '#ff9a3c']); ink(x, y, 0, 1, n / 2 | 0, 6, ['#fff', '#ffdf6b']); fx.rings.push({ x, y, t: 0 }); };
export const flash = (x, y, a, len, col = '#fff') => fx.flashes.push({ x, y, a, len, t: 0, col });
export const word = (txt, x, y, size, col = '#fff', l = .9) => fx.words.push({ txt, x, y, size, col, t: 0, l });
export function smoke(x, y, r) { for (let i = 0; i < 9; i++) fx.smoke.push({ x: x + (R() - .5) * r, y: y - R() * r * 2.4, r: r * (.35 + R() * .5), t: 0, l: .5 + R() * .4 }); }

/** Slice what `paint` draws (feet at x,y; scale s) along the line through (px,py) with direction (ux,uy). */
export function slice(paint, x, y, s, px, py, ux, uy, force, face = ['#a92316', '#e23b22', '#ffe3c2']) {
  const q = Math.min(1, 520 / (800 * s)) , w = 620 * s, h = 830 * s, left = x - w / 2, top = y - 800 * s;
  for (const side of [-1, 1]) {
    const cv = pool.pop() || document.createElement('canvas'); cv.width = Math.ceil(w * q); cv.height = Math.ceil(h * q);
    const c = cv.getContext('2d'); c.scale(q, q); c.translate(-left, -top);
    c.save(); c.translate(x, y); c.scale(s, s); paint(c); c.restore();
    const nx = -uy * side, ny = ux * side, D = 4000;
    c.globalCompositeOperation = 'source-atop'; c.lineCap = 'butt';
    for (const [lw, col] of [[34 * s, face[0]], [22 * s, face[1]], [8 * s, face[2]]]) { c.beginPath(); c.moveTo(px - ux * D, py - uy * D); c.lineTo(px + ux * D, py + uy * D); c.lineWidth = lw; c.strokeStyle = col; c.stroke(); }
    c.globalCompositeOperation = 'destination-in';
    c.beginPath(); c.moveTo(px - ux * D, py - uy * D); c.lineTo(px + ux * D, py + uy * D); c.lineTo(px + ux * D + nx * D, py + uy * D + ny * D); c.lineTo(px - ux * D + nx * D, py - uy * D + ny * D); c.closePath(); c.fill();
    const up = ny < 0 || (ny === 0 && side > 0), cx = px + nx * 90 * s, cy = py + ny * 110 * s;
    fx.halves.push({ cv, w, h, ox: left - cx, oy: top - cy, x: cx, y: cy, vx: nx * 120 + ux * force * (up ? 260 : 70), vy: up ? -230 + uy * force * 90 : 30, r: 0, vr: (up ? 1.5 : .35) * (ux >= 0 ? 1 : -1) * (.7 + R() * .6), t: 0 });
  }
}

export function tick(dt, W, H) {
  const live = (k, f) => { fx[k] = fx[k].filter(f); };
  live('ink', p => { p.t += dt; p.vy += 1500 * dt; p.vx *= 1 - 2 * dt; p.x += p.vx * dt; p.y += p.vy * dt; return p.t < p.l; });
  live('halves', p => { p.t += dt; if (p.t > .09) { p.vy += 1150 * dt; p.x += p.vx * dt; p.y += p.vy * dt; p.r += p.vr * dt; } if (p.t > 1.3) { free(p); return false; } return true; });
  live('flashes', p => (p.t += dt) < .3); live('words', p => (p.t += dt) < p.l); live('rings', p => (p.t += dt) < .35);
  live('smoke', p => { p.t += dt; p.y -= 40 * dt; return p.t < p.l; });
  while (fx.petals.length < 16) fx.petals.push({ x: R() * W, y: R() * H, s: 5 + R() * 8, a: R() * 7, v: 24 + R() * 50, w: R() * 7 });
  for (const p of fx.petals) { p.a += dt * 1.5; p.y += p.v * dt; p.x += (Math.sin(p.a + p.w) * 40 - 26) * dt; if (p.y > H + 20) { p.y = -20; p.x = R() * W * 1.2; } if (p.x < -20) p.x = W + 20; }
}
export function drawSmoke(c) { for (const p of fx.smoke) { const k = p.t / p.l; c.globalAlpha = (1 - k) * .8; c.fillStyle = INK; c.beginPath(); c.arc(p.x, p.y, p.r * (.5 + k), 0, 7); c.fill(); } c.globalAlpha = 1; }
export function drawPetals(c) { c.fillStyle = '#ffc2cf'; for (const p of fx.petals) { c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.beginPath(); c.ellipse(0, 0, p.s, p.s * .5 * (.4 + .6 * Math.abs(Math.sin(p.a * 1.3))), 0, 0, 7); c.fill(); c.restore(); } }
export function drawHalves(c) { for (const p of fx.halves) { c.save(); c.globalAlpha = p.t > .85 ? Math.max(0, 1 - (p.t - .85) / .45) : 1; c.translate(p.x, p.y); c.rotate(p.r); c.drawImage(p.cv, p.ox, p.oy, p.w, p.h); c.restore(); } }
export function drawTop(c) {
  for (const p of fx.ink) { const k = 1 - p.t / p.l; c.fillStyle = p.col; c.beginPath(); c.ellipse(p.x, p.y, p.r * k * 1.5 + .5, p.r * k + .5, Math.atan2(p.vy, p.vx), 0, 7); c.fill(); }
  for (const p of fx.rings) { const k = p.t / .35; c.globalAlpha = 1 - k; c.lineWidth = 10 * (1 - k) + 1; c.strokeStyle = '#ffe9a8'; c.beginPath(); c.arc(p.x, p.y, 20 + k * 130, 0, 7); c.stroke(); c.globalAlpha = 1; }
  for (const p of fx.flashes) { const k = p.t / .3, g = Math.min(1, k * 5), w = p.len * .02 * (1 - k); c.save(); c.translate(p.x, p.y); c.rotate(p.a); c.beginPath(); c.moveTo(-p.len * g, 0); c.quadraticCurveTo(0, -w * 2, p.len * g, 0); c.quadraticCurveTo(0, w * 2, -p.len * g, 0); c.fillStyle = p.col; c.fill(); c.restore(); }
  c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  for (const p of fx.words) { const k = p.t / p.l, z = 1 + .8 * Math.max(0, 1 - k * 8); c.save(); c.globalAlpha = k > .65 ? (1 - k) / .35 : 1; c.translate(p.x, p.y - k * 30); c.scale(z, z); c.font = /^\d+$/.test(p.txt) ? `800 ${p.size}px system-ui, sans-serif` : `${p.size}px Brush, "Hiragino Mincho ProN", serif`; c.lineWidth = p.size * .16; c.strokeStyle = INK; c.strokeText(p.txt, 0, 0); c.fillStyle = p.col; c.fillText(p.txt, 0, 0); c.restore(); }
}
