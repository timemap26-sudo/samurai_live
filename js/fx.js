// Effects: one pool of particles, blade ribbons, and the big crescents of each cut.
import { Mesh, BufferGeometry, InstancedBufferGeometry, BufferAttribute, InstancedBufferAttribute, ShaderMaterial, GLSL3, DoubleSide, CustomBlending, AddEquation, OneFactor, OneMinusSrcAlphaFactor, DynamicDrawUsage, Vector3 } from '../vendor/three/three.min.js';
import { U } from './toon.js';
const R = Math.random, rr = (a, b) => a + R() * (b - a), MAX = 900;
export const KIND = { soft: 0, streak: 1, ink: 2, ring: 3, petal: 4, flame: 5, puff: 6, star: 7, shock: 8, snow: 9, paper: 10 };
const PV = `uniform float px; in vec4 a, b, c; in vec2 d; out vec2 q; out vec4 col; flat out vec3 k;
void main() { q = position.xy; col = c; k = vec3(d.x, b.w, d.y); vec3 P = a.xyz; float s = a.w; vec3 X = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]), Y = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]); vec3 w;
  if (d.x > 7.5 && d.x < 8.5) w = P + vec3(q.x, 0., q.y) * s;
  else if (d.x > .5 && d.x < 1.5) { vec3 t = normalize(cameraPosition - P), v = b.xyz; float l = length(v); vec3 u = l > .001 ? v / l : Y; vec3 n = normalize(cross(t, u)); w = P + u * q.y * s * (1. + l * .16) + n * q.x * s * .3; }
  else { float r = b.w, e = 1.; if (d.x > 3.5 && d.x < 4.5 || d.x > 9.5) e = .25 + .75 * abs(sin(r * 1.7)); vec2 p = vec2(q.x * cos(r) - q.y * e * sin(r), q.x * sin(r) + q.y * e * cos(r)) * s; w = P + X * p.x + Y * p.y; }
  gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`;
const PF = `precision highp float; in vec2 q; in vec4 col; flat in vec3 k; out vec4 o; float h(vec2 p) { return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() { float r = length(q), t = k.x, m = 0.; vec3 c = col.rgb; float add = k.z;
  if (t < .5) m = pow(max(0., 1. - r), 2.); else if (t < 1.5) { m = max(0., 1. - abs(q.x) * (1.4 + abs(q.y))) * (1. - abs(q.y)); c = mix(c, vec3(1.), smoothstep(.45, .9, m)); m = smoothstep(.05, .4, m); }
  else if (t < 2.5) { float a = atan(q.y, q.x), e = .62 + .3 * n(vec2(a * 2.2 + k.y * 9., k.y)) + .12 * sin(a * 7. + k.y * 20.); m = smoothstep(e, e - .07, r); }
  else if (t < 3.5) m = smoothstep(1., .93, r) * smoothstep(.72, .86, r); else if (t < 4.5) { vec2 p = q * vec2(1., 1.5); float e = length(p - vec2(0., 0.)) + .28 * abs(p.x) * step(.55, p.y); m = smoothstep(.9, .82, e); c *= 1. - .16 * smoothstep(.0, .06, .06 - abs(q.x)); }
  else if (t < 5.5) { vec2 p = q; p.x += (n(vec2(q.y * 2.5 - k.y * 3., k.y * 5.)) - .5) * .7 * (q.y + 1.) * .6; float w = (1. - q.y) * .5; float f = abs(p.x) - .62 * sqrt(max(0., w)) * smoothstep(-1., -.45, q.y); m = smoothstep(.02, -.05, f); c = mix(vec3(1., .33, .07), vec3(1., .78, .26), smoothstep(-.12, -.3, f)); c = mix(c, vec3(1., .97, .8), smoothstep(-.3, -.45, f)); }
  else if (t < 6.5) { float a = atan(q.y, q.x), e = .72 + .16 * abs(sin(a * 2.5 + k.y * 7.)); m = smoothstep(e, e - .05, r); c *= mix(.82, 1.06, smoothstep(-.3, .1, q.y + q.x * .3)); }
  else if (t < 7.5) { float a = max(0., 1. - abs(q.x) * 9. * (abs(q.y) + .08)) * (1. - abs(q.y)), b = max(0., 1. - abs(q.y) * 9. * (abs(q.x) + .08)) * (1. - abs(q.x)); m = max(a, b); }
  else if (t < 8.5) { float a = atan(q.y, q.x), e = n(vec2(a * 5., k.y * 3.)); m = smoothstep(1., .96, r) * smoothstep(.62 + e * .22, .95, r); }
  else if (t < 9.5) m = smoothstep(1., .2, r); else { vec2 p = abs(q); m = step(max(p.x, p.y * 1.4), .8); }
  m *= col.a; if (m < .004) discard; o = vec4(c * m, m * (1. - add)); }`;
