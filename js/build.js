// Small modelling kit: every character and building is made of these pieces, in code.
import { BufferGeometry, InstancedBufferGeometry, BufferAttribute } from '../vendor/three/three.min.js';
export const hex = s => { if (s.length === 4) s = '#' + [...s.slice(1)].map(c => c + c).join(''); const n = parseInt(s.slice(1), 16); return [(n >> 16) / 255, (n >> 8 & 255) / 255, (n & 255) / 255]; };
const lerp = (a, b, t) => a + (b - a) * t, TAU = Math.PI * 2;
export const T = { plain: 0, lace: 1, asanoha: 2, pleat: 3, face: 4, blink: 5, shout: 6, mask: 7, straw: 8, wrap: 9, wood: 10, plate: 11, brocade: 12, hair: 13, kumadori: 14, foe: 15, cape: 16, roof: 17, stone: 18, shoji: 19, gold: 20, stripes: 21, leaf: 22, lantern: 23, banner: 24, tatami: 25, bark: 26, plaster: 27 };
export const MAT = { cloth: 0, lacquer: 1, metal: 2, skin: 3, glow: 4, sway: 5, flag: 6 };

export class Build {
  /** Roundness: 1 for people seen up close, less for the crowd. */
  static lod = 1;
  constructor() { this.pos = []; this.nor = []; this.out = []; this.uv = []; this.col = []; this.bone = []; this.info = []; this.idx = []; this.m = null; this.def = {}; }
  get count() { return this.pos.length / 3; }
  /** Run fn with every point moved, turned (about Y) and scaled. */
  at(x, y, z, turn, scale, fn) {
    const old = this.m, c = Math.cos(turn || 0), s = Math.sin(turn || 0), S = Array.isArray(scale) ? scale : [scale || 1, scale || 1, scale || 1], f = p => { const a = p[0] * S[0], b = p[1] * S[1], d = p[2] * S[2]; return [x + a * c + d * s, y + b, z - a * s + d * c]; };
    this.m = old ? p => old(f(p)) : f; fn(this); this.m = old; return this;
  }
  /**
   * Parametric sheet: f(u, v) → [x, y, z], u and v in 0…1. o: c colour or (u,v)→colour, tile, mat, bone (index or p→[a,b,w]),
   * rep [ru, rv], flat, from (point the outside faces away from), uvf (u,v,p)→uv.
   */
  surf(nu, nv, f, o = {}) {
    o = { ...this.def, ...o };
    const base = this.count, raw = [], n = (nu + 1) * (nv + 1), P = [], N = Array.from({ length: n }, () => [0, 0, 0]), rep = o.rep || [1, 1], key = new Map(), who = [];
    for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) { const q = f(i / nu, j / nv); raw.push(q); P.push(this.m ? this.m(q) : q); }
    P.forEach((p, i) => { const k = p.map(v => Math.round(v * 2e4)).join(); if (!key.has(k)) key.set(k, i); who.push(key.get(k)); });
    const tri = [], cen = [0, 0, 0]; for (const p of P) for (let k = 0; k < 3; k++) cen[k] += p[k] / n;
    for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, c = a + nu + 1, d = c + 1; for (const t of [[a, b, d], [a, d, c]]) if (who[t[0]] !== who[t[1]] && who[t[1]] !== who[t[2]] && who[t[0]] !== who[t[2]]) tri.push(t); }
    const face = t => { const [a, b, c] = t.map(i => P[i]), u = b.map((v, i) => v - a[i]), w = c.map((v, i) => v - a[i]); return [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]]; };
    const from = o.from ? (this.m ? this.m(o.from) : o.from) : cen; let vol = 0; const F = tri.map(face);
    tri.forEach((t, i) => { const p = P[t[0]]; vol += F[i][0] * (p[0] - from[0]) + F[i][1] * (p[1] - from[1]) + F[i][2] * (p[2] - from[2]); });
    const flip = (vol < 0) !== !!o.flip; if (flip) { tri.forEach(t => t.reverse()); F.forEach(f => { f[0] *= -1; f[1] *= -1; f[2] *= -1; }); }
    tri.forEach((t, i) => t.forEach(v => { const w = N[who[v]]; w[0] += F[i][0]; w[1] += F[i][1]; w[2] += F[i][2]; }));
    const put = (i, nn, on, u, v) => {
      const p = P[i]; this.pos.push(...p); this.nor.push(...nn); this.out.push(...on);
      const q = o.uvf ? o.uvf(u, v, raw[i]) : [u * rep[0], v * rep[1]]; this.uv.push(q[0], q[1]);
      const c = typeof o.c === 'function' ? o.c(u, v, raw[i]) : o.c || '#ffffff'; this.col.push(...(typeof c === 'string' ? hex(c) : c));
      const b = typeof o.bone === 'function' ? o.bone(raw[i]) : [o.bone || 0, 0, 0]; this.bone.push(...b); this.info.push(o.tile || 0, o.mat || 0);
    };
    const unit = v => { const d = Math.hypot(...v) || 1; return [v[0] / d, v[1] / d, v[2] / d]; }, uvOf = i => [(i % (nu + 1)) / nu, Math.floor(i / (nu + 1)) / nv];
    if (o.flat) tri.forEach((t, k) => { const b = this.count; t.forEach(i => put(i, unit(F[k]), unit(N[who[i]]), ...uvOf(i))); this.idx.push(b, b + 1, b + 2); });
    else { for (let i = 0; i < n; i++) { const v = unit(N[who[i]]); put(i, v, v, ...uvOf(i)); } tri.forEach(t => this.idx.push(base + t[0], base + t[1], base + t[2])); }
    return this;
  }
  /** Stack of ellipses: [y, rx, rz, cx = 0, cz = 0]. */
  tube(R, o = {}) {
    const seg = Math.max(5, Math.round((o.seg || 12) * Build.lod)), r = o.cap === false ? R : [[R[0][0], 0, 0, R[0][3], R[0][4]], ...R, [R[R.length - 1][0], 0, 0, R[R.length - 1][3], R[R.length - 1][4]]], n = r.length - 1;
    return this.surf(seg, n, (u, v) => { const q = r[Math.round(v * n)], a = (u + .25) * TAU, k = o.pow ? 1 / Math.pow(Math.pow(Math.abs(Math.cos(a)), o.pow) + Math.pow(Math.abs(Math.sin(a)), o.pow), 1 / o.pow) : 1; return [(q[3] || 0) + Math.cos(a) * q[1] * k, q[0], (q[4] || 0) + Math.sin(a) * q[2] * k]; }, o);
  }
  ball(x, y, z, rx, ry, rz, o = {}) { return this.surf(Math.max(5, Math.round((o.seg || 10) * Build.lod)), Math.max(4, Math.round((o.rows || 7) * Build.lod)), (u, v) => { const a = (u + .25) * TAU, b = (v - .5) * Math.PI; return [x + Math.cos(a) * Math.cos(b) * rx, y + Math.sin(b) * ry, z + Math.sin(a) * Math.cos(b) * rz]; }, o); }
  box(x, y, z, w, h, d, o = {}) {
    const X = w / 2, Y = h / 2, Z = d / 2, c = [x, y, z], F = [[[1, 0, 0], [0, 1, 0], [0, 0, 1]], [[-1, 0, 0], [0, 1, 0], [0, 0, 1]], [[0, 0, 1], [0, 1, 0], [1, 0, 0]], [[0, 0, -1], [0, 1, 0], [1, 0, 0]], [[0, 1, 0], [0, 0, 1], [1, 0, 0]], [[0, -1, 0], [0, 0, 1], [1, 0, 0]]], H = [X, Y, Z], s0 = this.count, D = o.den || 0;
    for (const [n, a, b] of F) { if (n[1] < 0 && o.nobottom) continue; const S = q => Math.abs(q[0]) * w + Math.abs(q[1]) * h + Math.abs(q[2]) * d; this.surf(1, 1, (u, v) => [0, 1, 2].map(k => c[k] + n[k] * H[k] + b[k] * (u * 2 - 1) * H[k] + a[k] * (v * 2 - 1) * H[k]), { ...o, from: c, rep: D ? [S(b) * D, S(a) * D] : o.rep }); }
    this.weld(s0); return this;
  }
  /** Give split corners one shared outline direction so ink lines do not crack open. */
  weld(from) {
    const map = new Map(); for (let i = from; i < this.count; i++) { const k = [0, 1, 2].map(j => Math.round(this.pos[i * 3 + j] * 1e4)).join(); (map.get(k) || map.set(k, []).get(k)).push(i); }
    for (const g of map.values()) { const s = [0, 0, 0]; for (const i of g) for (let j = 0; j < 3; j++) s[j] += this.out[i * 3 + j]; const d = Math.hypot(...s) || 1; for (const i of g) for (let j = 0; j < 3; j++) this.out[i * 3 + j] = s[j] / d; }
  }
  /** Round bar along points; r radius or t→[rx, rz]. */
  sweep(pts, r, o = {}) {
    const n = pts.length - 1, seg = o.seg || 6, fr = []; let up = o.up || [0, 0, 1]; const sub = (a, b) => a.map((v, i) => v - b[i]), un = v => { const d = Math.hypot(...v) || 1; return v.map(a => a / d); }, cr = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
    for (let i = 0; i <= n; i++) { const t = un(sub(pts[Math.min(n, i + 1)], pts[Math.max(0, i - 1)])); let s = cr(t, up); if (Math.hypot(...s) < .01) s = cr(t, [1, .1, 0]); s = un(s); up = un(cr(s, t)); fr.push([s, up]); }
    return this.surf(seg, n + 2, (u, v) => { const k = Math.round(v * (n + 2)), i = Math.min(n, Math.max(0, k - 1)), R0 = k === 0 || k === n + 2 ? 0 : 1, q = typeof r === 'function' ? r(i / n) : r, [rx, rz] = Array.isArray(q) ? q : [q, q], a = u * TAU, [s, w] = fr[i], c = Math.cos(a) * rx * R0, d = Math.sin(a) * rz * R0; return pts[i].map((p, j) => p + s[j] * c + w[j] * d); }, o);
  }
  /** Thin sheet with a front and a back. */
  sheet(nu, nv, f, o = {}) {
    const t = o.thick || .012, from = o.from || [0, 1.2, 0]; this.surf(nu, nv, f, { ...o, from });
    return this.surf(nu, nv, (u, v) => { const p = f(u, v), d = p.map((a, i) => a - from[i]), l = Math.hypot(...d) || 1; return p.map((a, i) => a - d[i] / l * t); }, { ...o, from, flip: !o.flip, c: o.back || o.c, tile: o.backTile ?? o.tile });
  }
  geometry(instanced) {
    const g = instanced ? new InstancedBufferGeometry() : new BufferGeometry(), F = (a, n) => new BufferAttribute(new Float32Array(a), n);
    g.setAttribute('position', F(this.pos, 3)); g.setAttribute('normal', F(this.nor, 3)); g.setAttribute('onor', F(this.out, 3)); g.setAttribute('uv', F(this.uv, 2)); g.setAttribute('col', F(this.col, 3)); g.setAttribute('info', F(this.info, 2)); if (instanced) g.setAttribute('bone', F(this.bone, 3));
    g.setIndex(new BufferAttribute(this.count > 65535 ? new Uint32Array(this.idx) : new Uint16Array(this.idx), 1)); return g;
  }
}
export { lerp, TAU };
