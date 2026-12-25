// Movement. Every pose is computed from the moment's situation (direction of the cut, speed, phase of the step),
// so no two swings look the same and the blade always travels exactly where the player sent it.
import { K, set3, add3, base, newPose, mix } from './rig.js';
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
export const ease = t => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); }, out3 = t => 1 - (1 - clamp(t, 0, 1)) ** 3, in2 = t => clamp(t, 0, 1) ** 2;
const sin = Math.sin, cos = Math.cos, PI = Math.PI;

/** Hero waiting for the next cut. m: { x, y, dx, dy, on } – the player's real hand and blade angle, mirrored live. */
export function guard(p, t, m, twin) {
  base(p); const b = sin(t * 1.9), s = sin(t * .95); p[1] = -.1 + b * .008; p[0] = s * .015; p[K.hyaw] = -.32; p[K.syaw] = .1 + s * .03; p[K.spitch] = .13 + b * .012; p[K.nyaw] = .24; p[K.npitch] = -.08; p[K.hpitch] = .05;
  set3(p, K.footR, .17, .09, .24); set3(p, K.footL, -.15, .09, -.26); p[K.turnR] = -.75; p[K.turnL] = .08;
  set3(p, K.handR, .14, 1.06 + b * .012, -.34); set3(p, K.dirR, -.12, .72, -.68); set3(p, K.edgeR, -.05, -.68, -.72);
  if (m && m.on > .01) { const k = m.on, d = Math.hypot(m.dx, m.dy) || 1, x = clamp(.12 + m.x * .32, -.2, .52), y = clamp(1.14 + m.y * .34, .82, 1.62); p[K.handR] = lerp(p[K.handR], x, k); p[K.handR + 1] = lerp(p[K.handR + 1], y, k); p[K.handR + 2] = lerp(p[K.handR + 2], -.38 + Math.abs(x) * .18, k); set3(p, K.dirR, lerp(p[K.dirR], m.dx / d * .86, k), lerp(p[K.dirR + 1], m.dy / d * .86, k), lerp(p[K.dirR + 2], -.5, k)); set3(p, K.edgeR, 0, -.4, -.9); p[K.syaw] -= m.x * .16 * k; p[K.spitch] -= m.y * .08 * k; }
  if (twin) { p[K.two] = 0; p[K.hyaw] = 0; p[K.syaw] = 0; p[K.nyaw] = 0; p[K.handR] = Math.max(.2, p[K.handR] + .1); set3(p, K.handL, -.28, 1.0 - b * .012, -.3); set3(p, K.dirL, -.2, .35, -.9); set3(p, K.edgeL, 0, -.9, -.4); const n = m && m.left; if (n && n.on > .01) { const d = Math.hypot(n.dx, n.dy) || 1, k = n.on; p[K.handL] = lerp(p[K.handL], clamp(-.12 + n.x * .32, -.52, .2), k); p[K.handL + 1] = lerp(p[K.handL + 1], clamp(1.14 + n.y * .34, .82, 1.62), k); set3(p, K.dirL, lerp(p[K.dirL], n.dx / d * .86, k), lerp(p[K.dirL + 1], n.dy / d * .86, k), lerp(p[K.dirL + 2], -.5, k)); } }
  else p[K.two] = 1;
}

