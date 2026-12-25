// Skeleton. A pose is a flat list of numbers (so poses blend by simple mixing); solve() turns it into
// bone matrices with two-bone IK, which is what keeps hands on hilts and feet on the ground.
// A character faces -Z, its right hand is +X.
export const B = { hips: 0, chest: 1, head: 2, armR: 3, foreR: 4, handR: 5, armL: 6, foreL: 7, handL: 8, thighR: 9, shinR: 10, footR: 11, thighL: 12, shinL: 13, footL: 14, wepR: 15, wepL: 16, cape0: 17, cape1: 18, cape2: 19, tail0: 20, tail1: 21 };
export const BONES = 22;
/** Where each bone starts in the modelling pose (arms and legs straight down). */
export const REST = [[0, .95, 0], [0, 1.08, 0], [0, 1.5, 0], [.2, 1.41, 0], [.2, 1.13, 0], [.2, .87, 0], [-.2, 1.41, 0], [-.2, 1.13, 0], [-.2, .87, 0], [.1, .92, 0], [.1, .5, 0], [.1, .09, 0], [-.1, .92, 0], [-.1, .5, 0], [-.1, .09, 0], [0, 0, 0], [0, 0, 0], [0, 1.42, .13], [0, 1.08, .17], [0, .76, .2], [0, 1.66, .1], [0, 1.42, .16]];
const UP = .28, FORE = .26, TH = .42, SH = .41;

export const K = { hip: 0, hyaw: 3, hpitch: 4, hroll: 5, syaw: 6, spitch: 7, sroll: 8, nyaw: 9, npitch: 10, nroll: 11, handR: 12, handL: 15, dirR: 18, edgeR: 21, dirL: 24, edgeL: 27, footR: 30, pitR: 33, footL: 34, pitL: 37, turnR: 38, turnL: 39, elbR: 40, elbL: 43, two: 46 };
export const SIZE = 47;
export const newPose = () => { const p = new Float32Array(SIZE); base(p); return p; };
export const set3 = (p, i, x, y, z) => { p[i] = x; p[i + 1] = y; p[i + 2] = z; };
export const add3 = (p, i, x, y, z) => { p[i] += x; p[i + 1] += y; p[i + 2] += z; };
export const mix = (a, b, k) => { for (let i = 0; i < SIZE; i++) a[i] += (b[i] - a[i]) * k; return a; };
/** Neutral standing pose, arms by the sides. */
export function base(p) {
  p.fill(0); set3(p, K.handR, .27, .9, -.08); set3(p, K.handL, -.27, .9, -.08); set3(p, K.dirR, 0, -.5, -.85); set3(p, K.edgeR, 0, -.85, .5); set3(p, K.dirL, 0, -.5, -.85); set3(p, K.edgeL, 0, -.85, .5);
  set3(p, K.footR, .13, .09, 0); set3(p, K.footL, -.13, .09, 0); p[K.turnR] = -.2; p[K.turnL] = .2; set3(p, K.elbR, .5, -.4, 1); set3(p, K.elbL, -.5, -.4, 1); return p;
}

