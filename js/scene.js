// Edo woodblock scenery: Fuji, sun, kasumi clouds in asanoha, a seigaiha sea and a vermilion bridge.
import { INK } from './art.js';
const PAL = [
  { sky: ['#1f5a9c', '#9cc9d8', '#f3e6c4'], sun: '#e8452c', ray: 0, fuji: ['#2f5f97', '#86b3c9'], snow: '#fbf7ec', cloud: '#f7ecd2', clL: '#e2c78d', hill: '#6d9c86', hill2: '#4c7d6c', sea: ['#2d6ba6', '#f3efe0', '#7fb1d0'], deck: ['#ecd3a0', '#d9b678'], plank: '#a67c45', rail: '#d93d25', railD: '#97210f', wall: '#fbf7ec', roof: '#39435c', win: '#39435c', grade: null },
  { sky: ['#a92f28', '#f08a4b', '#fbdc9a'], sun: '#fff1cc', ray: .32, fuji: ['#a8392c', '#e58a5b'], snow: '#fdf0d8', cloud: '#fbe3b4', clL: '#e0a24f', hill: '#8d5560', hill2: '#5f3a52', sea: ['#6b4676', '#fbd9a6', '#b96f76'], deck: ['#f0c48b', '#d79a5f'], plank: '#96592f', rail: '#c9301c', railD: '#7f190d', wall: '#fbe7c6', roof: '#402b46', win: '#402b46' },
  { sky: ['#0f1a40', '#24407a', '#5c82a8'], sun: '#fdf3cf', ray: 0, fuji: ['#1e3565', '#46699a'], snow: '#d6e2ec', cloud: '#7f9dbd', clL: '#a9c1d6', hill: '#274a63', hill2: '#1a3350', sea: ['#1a3566', '#b9cfe0', '#35598f'], deck: ['#8f8fa3', '#6e6f8c'], plank: '#444866', rail: '#b5341f', railD: '#6e170d', wall: '#b9c6d4', roof: '#111a36', win: '#ffcf5c' },
];
export const SCENES = PAL.length;

