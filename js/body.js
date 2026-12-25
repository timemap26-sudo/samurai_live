// The cast. One body plan, dressed differently.
import { Build, T, MAT, lerp, TAU } from './build.js';
import { B } from './rig.js';
const { cloth, lacquer, metal, skin, glow } = MAT, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), sm = (a, b, x) => { x = clamp((x - a) / (b - a), 0, 1); return x * x * (3 - 2 * x); };
/** Weight that slides from bone a (at y0) to bone b (at y1). */
const joint = (a, b, y0, y1) => p => [a, b, sm(y0, y1, p[1])];
const GOLD = '#e9b63c', GOLDD = '#b47d1e', INK = '#1d1926', PAPER = '#f4efe2';

function katana(b, bone, o = {}) {
  const L = o.len || 1.02, w = o.w || 1, N = 12, d = { bone };
  b.tube([[-.17, .0135, .019], [.1, .0135, .019]], { ...d, c: '#fff', tile: T.wrap, rep: [1, 1.4], seg: 8 }); b.tube([[-.19, .017, .023], [-.165, .017, .023]], { ...d, c: GOLD, mat: metal, seg: 8 });
  b.tube([[.1, .036, .046], [.106, .04, .05], [.113, .036, .046]], { ...d, c: o.guard || GOLD, mat: metal, seg: 14 }); b.tube([[.113, .011, .02], [.15, .01, .019]], { ...d, c: GOLD, mat: metal, seg: 8 });
  const sec = [[-1, 0], [-.12, .5], [.55, .72], [1, .5], [1, -.5], [.55, -.72], [-.12, -.5], [-1, 0]]; // edge at -Z, thick back at +Z
  b.surf(7, N, (u, v) => { const t = v, q = sec[Math.round(u * 7)], tip = t > .92 ? (t - .92) / .08 : 0, wid = .0195 * w * (1 - .22 * t), zc = .062 * t * t * L; let z = q[0] * wid; if (tip) z = lerp(z, wid, tip * tip * .96); return [q[1] * .0072 * w * (1 - tip * .8), .13 + t * L, z + zc]; }, { ...d, mat: metal, c: (u, v) => { const q = Math.round(u * 7); return q === 0 || q === 7 ? '#ffffff' : q === 1 || q === 6 ? '#dfe9f6' : '#8fa0bb'; } });
}
function spear(b, bone, o = {}) {
  const L = o.len || 1.45, d = { bone }; b.tube([[-.75, .013, .013], [L, .013, .013]], { ...d, c: o.pole || '#7b2b20', mat: lacquer, seg: 6 }); b.tube([[L - .02, .02, .02], [L + .05, .017, .017]], { ...d, c: GOLD, mat: metal, seg: 6 });
  if (o.blade) b.surf(6, 8, (u, v) => { const a = u * TAU, t = v, w = .034 * Math.sin(Math.PI * Math.min(1, .25 + t * .75)) + .003; return [Math.sin(a) * .008 * (1 - t), L + .05 + t * .5, Math.cos(a) * w + .13 * t * t]; }, { ...d, c: '#dfe9f6', mat: metal });
  else b.surf(4, 3, (u, v) => { const a = u * TAU, r = [.012, .024, .015, 0][Math.round(v * 3)]; return [Math.cos(a) * r * .55, L + .05 + v * .27, Math.sin(a) * r]; }, { ...d, c: '#e6eef8', mat: metal, flat: true });
  if (o.tassel) b.tube([[L - .16, .034, .034], [L - .05, .045, .045], [L - .02, .02, .02]], { ...d, c: o.tassel, tile: T.hair, seg: 8 });
}