// ---- solver scratch space (no allocation per frame)
const m9 = () => new Float32Array(9), Mr = m9(), Mh = m9(), Mc = m9(), Mn = m9(), Mt = m9(), Mu = m9(), Q = new Float32Array(3), E = new Float32Array(3), S = new Float32Array(3), O = new Float32Array(3), H1 = new Float32Array(3), H2 = new Float32Array(3), RP = new Float32Array(3);
/** r = Ry(yaw)·Rx(-pitch)·Rz(roll), columns are the axes, stored row by row. */
function euler(r, yaw, pitch, roll) {
  const a = Math.cos(yaw), b = Math.sin(yaw), c = Math.cos(-pitch), d = Math.sin(-pitch), e = Math.cos(roll), f = Math.sin(roll);
  r[0] = a * e + b * d * f; r[1] = -a * f + b * d * e; r[2] = b * c; r[3] = c * f; r[4] = c * e; r[5] = -d; r[6] = -b * e + a * d * f; r[7] = b * f + a * d * e; r[8] = a * c; return r;
}
function mul(o, a, b) { for (let i = 0; i < 9; i += 3) { const x = a[i], y = a[i + 1], z = a[i + 2]; o[i] = x * b[0] + y * b[3] + z * b[6]; o[i + 1] = x * b[1] + y * b[4] + z * b[7]; o[i + 2] = x * b[2] + y * b[5] + z * b[8]; } return o; }
const rot = (o, m, x, y, z) => { o[0] = m[0] * x + m[1] * y + m[2] * z; o[1] = m[3] * x + m[4] * y + m[5] * z; o[2] = m[6] * x + m[7] * y + m[8] * z; return o; };
/** Matrix whose Y is (yx,yy,yz) and whose Z leans toward (zx,zy,zz). */
function frame(m, yx, yy, yz, zx, zy, zz) {
  let l = Math.hypot(yx, yy, yz) || 1; yx /= l; yy /= l; yz /= l; let xx = yy * zz - yz * zy, xy = yz * zx - yx * zz, xz = yx * zy - yy * zx; l = Math.hypot(xx, xy, xz); if (l < 1e-4) { xx = 1; xy = 0; xz = 0; l = 1; } xx /= l; xy /= l; xz /= l;
  m[0] = xx; m[1] = yx; m[2] = xy * yz - xz * yy; m[3] = xy; m[4] = yy; m[5] = xz * yx - xx * yz; m[6] = xz; m[7] = yz; m[8] = xx * yy - xy * yx; return m;
}
let out, off, root = { m: m9(), x: 0, y: 0, z: 0, s: 1, pivot: .95 };
function put(b, m, p) { // out = root · [m | p - m·rest]
  const r = REST[b], tx = p[0] - (m[0] * r[0] + m[1] * r[1] + m[2] * r[2]), ty = p[1] - (m[3] * r[0] + m[4] * r[1] + m[5] * r[2]) - root.pivot, tz = p[2] - (m[6] * r[0] + m[7] * r[1] + m[8] * r[2]), R = root.m, s = root.s, o = off + b * 12;
  for (let i = 0; i < 3; i++) { const a = R[i * 3] * s, c = R[i * 3 + 1] * s, d = R[i * 3 + 2] * s, k = o + i * 4; out[k] = a * m[0] + c * m[3] + d * m[6]; out[k + 1] = a * m[1] + c * m[4] + d * m[7]; out[k + 2] = a * m[2] + c * m[5] + d * m[8]; out[k + 3] = a * tx + c * ty + d * tz; }
  out[o + 3] += root.x; out[o + 7] += root.y + root.pivot * s; out[o + 11] += root.z;
}
/** Two-bone limb from S to target T bending toward (px,py,pz). Writes upper and lower bones; Q ends at the wrist or ankle. */
function limb(b0, b1, l1, l2, tx, ty, tz, px, py, pz, sign) {
  let dx = tx - S[0], dy = ty - S[1], dz = tz - S[2], d = Math.hypot(dx, dy, dz) || 1e-3; const max = (l1 + l2) * .995, c = Math.min(max, Math.max(Math.abs(l1 - l2) + .02, d)); dx /= d; dy /= d; dz /= d;
  const a = (l1 * l1 - l2 * l2 + c * c) / (2 * c), h = Math.sqrt(Math.max(0, l1 * l1 - a * a)), k = px * dx + py * dy + pz * dz; px -= dx * k; py -= dy * k; pz -= dz * k; const l = Math.hypot(px, py, pz) || 1; px /= l; py /= l; pz /= l;
  E[0] = S[0] + dx * a + px * h; E[1] = S[1] + dy * a + py * h; E[2] = S[2] + dz * a + pz * h; Q[0] = S[0] + dx * c; Q[1] = S[1] + dy * c; Q[2] = S[2] + dz * c;
  put(b0, frame(Mu, S[0] - E[0], S[1] - E[1], S[2] - E[2], px * sign, py * sign, pz * sign), S); put(b1, frame(Mu, E[0] - Q[0], E[1] - Q[1], E[2] - Q[2], px * sign, py * sign, pz * sign), E);
}
/**
 * Write one character. dst/row: bone texture; p: pose; at: { x, y, z, yaw, tilt, roll, s }; sec: secondary-motion angles
 * { cx, cz, c2, tx, tz } for cape and tails; tip: optional array that receives blade base and tip in world space.
 */