const blend = { transparent: true, depthWrite: false, side: DoubleSide, blending: CustomBlending, blendEquation: AddEquation, blendSrc: OneFactor, blendDst: OneMinusSrcAlphaFactor };

const RV = `in vec2 e; out vec2 q; void main() { q = e; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`;
const RF = `precision highp float; uniform vec3 glow; in vec2 q; out vec4 o; void main() { float a = q.x * q.x; float core = smoothstep(.78, .97, q.y) * a, body = smoothstep(.0, 1., q.y) * a; vec3 c = glow * body * .75 + vec3(1.) * core; o = vec4(c, core * .55 + body * .18); }`;
/** Ribbon left by a blade. */
class Ribbon {
  constructor(scene, glow) { this.n = 26; this.hist = []; const v = this.n * 2, g = this.g = new BufferGeometry(); this.pos = new BufferAttribute(new Float32Array(v * 3), 3); this.e = new BufferAttribute(new Float32Array(v * 2), 2); this.pos.usage = this.e.usage = DynamicDrawUsage; g.setAttribute('position', this.pos); g.setAttribute('e', this.e); const idx = []; for (let i = 0; i < this.n - 1; i++) { const a = i * 2; idx.push(a, a + 1, a + 3, a, a + 3, a + 2); } g.setIndex(idx); this.m = new Mesh(g, new ShaderMaterial({ glslVersion: GLSL3, uniforms: { glow: { value: glow } }, vertexShader: RV, fragmentShader: RF, ...blend })); this.m.frustumCulled = false; this.m.renderOrder = 6; scene.add(this.m); }
  push(p, now, on) { const H = this.hist; H.push([p[0], p[1], p[2], p[3], p[4], p[5], now, on]); while (H.length > this.n || (H.length && now - H[0][6] > .17)) H.shift(); }
  draw(now) { const H = this.hist, P = this.pos.array, E = this.e.array; for (let i = 0; i < this.n; i++) { const h = H[Math.min(i, H.length - 1)]; if (!h) { P.fill(0); E.fill(0); break; } const k = Math.max(0, 1 - (now - h[6]) / .17) * h[7]; for (let j = 0; j < 2; j++) { const o = i * 2 + j; for (let q = 0; q < 3; q++) P[o * 3 + q] = j ? h[3 + q] : h[q] * .45 + h[3 + q] * .55; E[o * 2] = k; E[o * 2 + 1] = j; } } this.pos.needsUpdate = this.e.needsUpdate = true; }
}
// crescent: swept in the plane of the cut
const AV = `in vec3 C, F, Q, G; in vec4 T; out vec2 q; flat out vec4 t; flat out vec3 g; void main() { float f = mix(T.y, T.z, position.x); q = vec2(position.x, position.y); t = T; g = G; float grow = 1. + T.x * .3; float bell = sin(position.x * 3.14159); float r = T.w * grow * (1. - (1. - position.y) * .46 * (.25 + .75 * bell)); vec3 P = C + (F * cos(f) + Q * sin(f)) * r; P.y = max(P.y, .04 + position.y * .02); gl_Position = projectionMatrix * viewMatrix * vec4(P, 1.); }`;
const AF = `precision highp float; in vec2 q; flat in vec4 t; flat in vec3 g; out vec4 o; float h(vec2 p) { return fract(sin(dot(p, vec2(12.9, 78.2))) * 43758.5); } float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() { float head = min(1.15, t.x * 3.1), tail = max(0., t.x * 1.5 - .42); float w = smoothstep(head, head - .1, q.x) * smoothstep(tail - .05, tail + .3, q.x); float ends = smoothstep(0., .16, q.x) * smoothstep(1., .84, q.x); float br = n(vec2(q.y * 13., q.x * 2.2 + t.x)); float fade = 1. - smoothstep(.55, 1., t.x);
  float edge = smoothstep(.8, .92, q.y) * (1. - smoothstep(.985, 1., q.y)), body = smoothstep(.0, .95, q.y); float streak = smoothstep(.42 + t.x * .3, .8, br * body + body * .35); float a = w * ends * fade; vec3 c = g * (streak * .95 + body * body * .3) * a + vec3(1.) * edge * a; o = vec4(c, (streak * .5 + edge * .7) * a); }`;