function asanoha(c, x0, y0, x1, y1, a, col, lw) {
  const h = a * Math.sqrt(3) / 2; c.beginPath();
  for (let j = 0, y = y0; y < y1 + h; j++, y += h) for (let x = x0 - a + (j % 2 ? a / 2 : 0); x < x1 + a; x += a) {
    for (const [p, q, r] of [[[x, y], [x + a, y], [x + a / 2, y + h]], [[x + a, y], [x + a / 2, y + h], [x + a * 1.5, y + h]]]) {
      const gx = (p[0] + q[0] + r[0]) / 3, gy = (p[1] + q[1] + r[1]) / 3;
      for (const v of [p, q, r]) { c.moveTo(gx, gy); c.lineTo(v[0], v[1]); }
      c.moveTo(p[0], p[1]); c.lineTo(q[0], q[1]); c.lineTo(r[0], r[1]);
    }
  }
  c.strokeStyle = col; c.lineWidth = lw; c.stroke();
}
function seigaiha(c, W, y0, y1, M, [deep, foam, mid]) {
  c.fillStyle = deep; c.fillRect(0, y0, W, y1 - y0);
  for (let y = y0, j = 0; y < y1 + M * .1; j++) {
    const k = (y - y0) / (y1 - y0), r = M * (.02 + .062 * k);
    y += r * .5;
    for (let x = (j % 2 ? r : 0) - r; x < W + r * 2; x += r * 2) {
      for (const [f, col] of [[1, foam], [.88, deep], [.68, foam], [.58, mid], [.36, foam], [.26, deep]]) { c.beginPath(); c.arc(x, y + r * .5, r * f, Math.PI, 0); c.fillStyle = col; c.fill(); }
    }
  }
}
function cloud(c, x, y, w, h, p) { // Genji-gumo: stacked bars with round ends
  c.beginPath();
  for (const [dx, dy, k] of [[0, 0, 1], [-.16, .9, .8], [.22, 1.8, .74]]) c.roundRect(x + dx * w, y + dy * h, w * k, h * 1.04, h * .52);
  c.lineWidth = Math.max(3, h * .12); c.strokeStyle = INK; c.stroke(); c.fillStyle = p.cloud; c.fill();
  c.save(); c.clip(); asanoha(c, x - w * .2, y, x + w * 1.1, y + h * 3, h * 1.1, p.clL, Math.max(1, h * .045)); c.restore();
}
function roof(c, x, y, w, h, p) { // curved eaves
  c.beginPath(); c.moveTo(x - w * .6, y); c.quadraticCurveTo(x - w * .3, y - h * .25, x - w * .2, y - h); c.lineTo(x + w * .2, y - h); c.quadraticCurveTo(x + w * .3, y - h * .25, x + w * .6, y); c.closePath();
  c.fillStyle = p.roof; c.fill(); c.stroke();
}
function pagoda(c, x, y, s, p) {
  c.lineWidth = 2.5; c.strokeStyle = INK; let w = s * .34, yy = y;
  for (let i = 0; i < 5; i++) {
    const h = s * .1; c.fillStyle = i % 2 ? p.wall : p.rail; c.fillRect(x - w / 2, yy - h, w, h); c.strokeRect(x - w / 2, yy - h, w, h);
    c.fillStyle = p.win; c.fillRect(x - w * .1, yy - h * .8, w * .2, h * .6); yy -= h; roof(c, x, yy, w * 1.55, s * .075, p); yy -= s * .06; w *= .86;
  }
  c.beginPath(); c.moveTo(x, yy); c.lineTo(x, yy - s * .17); c.lineWidth = 5; c.stroke();
}
function house(c, x, y, w, p) {
  c.lineWidth = 2.5; c.strokeStyle = INK; const h = w * .42; c.fillStyle = p.wall; c.fillRect(x - w * .42, y - h, w * .84, h); c.strokeRect(x - w * .42, y - h, w * .84, h);
  c.fillStyle = p.win; for (const q of [-.28, -.05, .18]) c.fillRect(x + q * w, y - h * .72, w * .12, h * .42);
  roof(c, x, y - h, w, w * .3, p);
}
function railing(c, side, W, H, hz, M, p) {
  const at = k => { const e = k * k; return [W * .5 + side * W * (.44 + .2 * e), hz + (H * 1.05 - hz) * e, M * (.1 + .2 * e)]; };
  const beam = (f, t) => { c.beginPath(); for (let i = 0; i <= 12; i++) { const [x, y, h] = at(i / 12); c.lineTo(x, y - h * f); } for (let i = 12; i >= 0; i--) { const [x, y, h] = at(i / 12); c.lineTo(x, y - h * (f - t)); } c.closePath(); c.fillStyle = p.rail; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke(); };
  beam(.42, .1); beam(.84, .15);
  for (let i = 0; i <= 5; i++) {
    const [x, y, h] = at(i / 5), w = h * .15; c.lineWidth = 3; c.strokeStyle = INK;
    c.fillStyle = p.rail; c.fillRect(x - w / 2, y - h, w, h * 1.1); c.fillStyle = p.railD; c.fillRect(x + w * .12, y - h, w * .38, h * 1.1); c.strokeRect(x - w / 2, y - h, w, h * 1.1);
    c.beginPath(); c.moveTo(x - w * .6, y - h); c.lineTo(x + w * .6, y - h); c.quadraticCurveTo(x + w * .8, y - h - w * .9, x, y - h - w * 1.7); c.quadraticCurveTo(x - w * .8, y - h - w * .9, x - w * .6, y - h); c.fillStyle = '#f0b429'; c.fill(); c.stroke();
  }
}
function branch(c, W, H, M) {
  c.lineCap = 'round'; const seg = [[1.02, -.02, .9, .1, .74, .1, .05], [.9, .075, .84, .17, .8, .24, .03], [.97, .03, .96, .16, .93, .27, .03]];
  for (const lwk of [1, 0]) for (const [a, b, d, e, f, g, t] of seg) { c.beginPath(); c.moveTo(a * W, b * H); c.quadraticCurveTo(d * W, e * H, f * W, g * H); c.lineWidth = M * t * .6 + (lwk ? 7 : 0); c.strokeStyle = lwk ? INK : '#6b4632'; c.stroke(); }
  let n = 7; const rnd = () => (n = (n * 16807) % 2147483647) / 2147483647;
  for (const [a, b, d, e, f, g] of seg) for (let i = 0; i < 9; i++) {
    const t = .15 + .85 * i / 8, q = 1 - t, x = (q * q * a + 2 * q * t * d + t * t * f) * W + (rnd() - .5) * M * .06, y = (q * q * b + 2 * q * t * e + t * t * g) * H + (rnd() - .5) * M * .06, r = M * (.011 + rnd() * .008), o = rnd() * 6;
    c.lineWidth = 2; c.strokeStyle = INK; for (let k = 0; k < 5; k++) { const A = o + k * 1.2566; c.beginPath(); c.arc(x + Math.cos(A) * r, y + Math.sin(A) * r, r * .8, 0, 7); c.stroke(); }
    for (let k = 0; k < 5; k++) { const A = o + k * 1.2566; c.beginPath(); c.arc(x + Math.cos(A) * r, y + Math.sin(A) * r, r * .8, 0, 7); c.fillStyle = k % 2 ? '#ffd3dc' : '#ffc0cd'; c.fill(); }
    c.beginPath(); c.arc(x, y, r * .42, 0, 7); c.fillStyle = '#d9486a'; c.fill();
  }
}