/** Legs and hips for walking or running. ph: 0…1 step cycle; v: speed; (sx, sz): direction of travel seen from the body. */
export function gait(p, ph, v, sx, sz, k) {
  const run = clamp((v - 1.6) / 3, 0, 1), T = lerp(.95, .56, run), stance = lerp(.6, .36, run), S = Math.min(1.05, v * T * stance), lift = lerp(.09, .3, run), l = Math.hypot(sx, sz) || 1; sx /= l; sz /= l;
  for (const [f, pit, off, side] of [[K.footR, K.pitR, 0, .11], [K.footL, K.pitL, .5, -.11]]) {
    const q = (ph + off) % 1; let d, h = .09, a = 0;
    if (q < stance) { const u = q / stance; d = lerp(.5, -.5, u); a = u > .7 ? -(u - .7) * 2 * (.4 + run) : u < .15 ? (.15 - u) * 2.2 * run : 0; if (u > .7) h += (u - .7) * .18 * (1 + run); }
    else { const u = (q - stance) / (1 - stance), e = ease(u); d = lerp(-.5, .5, e); h += sin(u * PI) * lift * (1 - .25 * u) + (1 - u) * .05 * (1 + run); a = lerp(-.9 * run - .3, .3 * run, u); }
    p[f] = lerp(p[f], side * (1 - run * .35) + sx * d * S, k); p[f + 1] = lerp(p[f + 1], h, k); p[f + 2] = lerp(p[f + 2], sz * d * S, k); p[pit] = lerp(p[pit], a, k);
  }
  const bob = cos((ph * 2 - stance) * 2 * PI), tw = sin((ph - stance / 2) * 2 * PI);
  p[1] += k * (-.04 - .035 * run - bob * lerp(.012, .04, run)); p[K.hyaw] = lerp(p[K.hyaw], -tw * .16 * (sz < 0 ? 1 : -1) + sx * -.35, k); p[K.hroll] += k * tw * .035; p[K.syaw] += k * tw * lerp(.12, .32, run); p[K.spitch] += k * lerp(.04, .2, run) * -sz; p[K.sroll] += k * sx * -.08; p[K.turnR] = lerp(p[K.turnR], -.1, k); p[K.turnL] = lerp(p[K.turnL], .1, k);
  return { T, tw, run };
}
/** Arms while running with a drawn sword: blade trails behind, free arm pumps. */
export function runArms(p, tw, k, twin) {
  const w = (i, x, y, z) => { p[i] = lerp(p[i], x, k); p[i + 1] = lerp(p[i + 1], y, k); p[i + 2] = lerp(p[i + 2], z, k); };
  w(K.handR, .36, 1.0 + tw * .03, .16 - tw * .1); w(K.dirR, .28, -.12 + tw * .05, 1); w(K.edgeR, .3, -1, -.1); w(K.elbR, .8, -.1, .9); p[K.two] = lerp(p[K.two], 0, k);
  if (twin) { w(K.handL, -.36, 1.0 - tw * .03, .16 + tw * .1); w(K.dirL, -.28, -.12 - tw * .05, 1); w(K.edgeL, -.3, -1, -.1); } else { w(K.handL, -.2 - tw * .04, 1.06 + tw * .06, -.1 + tw * -.3); w(K.dirL, 0, .3, -1); }
}

/**
 * The cut. u: direction on screen (x right, y up); a / b: how far hand and blade are round the arc, radians, 0 = straight ahead.
 * lead: -1…1 which foot is in front; hand 1 = right, -1 = left sword.
 */
export function cut(p, ux, uy, a, b, lead, o = {}) {
  const h = o.hand || 1, two = o.two ?? 1, sa = sin(a), ca = cos(a), r = .4 + .13 * Math.max(0, ca), lowest = uy < 0 ? .62 : .7;
  base(p); let x = (two ? .02 : .1 * h) + ux * sa * r, y = 1.24 + uy * sa * r * 1.05, z = -.08 - ca * r; y = clamp(y, lowest, 1.92); if (z > .02) z = .02 + (z - .02) * .5;
  const H = h > 0 ? K.handR : K.handL, D = h > 0 ? K.dirR : K.dirL, G = h > 0 ? K.edgeR : K.edgeL, sb = sin(b), cb = cos(b); set3(p, H, x, y, z); set3(p, D, ux * sb, uy * sb, -cb); set3(p, G, ux * cb, uy * cb, sb);
  p[K.two] = two; const tw = -ux * sa, up = uy * sa; // where the arms are now: tw > 0 turned left, up > 0 raised
  p[K.hyaw] = tw * .42; p[K.syaw] = tw * .62; p[K.spitch] = .16 - up * .36 + Math.abs(sa) * .06; p[K.hpitch] = .06 - up * .12; p[K.sroll] = -ux * uy * .16 + ux * sa * -.07; p[K.nyaw] = -tw * .74; p[K.npitch] = -.06 + up * .2 - .05;
  p[1] = -.13 - .07 * ca + Math.max(0, up) * .06; p[2] = -.06; p[0] = ux * sa * .05;
  stance(p, lead, .36); if (!two) { const g = h > 0 ? K.handL : K.handR, d = h > 0 ? K.dirL : K.dirR, e = h > 0 ? K.edgeL : K.edgeR; set3(p, g, -h * (.36 + .08 * ca), 1.12 + up * -.1, .1 - .12 * sa * ux * h); set3(p, d, -h * .5, .1, o.twin ? .85 : -.6); set3(p, e, 0, -1, 0); }
}
export function stance(p, lead, w) { const R = K.footR, L = K.footL, l = (1 - lead * lead) * .12; set3(p, R, .15, .09 + (lead > 0 ? l : 0), -w * lead); set3(p, L, -.15, .09 + (lead < 0 ? l : 0), w * lead); p[K.turnR] = lerp(-.7, -.05, lead * .5 + .5); p[K.turnL] = lerp(.05, .7, lead * .5 + .5); p[K.pitR] = lead < 0 ? lead * .35 : 0; p[K.pitL] = lead > 0 ? -lead * .35 : 0; }
/** Arc of one cut over time q (0…1): the hand starts first and the blade whips through after it. */
export function arc(q, wide = 1) { const f = 1 - (1 - clamp(q, 0, 1)) ** 2.6, g = clamp((q - .06) / .94, 0, 1), e = g < .5 ? 2 * g * g : 1 - 2 * (1 - g) ** 2; return [lerp(-1.75, 1.25, f) * wide, lerp(-2.25, 1.75, lerp(e, f, .55)) * wide]; }