function legs(b, o) {
  for (const s of [1, -1]) {
    const th = s > 0 ? B.thighR : B.thighL, sh = s > 0 ? B.shinR : B.shinL, ft = s > 0 ? B.footR : B.footL, x = .1 * s, knee = joint(sh, th, .42, .58);
    const top = p => p[1] > .84 ? [th, B.hips, sm(.84, .98, p[1]) * .85] : knee(p);
    if (o.hakama) b.tube([[.17, .115, .14, x * 1.12, .01], [.3, .108, .13, x * 1.1, .005], [.45, .102, .122, x * 1.06], [.6, .1, .12, x], [.75, .1, .118, x * .95], [.88, .102, .12, x * .85], [.99, .1, .115, x * .7]], { bone: top, c: (u, v) => v < .16 ? o.hem || o.leg : o.leg, tile: T.pleat, rep: [2, 1], seg: 14 });
    else b.tube([[.36, .062, .07, x], [.46, .075, .085, x], [.6, .083, .095, x], [.75, .09, .102, x], [.88, .095, .108, x * .9], [.99, .098, .11, x * .7]], { bone: top, c: o.leg, tile: T.asanoha, rep: [2, 2], seg: 10 });
    // gaiters, shin plates, sandals
    b.tube([[.08, .042, .048, x], [.2, .05, .058, x, .008], [.33, .058, .068, x, .012], [.42, .054, .062, x]], { bone: sh, c: o.gaiter || INK, tile: o.shin ? T.plain : T.straw, rep: [2, 3], seg: 10 });
    if (o.shin) b.sheet(6, 3, (u, v) => { const a = lerp(-1.25, 1.25, u), r = lerp(.058, .078, v); return [x + Math.sin(a) * r, lerp(.12, .49, v), -Math.cos(a) * r * 1.12 + .005]; }, { bone: sh, from: [x, .3, .1], c: o.shin, tile: T.plate, rep: [2, 1], mat: lacquer, back: INK });
    b.ball(x, .052, -.045, .052, .046, .125, { bone: ft, c: o.sock || PAPER, seg: 10, rows: 6 }); b.tube([[0, .056, .135, x, -.045], [.022, .056, .135, x, -.045]], { bone: ft, c: '#c79a50', tile: T.straw, seg: 10 }); b.sweep([[x - .05, .04, -.02], [x, .1, -.055], [x + .05, .04, -.02]], .009, { bone: ft, c: o.thong || '#b3261a', seg: 5 });
  }
}
function torso(b, o) {
  const low = joint(B.hips, B.chest, 1, 1.16), neck = p => [B.chest, B.head, sm(1.45, 1.56, p[1])];
  b.tube([[.9, .135, .115], [.97, .15, .12], [1.04, .14, .108], [1.12, .138, .104], [1.22, .158, .112], [1.32, .18, .118], [1.4, .182, .112], [1.45, .13, .09, 0, .01], [1.475, .07, .07, 0, .012]], { bone: low, c: o.cloth, tile: T.asanoha, rep: [4, 4], seg: 16 });
  b.tube([[1.44, .054, .056, 0, .012], [1.55, .05, .052, 0, .004]], { bone: neck, c: '#e0ae80', mat: skin, seg: 10 });
  // crossed collar
  for (const s of [1, -1]) b.sweep([[.085 * s, 1.47, .06], [.095 * s, 1.475, -.02], [.05 * s, 1.41, -.104], [-.05 * s, 1.29, -.128]], t => [.017, .011], { bone: B.chest, c: o.collar || PAPER, seg: 6 });
  if (o.cuirass) {
    b.tube([[1.06, .158, .126], [1.12, .16, .128], [1.22, .176, .136], [1.32, .19, .139], [1.385, .176, .13]], { bone: B.chest, c: o.cuirass, tile: T.lace, rep: [3, 1.25], mat: lacquer, seg: 20, cap: false });
    b.tube([[1.375, .18, .133], [1.4, .176, .13]], { bone: B.chest, c: o.trim, mat: metal, seg: 20 }); b.tube([[1.045, .163, .13], [1.075, .165, .133]], { bone: B.chest, c: o.trim, mat: metal, seg: 20 });
    for (const s of [1, -1]) b.sweep([[.115 * s, 1.37, -.115], [.135 * s, 1.46, -.05], [.13 * s, 1.465, .05], [.11 * s, 1.38, .12]], [.028, .012], { bone: B.chest, c: o.trim2 || INK, mat: lacquer, seg: 6 });
    if (o.emblem) b.tube([[0, .055, .055], [.012, .05, .05]].map(q => q), { bone: B.chest, c: GOLD, mat: metal, seg: 16, uvf: (u, v) => [u, v] }) && 0;
  }
  if (o.sash) { b.tube([[1.0, .16, .128], [1.03, .166, .134], [1.075, .163, .13]], { bone: B.hips, c: o.sash, tile: T.pleat, rep: [1, 1], seg: 16 }); b.ball(.09, 1.03, -.13, .04, .035, .03, { bone: B.hips, c: o.sash, seg: 8, rows: 5 }); for (const k of [0, 1]) b.sheet(1, 5, (u, v) => [.075 + k * .035 + (u - .5) * .05 + v * .02 * (k ? 1 : -1), 1.02 - v * .3, -.145 - Math.sin(v * 3) * .02 - k * .01], { bone: p => [B.hips, B.thighR, sm(1, .8, p[1]) * .6], from: [0, .9, .3], c: o.sash }); }
  if (o.tasset) for (let k = 0; k < 7; k++) { // hanging skirt plates; the front ones follow the thighs
    const a0 = k / 7 * TAU + .1, a1 = a0 + TAU / 7 * .9, mid = (a0 + a1) / 2, right = Math.sin(mid) > 0, front = Math.max(0, -Math.cos(mid) * .5 + .5), L = o.tassetLen || .34;
    b.sheet(3, 4, (u, v) => { const a = lerp(a0, a1, u), r = lerp(.165, .235, v); return [Math.sin(a) * r, 1.04 - v * L, Math.cos(a) * r * .86]; }, { bone: p => [B.hips, right ? B.thighR : B.thighL, sm(1.02, .75, p[1]) * (.35 + .4 * front)], from: [0, .9, 0], c: (u, v) => v > .99 ? o.trim : o.tasset, tile: T.lace, rep: [1, 1.1], mat: lacquer, back: INK, backTile: T.plain, thick: .016 });
  }
}
function arms(b, o) {
  for (const s of [1, -1]) {
    const up = s > 0 ? B.armR : B.armL, fo = s > 0 ? B.foreR : B.foreL, ha = s > 0 ? B.handR : B.handL, x = .2 * s, el = joint(fo, up, 1.06, 1.2), sh = p => p[1] > 1.38 ? [up, B.chest, sm(1.38, 1.5, p[1]) * .55] : el(p);
    b.tube(o.wide ? [[1.0, .1, .115, x, .02], [1.1, .09, .1, x, .012], [1.2, .076, .084, x], [1.32, .072, .08, x], [1.42, .066, .074, x * .96], [1.46, .03, .04, x * .85]] : [[1.1, .05, .054, x], [1.2, .056, .062, x], [1.32, .064, .072, x], [1.42, .062, .07, x * .96], [1.46, .03, .04, x * .85]], { bone: sh, c: o.sleeve || o.cloth, tile: T.asanoha, rep: [2, 2], seg: 12 });
    b.tube([[.86, .034, .036, x], [.95, .042, .045, x], [1.05, .049, .052, x], [1.16, .047, .05, x]], { bone: el, c: o.fore || INK, tile: o.armour ? T.plate : T.wrap, rep: [2, 2], mat: o.armour ? lacquer : cloth, seg: 10 });
    if (o.armour) b.sheet(5, 3, (u, v) => { const a = lerp(-1.1, 1.1, u), r = .052 + v * .008; return [x + s * Math.cos(a) * r, lerp(.88, 1.1, v), Math.sin(a) * r]; }, { bone: fo, from: [x - s * .1, 1, 0], c: o.armour, mat: metal, back: INK });
    // fist round a hilt that runs front to back
    const g = o.glove || '#e9b88c'; b.ball(x, .805, 0, .036, .048, .042, { bone: ha, c: g, mat: o.glove ? cloth : skin, seg: 8, rows: 6 }); for (let k = 0; k < 4; k++) b.ball(x - s * .026, .783 + (k === 0 || k === 3 ? .003 : 0), -.029 + k * .0195, .024, .026, .0115, { bone: ha, c: g, mat: o.glove ? cloth : skin, seg: 6, rows: 4 }); b.sweep([[x + s * .02, .84, -.034], [x, .815, -.05], [x - s * .034, .8, -.044]], .0125, { bone: ha, c: g, mat: o.glove ? cloth : skin, seg: 5 }); b.tube([[.845, .04, .042, x], [.87, .042, .044, x]], { bone: ha, c: o.cuff || o.trim || GOLD, seg: 10 });
    if (o.sode) { const n = o.sodeN || 1; b.sheet(5, 5, (u, v) => { const a = lerp(-1, 1, u), r = lerp(.095, .15, v) * n; return [x + s * (Math.cos(a) * r - .02), 1.475 - v * .3 * n, Math.sin(a) * r * 1.15]; }, { bone: p => [up, B.chest, sm(1.3, 1.5, p[1]) * .45], from: [x - s * .2, 1.35, 0], c: (u, v) => v < .1 || v > .99 ? o.trim : o.sode, tile: T.lace, rep: [1, 1.25], mat: lacquer, back: INK, backTile: T.plain, thick: .018 }); }
  }
}
function head(b, o) {
  const h = { bone: B.head }, Y = 1.645, F = o.face ?? T.face, front = (u, v, p) => [p[0] / .235 + .5, (p[1] - Y) / .27 + .5];
  b.surf(16, 12, (u, v) => { const a = (u + .25) * TAU, q = (v - .5) * Math.PI, cb = Math.cos(q), y = Math.sin(q), jaw = y < 0 ? 1 - .36 * y * y : 1, z = Math.sin(a) * cb; return [Math.cos(a) * cb * .092 * jaw, Y + y * (y < 0 ? .128 : .118), z * (z < 0 ? .1 : .11) * (y < 0 ? 1 - .12 * y * y : 1) - (y < 0 ? .012 * -y : 0)]; }, { ...h, mat: skin, tile: F, uvf: front });
  if (!o.mask) b.surf(6, 4, (u, v) => { const a = lerp(-1.6, 1.6, u); return [Math.sin(a) * lerp(.017, .006, v), Y - .032 + v * .062, -.096 - Math.cos(a) * lerp(.021, .004, v)]; }, { ...h, c: o.nose || '#eec197', mat: skin, from: [0, Y, 0] });
  for (const s of [1, -1]) b.ball(.094 * s, Y - .005, .012, .012, .03, .02, { ...h, c: o.nose || '#e9b98d', mat: skin, seg: 6, rows: 5 });
  if (o.hair) { // cap of hair, fringe, side locks, tail
    const c = o.hair; b.surf(16, 7, (u, v) => { const a = (u + .25) * TAU, z = Math.sin(a), q = lerp(1.57, z < -.35 ? .5 : -.42, v), r = 1.1 + .05 * Math.sin(u * 40); return [Math.cos(a) * Math.cos(q) * .093 * r, Y + .008 + Math.sin(q) * .122 * r, z * Math.cos(q) * .108 * r + .006]; }, { ...h, c, tile: T.hair, rep: [3, 1] });
    for (const [x, l, k, w] of [[-.07, .1, -.03, .022], [-.042, .085, .012, .024], [-.012, .1, .02, .022], [.02, .075, -.01, .024], [.05, .095, .018, .022], [.077, .12, .02, .02]]) b.sweep([[x * .7, Y + .115, -.05], [x * .95, Y + .1, -.103], [x + k * .4, Y + .1 - l * .55, -.118], [x + k, Y + .1 - l, -.108]], t => [w * (1 - t) + .002, .012 * (1 - t) + .002], { ...h, c, tile: T.hair, seg: 6, up: [1, 0, 0] });
    for (const s of [1, -1]) b.sweep([[.085 * s, Y + .06, -.05], [.1 * s, Y - .02, -.055], [.096 * s, Y - .11, -.05]], t => [.018 * (1 - t * .8), .014 * (1 - t * .8)], { ...h, c, tile: T.hair });
    const chain = p => p[1] > 1.6 ? [B.head, B.tail0, sm(1.78, 1.64, p[1])] : [B.tail0, B.tail1, sm(1.5, 1.32, p[1])];
    b.ball(0, Y + .09, .1, .035, .03, .03, { ...h, c: o.tie || '#d8301f' }); b.sweep([[0, Y + .1, .1], [0, Y + .14, .16], [0, Y + .06, .215], [0, Y - .1, .225], [0, Y - .28, .21], [0, Y - .43, .2]], t => { const w = [.024, .045, .058, .055, .04, .004][Math.round(t * 5)]; return [w, w * .75]; }, { bone: chain, c, tile: T.hair, rep: [2, 1], seg: 9 });
  }
  if (o.band) { b.tube([[Y + .038, .106, .122, 0, .002], [Y + .07, .104, .12, 0, .002]], { ...h, c: o.band, seg: 18, cap: false }); if (o.plate) b.sheet(4, 1, (u, v) => { const a = lerp(-.42, .42, u); return [Math.sin(a) * .11, Y + .036 + v * .036, -Math.cos(a) * .127]; }, { ...h, from: [0, Y, 0], c: GOLD, mat: metal }); for (const s of [1, -1]) b.sheet(1, 6, (u, v) => [s * (.02 + v * .07) + (u - .5) * .042, Y + .05 - v * .42, .125 + Math.sin(v * 2.5) * .05], { bone: p => [B.tail0, B.tail1, sm(1.62, 1.35, p[1])], from: [0, Y, -.4], c: o.band }); }
  if (o.jingasa) { b.tube([[Y + .035, .215, .215], [Y + .05, .21, .21], [Y + .11, .11, .11], [Y + .16, .03, .03]], { ...h, c: (u, v, p) => p[1] < Y + .055 ? o.trim || GOLD : o.jingasa, mat: lacquer, tile: T.plain, seg: 18 }); b.sheet(4, 2, (u, v) => { const a = lerp(-.28, .28, u), r = lerp(.158, .115, v); return [Math.sin(a) * r, Y + .082 + v * .04, -Math.cos(a) * r - .012]; }, { ...h, from: [0, Y, 0], c: o.mark || GOLD, mat: metal }); }
  if (o.kasa) { b.tube([[Y + .01, .3, .3], [Y + .02, .3, .3], [Y + .1, .2, .2], [Y + .17, .09, .09], [Y + .2, .03, .03]], { ...h, c: o.kasa, tile: T.straw, rep: [6, 2], seg: 22 }); for (const s of [1, -1]) b.sweep([[.09 * s, Y + .03, -.03], [.075 * s, Y - .09, -.06], [0, Y - .135, -.075]], .006, { ...h, c: '#b3261a', seg: 5 }); }
  if (o.hood) { b.surf(16, 9, (u, v) => { const a = (u + .25) * TAU, z = Math.sin(a), q = lerp(1.57, -1.25, v), open = z < -.55 && q < .42 && q > .0 ? .86 : 1.11; return [Math.cos(a) * Math.cos(q) * .096 * open, Y + .004 + Math.sin(q) * .128 * open, z * Math.cos(q) * .108 * open]; }, { ...h, c: o.hood, tile: T.asanoha, rep: [2, 2] }); b.tube([[Y + .05, .11, .125], [Y + .078, .108, .122]], { ...h, c: o.hoodBand || '#b9c0cc', mat: metal, seg: 16, cap: false }); }
  if (o.eboshi) { b.tube([[Y + .06, .104, .118, 0, .004], [Y + .1, .1, .115, 0, .01], [Y + .22, .07, .09, 0, .035], [Y + .33, .05, .06, 0, .07], [Y + .36, .02, .03, 0, .08]], { ...h, c: '#1d1a24', mat: lacquer, seg: 12 }); b.sweep([[.1, Y + .07, .0], [.08, Y - .08, -.05], [0, Y - .14, -.08], [-.08, Y - .08, -.05], [-.1, Y + .07, 0]], .007, { ...h, c: PAPER, seg: 5 }); }
  if (o.kabuto) {
    b.surf(20, 7, (u, v) => { const a = (u + .25) * TAU, q = lerp(1.57, .12, v), r = 1.17 + (Math.round(u * 20) % 2 ? .035 : 0); return [Math.cos(a) * Math.cos(q) * .1 * r, Y + .012 + Math.sin(q) * .135 * r, Math.sin(a) * Math.cos(q) * .115 * r + .003]; }, { ...h, c: (u, v) => Math.round(u * 20) % 4 === 0 ? o.trim : o.kabuto, mat: metal });
    b.tube([[Y + .165, .03, .03], [Y + .185, .02, .02]], { ...h, c: GOLD, mat: metal, seg: 8 });
    b.sheet(10, 2, (u, v) => { const a = lerp(-1.25, 1.25, u), r = lerp(.118, .175, v); return [Math.sin(a) * r * .98, Y + .055 - v * .022, -Math.cos(a) * r * 1.04]; }, { ...h, from: [0, Y - .2, 0], c: (u, v) => v > .9 ? o.trim : o.kabuto, mat: metal, back: INK });
    for (let k = 0; k < 4; k++) b.sheet(14, 1, (u, v) => { const a = lerp(-2.15, 2.15, u), r = .118 + k * .026 + v * .03; return [Math.sin(a) * r, Y + .035 - k * .038 - v * .046, Math.cos(a) * r * 1.02 + .006]; }, { ...h, from: [0, Y, 0], c: (u, v) => v > .9 ? o.trim : o.lace, tile: T.lace, rep: [4, .25], mat: lacquer, back: INK, backTile: T.plain, thick: .014 });
    for (const s of [1, -1]) b.sheet(3, 2, (u, v) => [s * (.118 + v * .055), Y + .06 - v * .025 + u * .012, -.075 - u * .045 + v * .02], { ...h, from: [0, Y, 0], c: (u, v) => v > .9 ? GOLD : o.lace, tile: T.brocade, rep: [.5, .5], mat: lacquer }); // turned-back wings
    if (o.crest === 'horns') for (const s of [1, -1]) b.sweep([[.03 * s, Y + .09, -.13], [.1 * s, Y + .13, -.15], [.18 * s, Y + .22, -.14], [.2 * s, Y + .34, -.11], [.17 * s, Y + .45, -.08]], t => [.024 * (1 - t) + .003, .013 * (1 - t) + .002], { ...h, c: GOLD, mat: metal, seg: 7 });
    if (o.crest === 'moon') b.sheet(16, 1, (u, v) => { const a = lerp(-2.05, 2.05, u) + 3.1416, r = lerp(.21, .21 - .055 * Math.sin(u * Math.PI), v); return [Math.sin(a) * r, Y + .3 + Math.cos(a) * r, -.142 + .02 * Math.abs(Math.sin(a))]; }, { ...h, from: [0, Y + .2, 1], c: GOLD, mat: metal, back: GOLDD });
    if (o.crest === 'antler') for (const s of [1, -1]) for (const pt of [[[.08, .1, -.06], [.16, .2, -.06], [.24, .3, -.02], [.26, .46, .02]], [[.17, .21, -.06], [.27, .24, -.1], [.33, .33, -.12]], [[.24, .31, -.02], [.35, .37, .02], [.38, .47, .03]]]) b.sweep(pt.map(q => [q[0] * s, Y + q[1], q[2]]), t => .017 * (1 - t) + .004, { ...h, c: '#3a2a24', mat: lacquer, seg: 6 });
    if (o.crest === 'sun') { b.surf(20, 2, (u, v) => { const a = u * TAU, r = [0, .1, .105][Math.round(v * 2)]; return [Math.sin(a) * r, Y + .2 + Math.cos(a) * r, -.15 + (v > .9 ? .015 : 0)]; }, { ...h, from: [0, Y + .2, 0], c: '#d8301f', mat: metal }); for (let k = 0; k < 12; k++) { const a = (k / 12 - .5) * 4.6; b.sweep([[Math.sin(a) * .11, Y + .2 + Math.cos(a) * .11, -.145], [Math.sin(a) * .2, Y + .2 + Math.cos(a) * .2, -.135]], t => [.011 * (1 - t) + .001, .005], { ...h, c: GOLD, mat: metal, seg: 4 }); } }
  }
  if (o.mane) { // the lion dancer's wig falls to the ground
    const c = o.mane, chain = p => p[1] > 1.36 ? [B.head, B.cape0, sm(1.62, 1.36, p[1])] : p[1] > 1.02 ? [B.cape0, B.cape1, sm(1.2, 1.02, p[1])] : [B.cape1, B.cape2, sm(.86, .68, p[1])];
    b.surf(18, 8, (u, v) => { const a = (u + .25) * TAU, z = Math.sin(a), q = lerp(1.57, z < -.25 ? .42 : -.5, v), r = 1.5 + .1 * Math.sin(u * 56) + .06 * Math.sin(v * 20 + u * 30); return [Math.cos(a) * Math.cos(q) * .11 * r, Y + .03 + Math.sin(q) * .135 * r, z * Math.cos(q) * .118 * r + .02]; }, { ...h, c, tile: T.hair, rep: [4, 1] });
    b.tube([[.2, .1, .05, 0, .26], [.34, .2, .09, 0, .25], [.7, .23, .11, 0, .23], [1.1, .22, .12, 0, .2], [1.4, .2, .12, 0, .16], [1.62, .15, .1, 0, .1], [1.72, .08, .06, 0, .07]], { bone: chain, c, tile: T.hair, rep: [6, 3], seg: 16 });
    for (const s of [1, -1]) b.tube([[.75, .03, .03, .2 * s, -.07], [.95, .055, .05, .19 * s, -.07], [1.3, .06, .055, .17 * s, -.06], [1.55, .05, .05, .13 * s, -.04], [1.68, .03, .03, .1 * s, -.02]], { bone: p => [B.head, B.chest, sm(1.6, 1.38, p[1])], c, tile: T.hair, rep: [2, 2], seg: 9 });
  }
}
function cape(b, o) {
  const chain = p => p[1] > 1.08 ? [B.cape0, B.cape1, sm(1.24, 1.0, p[1])] : [B.cape1, B.cape2, sm(.92, .7, p[1])], C = o.cape, L = C.len || .86;
  b.sheet(12, 12, (u, v) => { const w = lerp(.175, C.wide || .3, v ** .8), x = (u - .5) * 2, curl = .05 * Math.cos(x * 9.4) * v; return [x * w, 1.455 - v * L, .15 + .08 * v + curl - x * x * lerp(.12, .1, v)]; }, { bone: chain, from: [0, 1.1, -.3], c: C.c || '#fff', tile: C.tile ?? T.cape, back: C.back || '#c9301f', backTile: T.plain, thick: .014, uvf: (u, v) => [u, 1 - v] });
  b.sweep([[-.17, 1.44, .03], [-.13, 1.465, .11], [0, 1.47, .145], [.13, 1.465, .11], [.17, 1.44, .03]], [.024, .018], { bone: B.chest, c: C.fur || PAPER, seg: 7 });
}
function flag(b, o) { const f = o.flag; b.sweep([[0, 1.1, .16], [0, 1.6, .18], [0, 2.32, .2]], .011, { bone: B.chest, c: INK, seg: 5 }); b.sweep([[0, 2.3, .2], [.3, 2.3, .2]], .008, { bone: B.chest, c: INK, seg: 5 }); b.sheet(4, 6, (u, v) => [u * .29, 2.29 - v * .68, .2 + .03 * Math.sin(u * 4 + v * 3) * u], { bone: B.chest, from: [.15, 1.9, -1], c: f, tile: T.banner, uvf: (u, v) => [u, 1 - v] }); }