function paint(c, W, H, i) {
  const p = PAL[i], M = Math.min(W, H), sea = H * .5, hz = H * .62; c.lineJoin = 'round';
  let g = c.createLinearGradient(0, 0, 0, sea); p.sky.forEach((s, k) => g.addColorStop([0, .45, 1][k], s)); c.fillStyle = g; c.fillRect(0, 0, W, H);
  const sx = W * .7, sy = H * .25, sr = M * .125;
  if (p.ray) { c.save(); c.globalAlpha = p.ray; c.fillStyle = '#fff1cc'; for (let k = 0; k < 16; k++) { const a = k * Math.PI / 8; c.beginPath(); c.moveTo(sx, sy); c.lineTo(sx + Math.cos(a - .09) * W * 2, sy + Math.sin(a - .09) * W * 2); c.lineTo(sx + Math.cos(a + .09) * W * 2, sy + Math.sin(a + .09) * W * 2); c.fill(); } c.restore(); }
  c.beginPath(); c.arc(sx, sy, sr, 0, 7); c.fillStyle = p.sun; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke();
  // Fuji
  const fx = W * .36, top = H * .15, fw = Math.max(M * .78, W * .42), cr = M * .055, base = sea + 4;
  const slope = () => { c.beginPath(); c.moveTo(fx - fw, base); c.quadraticCurveTo(fx - fw * .28, base - (base - top) * .2, fx - cr, top); c.lineTo(fx - cr * .4, top + M * .012); c.lineTo(fx + cr * .2, top - M * .004); c.lineTo(fx + cr, top + M * .006); c.quadraticCurveTo(fx + fw * .28, base - (base - top) * .2, fx + fw, base); c.closePath(); };
  g = c.createLinearGradient(0, top, 0, base); g.addColorStop(0, p.fuji[0]); g.addColorStop(1, p.fuji[1]); slope(); c.fillStyle = g; c.fill();
  c.save(); c.clip(); c.beginPath(); c.moveTo(fx - fw, 0); c.lineTo(fx + fw, 0); const sn = (base - top) * .3;
  for (let k = 0; k <= 14; k++) c.lineTo(fx + fw * .5 - k * fw / 14, top + sn * (k % 2 ? .62 : 1.15 + .35 * Math.sin(k * 2.3))); c.closePath(); c.fillStyle = p.snow; c.fill(); c.lineWidth = 2; c.strokeStyle = INK; c.stroke(); c.restore();
  slope(); c.lineWidth = 4; c.strokeStyle = INK; c.stroke();
  cloud(c, W * -.08, H * .3, W * .3, M * .034, p); cloud(c, W * .46, H * .37, W * .3, M * .028, p); cloud(c, W * .8, H * .29, W * .3, M * .034, p);
  // far shore: hills, town, pagoda
  for (const [col, a, f, ph, y] of [[p.hill, .07, 3.1, .5, sea], [p.hill2, .035, 5.3, 2, sea]]) { c.beginPath(); c.moveTo(-5, sea + 6); for (let x = -5; x <= W + 15; x += 10) c.lineTo(x, y - M * a * (.5 + .5 * Math.sin(x * f / M + ph))); c.lineTo(W + 15, sea + 6); c.closePath(); c.fillStyle = col; c.fill(); c.lineWidth = 3; c.strokeStyle = INK; c.stroke(); }
  pagoda(c, W * .87, sea, M * .3, p);
  for (const [x, w] of [[.03, .1], [.115, .08], [.185, .1], [.73, .08], [.79, .09], [.97, .1]]) house(c, W * x, sea + 3, M * w * 1.15, p);
  // sea shows to the bottom on both sides of the bridge
  seigaiha(c, W, sea, H, M, p.sea); c.lineWidth = 3; c.strokeStyle = INK; c.beginPath(); c.moveTo(0, sea); c.lineTo(W, sea); c.stroke();
  // bridge deck
  c.beginPath(); c.moveTo(W * .06, hz); for (let k = 0; k <= 12; k++) { const e = (k / 12) ** 2; c.lineTo(W * (.06 - .2 * e), hz + (H * 1.05 - hz) * e); } for (let k = 12; k >= 0; k--) { const e = (k / 12) ** 2; c.lineTo(W * (.94 + .2 * e), hz + (H * 1.05 - hz) * e); } c.closePath();
  g = c.createLinearGradient(0, hz, 0, H); g.addColorStop(0, p.deck[0]); g.addColorStop(1, p.deck[1]); c.fillStyle = g; c.fill(); c.lineWidth = 5; c.strokeStyle = INK; c.stroke();
  c.save(); c.clip(); c.strokeStyle = p.plank;
  for (let k = 1; k < 11; k++) {
    const y = hz + (H - hz) * (k / 10) ** 1.8, y0 = hz + (H - hz) * ((k - 1) / 10) ** 1.8; c.lineWidth = 1.5 + k * .25; c.beginPath(); c.moveTo(-9, y); c.lineTo(W + 9, y);
    for (let j = 0; j < 5; j++) { const u = ((j * .23 + k * .37) % 1) - .5, z = v => .5 + u * (.9 + .5 * (v - hz) / (H - hz)); c.moveTo(W * z(y0), y0); c.lineTo(W * z(y), y); } c.stroke();
    c.globalAlpha = .28; c.lineWidth = 1.2; c.beginPath(); for (let j = 0; j < 6; j++) { const x = ((j * .19 + k * .29) % 1) * W, l = W * .09, m = lerp(y0, y, .35 + (j % 3) * .18); c.moveTo(x, m); c.quadraticCurveTo(x + l / 2, m - (y - y0) * .14, x + l, m); } c.stroke(); c.globalAlpha = 1;
  }
  c.restore();
  railing(c, -1, W, H, hz, M, p); railing(c, 1, W, H, hz, M, p); branch(c, W, H, M);
}
const lerp = (a, b, t) => a + (b - a) * t;