/** Whirl used by finishers: s runs through full turns. */
export function whirl(p, s, lead) { cut(p, 1, .12, .9, 1.35, lead, { two: 0, twin: 0 }); p[1] = -.2; p[K.sroll] = .1; set3(p, K.handL, -.42, 1.2, -.1); }

// ---- foot soldiers
export function spearGuard(p, t, ph) { base(p); const b = sin(t * 2.3 + ph), s = sin(t * 1.3 + ph * 2); p[1] = -.09 + b * .01; p[K.hyaw] = -.7; p[K.syaw] = -.1; p[K.nyaw] = .62; p[K.spitch] = .12; p[K.npitch] = -.05; set3(p, K.footR, .16, .09, .24); set3(p, K.footL, -.12, .09, -.24); p[K.turnR] = -.9; p[K.turnL] = -.05; spearHold(p, .2, 1.02 + b * .015, .14, -.1 + s * .03, .1 + b * .04); }
export function spearHold(p, x, y, z, dx, dy) { const l = Math.hypot(dx, dy, 1); dx /= l; dy /= l; set3(p, K.handR, x, y, z); set3(p, K.dirR, dx, dy, -1 / l); set3(p, K.edgeR, 0, -1, 0); set3(p, K.handL, x + dx * .44, y + dy * .44, z - .44 / l); set3(p, K.dirL, dx, dy, -1 / l); set3(p, K.edgeL, 0, -1, 0); p[K.two] = 0; }
/** w: 0…1 draw back, s: 0…1 thrust */
export function thrust(p, t, ph, w, s) { spearGuard(p, t, ph); const z = .14 + .24 * w - .72 * s, l = lerp(-1, 1, s); p[K.hyaw] = lerp(-.7 - .25 * w, -.15, s); p[K.syaw] = lerp(-.1 - .2 * w, .25, s); p[K.nyaw] = lerp(.7 + .3 * w, 0, s); p[K.spitch] = lerp(.1 - .1 * w, .36, s); p[1] = -.09 - .06 * w - .1 * s; p[2] = .06 * w - .16 * s; if (s) stance(p, l, .4); spearHold(p, .2 - .1 * s, 1.02 + .08 * w + .1 * s, z, -.08, .03); }
export function swordGuard(p, t, ph) { base(p); const b = sin(t * 2.2 + ph), s = sin(t * 1.1 + ph); p[1] = -.09 + b * .012; p[K.hyaw] = -.3 + s * .06; p[K.spitch] = .14; p[K.nyaw] = .28; set3(p, K.footR, .17, .09, -.18); set3(p, K.footL, -.15, .09, .22); p[K.turnL] = .6; p[K.two] = 1; set3(p, K.handR, .1 + s * .03, 1.1 + b * .02, -.32); set3(p, K.dirR, -.1 + s * .06, .78, -.55); set3(p, K.edgeR, 0, -.6, -.8); }
/** Running in: weapon up, mouth open. */
export function charge(p, ph, v, spear, t) { base(p); p[K.spitch] = .1; if (spear) spearHold(p, .24, 1.05, .12, -.06, .22); else { set3(p, K.handR, .26, 1.5, -.02); set3(p, K.dirR, .2, .85, .5); set3(p, K.edgeR, 0, .5, -.85); set3(p, K.handL, -.3, 1.05, -.18 + sin(ph * 2 * PI) * .2); p[K.elbR] = .9; p[K.elbR + 1] = 0; p[K.elbR + 2] = .3; } const g = gait(p, ph, v, 0, -1, 1); if (spear) { p[K.syaw] *= .4; } p[K.nyaw] = -(p[K.hyaw] + p[K.syaw]) * .8; p[K.npitch] = -.15; return g; }