export function solve(dst, row, p, at, sec, tip) {
  out = dst; off = row * BONES * 12; root.x = at.x; root.y = at.y || 0; root.z = at.z; root.s = at.s || 1; euler(root.m, at.yaw || 0, at.tilt || 0, at.roll || 0);
  const hx = p[0], hy = .95 + p[1], hz = p[2]; euler(Mh, p[3], p[4], p[5]); O[0] = hx; O[1] = hy; O[2] = hz; put(B.hips, Mh, O);
  euler(Mt, p[6], p[7], p[8]); mul(Mc, Mh, Mt); rot(Q, Mh, 0, .13, 0); const cx = hx + Q[0], cy = hy + Q[1], cz = hz + Q[2]; O[0] = cx; O[1] = cy; O[2] = cz; put(B.chest, Mc, O);
  euler(Mt, p[9], p[10], p[11]); mul(Mn, Mc, Mt); rot(Q, Mc, 0, .42, 0); O[0] = cx + Q[0]; O[1] = cy + Q[1]; O[2] = cz + Q[2]; put(B.head, Mn, O); const nx = O[0], ny = O[1], nz = O[2];
  for (let i = 0; i < 2; i++) { // legs
    const s = i ? -1 : 1, f = i ? K.footL : K.footR, t = p[i ? K.turnL : K.turnR]; rot(Q, Mh, .1 * s, -.03, 0); S[0] = hx + Q[0]; S[1] = hy + Q[1]; S[2] = hz + Q[2];
    limb(i ? B.thighL : B.thighR, i ? B.shinL : B.shinR, TH, SH, p[f], p[f + 1], p[f + 2], .12 * s - Math.sin(t), .1, -Math.cos(t), -1);
    euler(Mt, t, -p[f + 3], 0); put(i ? B.footL : B.footR, Mt, Q);
  }
  for (let i = 0; i < 2; i++) { // arms
    const s = i ? -1 : 1, e = i ? K.elbL : K.elbR; let h = i ? K.handL : K.handR, d = K.dirR, g = K.edgeR, x = p[h], y = p[h + 1], z = p[h + 2];
    const own = i && p[K.two] < .5; if (own) { d = K.dirL; g = K.edgeL; }
    if (i && p[K.two] > 0) { const k = Math.min(1, p[K.two]), l = Math.hypot(p[K.dirR], p[K.dirR + 1], p[K.dirR + 2]) || 1; x += (RP[0] - p[K.dirR] / l * .19 - x) * k; y += (RP[1] - p[K.dirR + 1] / l * .19 - y) * k; z += (RP[2] - p[K.dirR + 2] / l * .19 - z) * k; }
    rot(Q, Mc, .2 * s, .33, 0); S[0] = cx + Q[0]; S[1] = cy + Q[1]; S[2] = cz + Q[2]; rot(O, Mc, p[e], p[e + 1], p[e + 2]);
    limb(i ? B.armL : B.armR, i ? B.foreL : B.foreR, UP, FORE, x, y, z, O[0], O[1], O[2], 1); if (!i) { RP[0] = Q[0]; RP[1] = Q[1]; RP[2] = Q[2]; }
    // the fist closes around the handle: its forearm side points back to the elbow
    const bx = p[d], by = p[d + 1], bz = p[d + 2]; H1[0] = Q[0]; H1[1] = Q[1]; H1[2] = Q[2]; frame(Mt, E[0] - Q[0], E[1] - Q[1], E[2] - Q[2], -bx, -by, -bz); put(i ? B.handL : B.handR, Mt, H1);
    if (!i || own && !at.one) { frame(Mt, bx, by, bz, -p[g], -p[g + 1], -p[g + 2]); const l = .07; H2[0] = H1[0] + (Q[0] - E[0]) / FORE * l; H2[1] = H1[1] + (Q[1] - E[1]) / FORE * l; H2[2] = H1[2] + (Q[2] - E[2]) / FORE * l; put(i ? B.wepL : B.wepR, Mt, H2); if (tip) { const o = off + (i ? B.wepL : B.wepR) * 12, L = tip.len, w = tip[i ? 'l' : 'r']; w[0] = out[o + 3] + out[o + 1] * .2; w[1] = out[o + 7] + out[o + 5] * .2; w[2] = out[o + 11] + out[o + 9] * .2; w[3] = out[o + 3] + out[o + 1] * L; w[4] = out[o + 7] + out[o + 5] * L; w[5] = out[o + 11] + out[o + 9] * L; } }
    else { frame(Mt, 0, 1, 0, 0, 0, 1); H2[0] = H2[2] = 0; H2[1] = -50; put(B.wepL, Mt, H2); }
  }
  // cape and ribbons: hinged chains, swung by sec
  const c = sec || NONE; rot(Q, Mc, 0, .34, .13); O[0] = cx + Q[0]; O[1] = cy + Q[1]; O[2] = cz + Q[2]; const by = p[3] + p[6];
  for (let i = 0, px = c.cx, r = c.cz; i < 3; i++) { euler(Mt, by * (1 - i * .25), px, r); put(B.cape0 + i, Mt, O); if (i < 2) { const L = i ? .32 : .34; rot(Q, Mt, 0, -L, .035); O[0] += Q[0]; O[1] += Q[1]; O[2] += Q[2]; px += c.c2; r *= 1.15; } }
  rot(Q, Mn, 0, .16, .1); O[0] = nx + Q[0]; O[1] = ny + Q[1]; O[2] = nz + Q[2]; euler(Mt, by, c.tx, c.tz); put(B.tail0, Mt, O); rot(Q, Mt, 0, -.24, .06); O[0] += Q[0]; O[1] += Q[1]; O[2] += Q[2]; euler(Mt, by, c.tx * 1.3 + c.c2, c.tz * 1.4); put(B.tail1, Mt, O);
}
const NONE = { cx: .1, cz: 0, c2: .05, tx: .2, tz: 0 };