let cur = null, old = null, fade = 0;
const bake = (W, H, d, i) => { const cv = document.createElement('canvas'); cv.width = Math.round(W * d); cv.height = Math.round(H * d); const c = cv.getContext('2d', { alpha: false }); c.scale(d, d); paint(c, W, H, i); return { cv, W, H, i }; };
const drop = s => { if (s) s.cv.width = s.cv.height = 1; };
/** Draws scenery i; painted once per size, cross-faded when the hour changes. */
export function drawScene(c, W, H, d, i, dt) {
  if (!cur || cur.W !== W || cur.H !== H) { drop(cur); drop(old); old = null; fade = 0; cur = bake(W, H, d, i); }
  else if (cur.i !== i) { drop(old); old = cur; cur = bake(W, H, d, i); fade = 1; }
  c.drawImage(cur.cv, 0, 0, W, H);
  if (old) { fade -= dt; if (fade <= 0) { drop(old); old = null; } else { c.globalAlpha = fade; c.drawImage(old.cv, 0, 0, W, H); c.globalAlpha = 1; } }
}

/** Ichimatsu (checker) mount around the camera picture. */
export function mount(c, x, y, w, h, b, seen) {
  c.fillStyle = INK; c.fillRect(x - b - 3, y - b - 3, w + 2 * b + 6, h + 2 * b + 6);
  c.fillStyle = seen ? '#f6f2e8' : '#f6c9b8'; c.fillRect(x - b, y - b, w + 2 * b, h + 2 * b);
  const nx = Math.round((w + 2 * b) / (b / 2)), ny = Math.round((h + 2 * b) / (b / 2)), sw = (w + 2 * b) / nx, sh = (h + 2 * b) / ny;
  c.fillStyle = seen ? '#2f5e9e' : '#e23b22';
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) if ((i + j) % 2 && (i < 2 || j < 2 || i >= nx - 2 || j >= ny - 2)) c.fillRect(x - b + i * sw, y - b + j * sh, sw + .5, sh + .5);
  c.fillStyle = INK; c.fillRect(x - 3, y - 3, w + 6, h + 6);
}