function make(o) { const b = new Build(); legs(b, o); torso(b, o); arms(b, o); head(b, o); if (o.cape) cape(b, o); if (o.flag) flag(b, o); if (o.weapon === 'spear') spear(b, B.wepR, o.spear); else katana(b, B.wepR, o.blade); if (o.weapon === 'twin') katana(b, B.wepL, o.blade); return b.geometry(true); }

export const CAST = {
  hero: () => make({ hakama: 1, leg: '#2c3350', hem: '#e9b63c', gaiter: '#efe8d6', shin: '#27345f', cloth: '#f4efe2', collar: '#2b62bd', sleeve: '#f2ecdd', wide: 1, fore: '#23305c', armour: GOLD, cuirass: '#2c55a8', trim: GOLD, trim2: '#c9301f', tasset: '#2c55a8', tassetLen: .28, sash: '#d8301f', sode: '#3566c0', sodeN: .82, hair: '#2a2636', band: '#d8301f', plate: 1, cape: { len: .84 }, weapon: 'twin', blade: { len: 1.08, w: 1.2 } }),
  ashigaru: () => make({ leg: '#4a4456', gaiter: '#2b2733', cloth: '#8b3a2c', collar: '#e7dcc4', cuirass: '#7d2318', trim: '#d8a035', tasset: '#7d2318', tassetLen: .24, fore: '#3a2f33', face: T.foe, nose: '#d9a67c', jingasa: '#33292f', weapon: 'spear' }),
  sword: () => make({ leg: '#5b5148', gaiter: '#2b2733', cloth: '#a5552b', collar: '#e7dcc4', cuirass: '#4a2a26', trim: '#c98f34', sash: '#e2c47c', fore: '#3a2f33', face: T.foe, nose: '#d9a67c', hair: '#241f27', band: '#c9301f', weapon: 'sword', blade: { len: .8 } }),
  standard: () => make({ leg: '#4a4456', gaiter: '#2b2733', cloth: '#8b3a2c', collar: '#e7dcc4', cuirass: '#9b2a1c', trim: '#d8a035', tasset: '#9b2a1c', tassetLen: .24, fore: '#3a2f33', face: T.foe, nose: '#d9a67c', jingasa: '#7d2318', flag: '#c8321f', weapon: 'sword', blade: { len: .8 } }),
  ninja: () => make({ leg: '#2c2f45', gaiter: '#3d4260', cloth: '#363b58', collar: '#22243a', sash: '#a3271b', fore: '#4a5072', sock: '#22243a', face: T.foe, nose: '#d9a67c', hood: '#2f3350', glove: '#22243a', weapon: 'sword', blade: { len: .7, guard: '#3a3a46' } }),
  guard: () => make({ hakama: 1, leg: '#e9e2d0', hem: '#6b3f86', gaiter: '#efe8d6', cloth: '#7a4a99', collar: '#f4efe2', sleeve: '#7a4a99', wide: 1, sash: '#e9b63c', fore: '#4b2d63', face: T.foe, nose: '#d9a67c', eboshi: 1, weapon: 'spear', spear: { pole: '#23202b', blade: 1, len: 1.2 } }),
  stage: () => make({ hakama: 1, leg: '#2f6a4b', hem: '#c8642c', cloth: '#c8642c', collar: '#1c1a20', sleeve: '#c8642c', wide: 1, sash: '#1c1a20', fore: '#f4efe2', face: T.kumadori, nose: '#f6f0e6', hair: '#1c1a20', band: '#6b3f86', weapon: 'sword', blade: { len: .85 } }),
  captain: () => make({ leg: '#3d3444', gaiter: INK, shin: '#3a3340', cloth: '#5b2430', collar: '#e7dcc4', cuirass: '#a02718', trim: GOLD, tasset: '#a02718', sode: '#a02718', fore: '#2b2733', armour: '#c9a04a', glove: '#3a2f33', face: T.mask, mask: 1, kabuto: '#2b2733', lace: '#a02718', crest: 'moon', weapon: 'sword', blade: { len: 1.05 } }),
  warlord: () => make({ leg: '#2b2733', gaiter: INK, shin: '#8e1a12', cloth: '#33202a', collar: GOLD, cuirass: '#c22a1a', trim: GOLD, tasset: '#c22a1a', tassetLen: .4, sode: '#c22a1a', sodeN: 1.25, fore: '#2b2733', armour: GOLD, glove: '#2b2733', face: T.mask, mask: 1, kabuto: '#c22a1a', lace: '#c22a1a', crest: 'horns', cape: { len: .9, tile: T.brocade, c: '#3a2a38', back: '#7a1a12', wide: .36, fur: '#e8dfcf' }, weapon: 'spear', spear: { blade: 1, tassel: '#d8301f', len: 1.25, pole: '#1d1926' } }),
  ronin: () => make({ hakama: 1, leg: '#3c4a48', hem: '#24302f', cloth: '#2f6f6a', collar: '#e7dcc4', sleeve: '#2f6f6a', wide: 1, sash: '#c98f34', fore: '#e2b086', face: T.foe, nose: '#d9a67c', kasa: '#e6c27a', hair: '#241f27', cape: { len: .74, tile: T.straw, c: '#c79a50', back: '#8d6a34', wide: .34, fur: '#a67c3c' }, weapon: 'twin', blade: { len: 1 } }),
  noble: () => make({ hakama: 1, leg: '#7a2f52', hem: GOLD, cloth: '#e9e2f2', collar: '#7a2f52', sleeve: '#8a5cb8', wide: 1, cuirass: '#54307c', trim: GOLD, tasset: '#54307c', sash: GOLD, sode: '#8a5cb8', fore: '#f4efe2', face: T.kumadori, nose: '#f6f0e6', eboshi: 1, cape: { len: .98, tile: T.brocade, c: '#a77bd0', back: '#4b2d63', wide: .38 }, weapon: 'sword', blade: { len: 1.25 } }),
  shogun: () => make({ leg: INK, gaiter: INK, shin: '#2b2733', cloth: '#23202b', collar: GOLD, cuirass: '#2b2836', trim: GOLD, tasset: '#2b2836', tassetLen: .4, sode: '#2b2836', sodeN: 1.25, fore: INK, armour: GOLD, glove: INK, sash: '#c22a1a', face: T.mask, mask: 1, kabuto: '#1f1c28', lace: '#2b2836', crest: 'antler', cape: { len: .98, tile: T.brocade, c: '#b3261a', back: '#1f1c28', wide: .4, fur: '#f4efe2' }, weapon: 'twin', blade: { len: 1.2, w: 1.2 } }),
  lion: () => make({ hakama: 1, leg: '#e9b63c', hem: '#c22a1a', cloth: '#f4efe2', collar: '#c22a1a', sleeve: '#2c55a8', wide: 1, cuirass: '#c22a1a', trim: GOLD, sash: '#2f6a4b', sode: GOLD, fore: '#f4efe2', face: T.kumadori, nose: '#f6f0e6', mane: '#d8261a', weapon: 'spear', spear: { blade: 1, tassel: '#f4efe2', len: 1.3, pole: '#c22a1a' } }),
};