/** Struck: k 1→0; (x, z) push direction in body space. */
export function flinch(p, k, x, z) { p[K.spitch] -= z * .75 * k; p[K.sroll] += x * -.6 * k; p[K.hpitch] -= z * .25 * k; p[K.npitch] -= z * .5 * k + .1 * k; p[K.nroll] += x * .4 * k; p[1] -= .1 * k; add3(p, K.handR, .16 * k, .16 * k, z * .2 * k); add3(p, K.handL, -.16 * k, .22 * k, z * .2 * k); p[K.two] *= 1 - k; }
/** Flying through the air. */
export function tumble(p, t, ph) { base(p); const a = sin(t * 9 + ph), b = sin(t * 7.3 + ph * 1.7); p[K.spitch] = -.45 + a * .2; p[K.syaw] = b * .5; p[K.npitch] = -.4; p[K.nyaw] = a * .4; set3(p, K.handR, .5, 1.52 + a * .16, -.08 + b * .2); set3(p, K.handL, -.5, 1.48 - b * .18, .02 + a * .2); set3(p, K.dirR, .4, .8, a * .7); set3(p, K.footR, .22, .32 + a * .14, -.32 + b * .24); set3(p, K.footL, -.2, .28 - b * .14, .26 + a * .24); p[K.pitR] = p[K.pitL] = -.7; set3(p, K.elbR, .6, -.8, .3); set3(p, K.elbL, -.6, -.8, .3); }
export function lying(p, ph) { base(p); const s = sin(ph * 7) > 0 ? 1 : -1; set3(p, K.handR, .56, 1.5, .02); set3(p, K.handL, -.4, .86, -.06); set3(p, K.dirR, .8, .55, 0); set3(p, K.edgeR, 0, 0, 1); set3(p, K.footR, .22, .16, -.05); set3(p, K.footL, -.2, .28, -.2); p[K.nyaw] = .6 * s; p[K.syaw] = .15 * s; p[K.pitR] = p[K.pitL] = -.8; }
/** Down on one knee, spent. */
export function kneel(p, t) { base(p); const b = sin(t * 3); p[1] = -.45 + b * .012; set3(p, K.footR, .15, .1, .34); p[K.pitR] = -1.1; set3(p, K.footL, -.17, .09, -.26); p[K.spitch] = .55 + b * .03; p[K.npitch] = .4; p[K.two] = 1; set3(p, K.handR, .06, .95, -.42); set3(p, K.dirR, 0, -1, -.05); set3(p, K.edgeR, 0, 0, -1); }
/** Victory: flick the blade clean, then raise it. */
export function triumph(p, t) { base(p); const k = out3((t - .25) / .5), b = sin(t * 2); p[K.hyaw] = -.35; p[K.nyaw] = .3; p[1] = -.03 + b * .006; stance(p, -.8, .2); set3(p, K.handR, lerp(.42, .3, k), lerp(.95, 1.86, k), lerp(-.2, -.12, k)); set3(p, K.dirR, lerp(.6, .12, k), lerp(-.5, 1, k), lerp(-.5, -.08, k)); set3(p, K.edgeR, 0, 0, -1); set3(p, K.handL, -.24, 1.02, -.02); p[K.elbL] = -1; p[K.spitch] = -.06 * k; p[K.npitch] = -.15 * k; }
/** Title pose: sword on the shoulder, weight on one leg. */
export function swagger(p, t) { base(p); const b = sin(t * 1.6), s = sin(t * .7); p[0] = .03 + s * .01; p[1] = -.03 + b * .007; p[K.hroll] = .05; p[K.hyaw] = -.22; p[K.syaw] = .1 + s * .04; p[K.spitch] = .02 + b * .015; p[K.nyaw] = .2 + sin(t * .45) * .18; p[K.npitch] = -.02 + s * .04; set3(p, K.footR, .17, .09, .06); set3(p, K.footL, -.17, .09, -.12); p[K.turnR] = -.5; p[K.turnL] = .3; set3(p, K.handR, .24, 1.2 + b * .01, -.22); set3(p, K.dirR, .3, .62, .72); set3(p, K.edgeR, .1, .8, -.6); set3(p, K.elbR, .9, -.6, .2); set3(p, K.handL, -.25, .98 + b * .008, -.1); set3(p, K.elbL, -1, 0, .5); }
export { newPose, mix, K };

/** Springy cape, sash and hair. */
export class Cloth {
  constructor() { this.cx = .12; this.cz = 0; this.c2 = .06; this.tx = .2; this.tz = 0; this.v = [0, 0, 0, 0]; this.ph = Math.random() * 6; }
  /** f, s: body speed forward and sideways; w: turning speed; g: gust */
  step(dt, t, f, s, w, g = 1) {
    const n = sin(t * 2.1 + this.ph) * .05 * g + sin(t * 5.3 + this.ph) * (.02 + Math.min(.09, Math.abs(f) * .012)) * g, T = [clamp(.13 + f * .16, -.12, 1.25) + n, clamp(-s * .13 - w * .055, -.8, .8) + n * .8, clamp(.2 + f * .17, -.3, 1.4) + n * 1.6, clamp(-s * .16 - w * .08, -.9, .9) + n * 1.4], V = this.v, k = [70, 60, 95, 80], keys = ['cx', 'cz', 'tx', 'tz'];
    for (let i = 0; i < 4; i++) { V[i] += ((T[i] - this[keys[i]]) * k[i] - V[i] * 9) * dt; this[keys[i]] += V[i] * dt; }
    this.cx = clamp(this.cx, -.12, 1.5); this.c2 = clamp(.05 - V[0] * .035 + sin(t * 3.4 + this.ph) * .05 * g, -.35, .5);
  }
}