export class Effects {
  constructor(scene) {
    this.p = []; this.free = 0; const g = this.g = new InstancedBufferGeometry(); g.setAttribute('position', new BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3)); g.setIndex([0, 1, 2, 0, 2, 3]);
    const at = (k, n) => { const a = new InstancedBufferAttribute(new Float32Array(MAX * n), n); a.usage = DynamicDrawUsage; g.setAttribute(k, a); return a; }; this.A = at('a', 4); this.B = at('b', 4); this.C = at('c', 4); this.D = at('d', 2); g.instanceCount = 0;
    const m = new Mesh(g, new ShaderMaterial({ glslVersion: GLSL3, uniforms: { px: U.px }, vertexShader: PV, fragmentShader: PF, ...blend })); m.frustumCulled = false; m.renderOrder = 8; scene.add(m);
    this.glow = new Vector3(.47, .78, 1); this.ribbons = [new Ribbon(scene, this.glow), new Ribbon(scene, this.glow)]; this.red = new Vector3(1, .3, .16); this.foeRibbon = new Ribbon(scene, this.red);
    const N = 44, ag = this.ag = new InstancedBufferGeometry(), ps = [], idx = []; for (let i = 0; i <= N; i++) for (let j = 0; j < 4; j++) ps.push(i / N, j / 3, 0); for (let i = 0; i < N; i++) for (let j = 0; j < 3; j++) { const a = i * 4 + j; idx.push(a, a + 1, a + 5, a, a + 5, a + 4); } ag.setAttribute('position', new BufferAttribute(new Float32Array(ps), 3)); ag.setIndex(idx);
    this.arcs = []; this.AA = {}; for (const [k, n] of [['C', 3], ['F', 3], ['Q', 3], ['G', 3], ['T', 4]]) { const a = new InstancedBufferAttribute(new Float32Array(16 * n), n); a.usage = DynamicDrawUsage; ag.setAttribute(k, a); this.AA[k] = a; } ag.instanceCount = 0; const am = new Mesh(ag, new ShaderMaterial({ glslVersion: GLSL3, vertexShader: AV, fragmentShader: AF, ...blend })); am.frustumCulled = false; am.renderOrder = 7; scene.add(am);
    this.air = null; this.fires = []; this.ft = 0;
  }
  clear() { this.p.length = 0; this.arcs.length = 0; for (const r of [...this.ribbons, this.foeRibbon]) r.hist.length = 0; }
  add(kind, x, y, z, o) { if (this.p.length >= MAX) return null; const p = { k: kind, x, y, z, vx: 0, vy: 0, vz: 0, s: .1, s1: null, r: R() * 6.28, w: 0, g: 0, drag: 0, t: 0, l: .6, c: [1, 1, 1], a: 1, add: 0, fade: 1, ...o }; this.p.push(p); return p; }
  /** Crescent of a cut. f, q: forward and cut axes in the world. */
  arc(c, f, q, a0, a1, r, l = .34, glow) { if (this.arcs.length > 15) this.arcs.shift(); this.arcs.push({ c, f, q, a0, a1, r, t: 0, l, g: glow || [this.glow.x, this.glow.y, this.glow.z] }); }
  hit(x, y, z, dx, dy, dz, big = 1) { // ink burst along the cut
    const n = 7 * big | 0; for (let i = 0; i < n; i++) { const v = rr(1.5, 7.5) * (R() < .3 ? .4 : 1), j = () => rr(-1.5, 1.5); this.add(KIND.ink, x, y, z, { vx: dx * v + j(), vy: dy * v + rr(.4, 2.6), vz: dz * v + j(), s: rr(.03, .11) * big ** .4, s1: .01, g: 11, l: rr(.35, .75), c: R() < .6 ? [.09, .07, .13] : [.78, .16, .1] }); }
    for (let i = 0; i < 5 * big; i++) { const v = rr(5, 13), j = () => rr(-3, 3); this.add(KIND.streak, x, y, z, { vx: dx * v + j(), vy: dy * v + rr(-1, 3), vz: dz * v + j(), s: rr(.08, .2), s1: .02, g: 7, drag: 2, l: rr(.14, .32), c: [1, .85, .5], add: .8 }); }
    this.add(KIND.star, x, y, z, { s: .7 * big ** .5, s1: 1.05 * big ** .5, r: R() * 1.6, l: .09, add: .9 }); this.add(KIND.soft, x, y, z, { s: .8 * big ** .5, s1: 1, l: .11, a: .32, c: [this.glow.x, this.glow.y, this.glow.z], add: 1 });
  }
  clang(x, y, z, n = 22) { for (let i = 0; i < n; i++) { const a = R() * 6.28, e = rr(-.4, 1.2), v = rr(3, 11); this.add(KIND.streak, x, y, z, { vx: Math.cos(a) * v, vy: e * v * .8, vz: Math.sin(a) * v, s: rr(.06, .17), s1: .02, g: 13, drag: 1, l: rr(.2, .5), c: R() < .5 ? [1, .8, .35] : [1, .55, .2], add: .85 }); } this.add(KIND.star, x, y, z, { s: .6, s1: 1.5, l: .16, add: 1 }); this.add(KIND.ring, x, y, z, { s: .2, s1: 1.3, l: .22, a: .8, c: [1, .92, .7], add: .7 }); }
  dust(x, z, n = 5, s = 1, c = [.86, .78, .66]) { for (let i = 0; i < n; i++) { const a = R() * 6.28, v = rr(.6, 2.4) * s; this.add(KIND.puff, x + Math.cos(a) * .15, .08, z + Math.sin(a) * .15, { vx: Math.cos(a) * v, vy: rr(.3, 1.3), vz: Math.sin(a) * v, s: rr(.07, .16) * s, s1: rr(.24, .46) * s, drag: 3.5, w: rr(-1, 1), l: rr(.35, .7), c, a: .62 }); } }
  shock(x, z, r, c = [1, .95, .8], l = .42) { this.add(KIND.shock, x, .05, z, { s: r * .2, s1: r, l, c, a: .95, add: .6 }); this.add(KIND.shock, x, .06, z, { s: r * .1, s1: r * .72, l: l * 1.2, c, a: .6, add: .6 }); }
  step(dt, now, eye) {
    // weather and fires
    const f = this.air, E = eye; if (f && dt > .002) {
      this.at = (this.at || 0) + dt * ({ petal: 15, snow: 34, ember: 13, confetti: 11 }[f] || 0); while (this.at > 1) { this.at--; const x = E.x + rr(-11, 11), z = E.z - rr(1, 20), y = rr(3.5, 8.5);
        if (f === 'petal') this.add(KIND.petal, x, y, z, { vx: rr(-.9, -.2), vy: rr(-1, -.5), vz: rr(-.2, .4), s: rr(.045, .085), w: rr(-3, 3), l: 7, c: R() < .5 ? [1, .8, .86] : [1, .7, .78], fade: 4, sway: rr(.5, 1.2) });
        else if (f === 'snow') this.add(KIND.snow, x, y, z, { vx: rr(-.6, 0), vy: rr(-1.3, -.7), s: rr(.018, .045), l: 6, c: [.94, .97, 1], a: .9, fade: 4, sway: rr(.2, .6) });
        else if (f === 'ember') this.add(KIND.soft, x, rr(.1, 3), z, { vx: rr(.2, 1.2), vy: rr(.4, 1.4), s: rr(.025, .06), l: rr(2, 4), c: [1, .55, .2], add: 1, fade: 1, sway: rr(.4, 1) });
        else this.add(KIND.paper, x, y + 1, z, { vx: rr(-.3, .3), vy: rr(-1.1, -.6), s: rr(.04, .07), w: rr(-4, 4), l: 8, c: [[1, .84, .35], [.95, .95, .95], [.9, .3, .25]][R() * 3 | 0], fade: 4, sway: rr(.4, 1) }); }
      this.ft += dt; if (this.ft > .045) { this.ft = 0; for (const [x, y, z, s = 1, smoke] of this.fires) { if (smoke) { if (R() < .35) this.add(KIND.soft, x + rr(-.1, .1), y, z, { vx: rr(.05, .2), vy: rr(.5, .9), s: .14, s1: .7, l: 2.6, c: [.9, .9, .95], a: .22 }); continue; } this.add(KIND.flame, x + rr(-.14, .14) * s, y + .12 * s, z + rr(-.12, .12) * s, { vy: rr(.7, 1.5) * s, s: rr(.24, .4) * s, s1: .06, r: rr(-.25, .25), l: rr(.35, .6), add: .35 }); if (R() < .12) this.add(KIND.soft, x, y + .5 * s, z, { vx: rr(-.3, .6), vy: rr(1.4, 2.6), s: .035, l: 1.3, c: [1, .6, .2], add: 1 }); if (R() < .1) this.add(KIND.soft, x, y + .3, z, { s: 1.5 * s, s1: 1.7 * s, l: .4, c: [1, .5, .16], a: .3, add: 1 }); if (s > 2 && R() < .3) this.add(KIND.puff, x, y + 1.6, z, { vx: rr(.3, .9), vy: rr(1, 1.8), s: .4, s1: 1.8, l: 3, c: [.3, .24, .28], a: .4 }); } }
    }
    const P = this.p, A = this.A.array, B = this.B.array, C = this.C.array, D = this.D.array; let n = 0;
    for (let i = 0; i < P.length; i++) { const p = P[i]; p.t += dt; if (p.t >= p.l || p.y < -.4) continue; const e = Math.exp(-p.drag * dt); p.vx *= e; p.vz *= e; p.vy = p.vy * e - p.g * dt; p.x += (p.vx + (p.sway ? Math.sin(now * 1.7 + p.r) * p.sway : 0)) * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.w * dt; if (p.y < .03 && p.g) { p.y = .03; p.vy *= -.3; p.vx *= .6; p.vz *= .6; }
      P[n] = p; const k = p.t / p.l, s = p.s1 === null ? p.s : p.s + (p.s1 - p.s) * (1 - (1 - k) * (1 - k)), a = p.a * Math.min(1, (1 - k) * (p.fade > 1 ? p.fade : 1.6)) * (p.fade > 1 ? Math.min(1, p.t * 3) : 1), o = n * 4; A[o] = p.x; A[o + 1] = p.y; A[o + 2] = p.z; A[o + 3] = s; B[o] = p.vx; B[o + 1] = p.vy; B[o + 2] = p.vz; B[o + 3] = p.r; C[o] = p.c[0]; C[o + 1] = p.c[1]; C[o + 2] = p.c[2]; C[o + 3] = a; D[n * 2] = p.k; D[n * 2 + 1] = p.add; n++; }
    P.length = n; this.g.instanceCount = n; for (const a of [this.A, this.B, this.C, this.D]) { a.clearUpdateRanges(); a.addUpdateRange(0, n * a.itemSize); a.needsUpdate = true; }
    this.arcs = this.arcs.filter(a => (a.t += dt / a.l) < 1); this.arcs.forEach((a, i) => { this.AA.C.array.set(a.c, i * 3); this.AA.F.array.set(a.f, i * 3); this.AA.Q.array.set(a.q, i * 3); this.AA.G.array.set(a.g, i * 3); this.AA.T.array.set([a.t, a.a0, a.a1, a.r], i * 4); }); for (const k in this.AA) this.AA[k].needsUpdate = true; this.ag.instanceCount = this.arcs.length;
    for (const r of this.ribbons) r.draw(now); this.foeRibbon.draw(now);
  }
}
