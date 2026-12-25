// The fight itself: one hero against a crowd. Knows nothing about cameras or touch; it is told "cut this way".
import { Scene, Mesh, InstancedBufferAttribute, DynamicDrawUsage } from '../vendor/three/three.min.js';
import { Build } from './build.js';
import { CAST } from './body.js';
import { toon, line, cast, U, ROWS, boneTexture } from './toon.js';
import { solve, newPose, SIZE, K } from './rig.js';
import * as A from './anim.js';
import { STAGES, buildStage } from './stage.js';
import { Effects, KIND } from './fx.js';
import * as snd from './audio.js';
const { clamp, lerp, ease, out3 } = A, R = Math.random, rr = (a, b) => a + R() * (b - a), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const near = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));
const SPEAR = new Set(['ashigaru', 'guard', 'warlord', 'lion']), TWIN = new Set(['ronin', 'shogun']), BIG = { captain: 1.12, warlord: 1.3, ronin: 1.22, noble: 1.24, shogun: 1.32, lion: 1.3 };
export const REACH = 2.9;

/** One kind of character: a single mesh drawn many times. */
class Troop {
  constructor(name, scene, cap) {
    this.name = name; this.cap = cap; Build.lod = cap > 8 ? .7 : 1; const g = this.g = CAST[name](); Build.lod = 1; this.inst = new InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.look = new InstancedBufferAttribute(new Float32Array(cap * 4), 4); this.inst.usage = this.look.usage = DynamicDrawUsage; g.setAttribute('inst', this.inst); g.setAttribute('look', this.look); g.instanceCount = 0; this.n = 0; this.scene = scene;
    this.m = [[MATS.cast, -1], [MATS.toon, 2], [MATS.line, 3]].map(([m, o]) => { const x = new Mesh(g, m); x.frustumCulled = false; x.renderOrder = o; scene.add(x); return x; });
  }
  add(row, flash, gone, tint, face) { if (this.n >= this.cap) return; const i = this.n++ * 4; this.inst.array.set([row, flash, gone, 0], i); this.look.array.set([tint[0], tint[1], tint[2], face], i); }
  flush() { this.g.instanceCount = this.n; this.inst.needsUpdate = this.look.needsUpdate = true; this.m.forEach(m => { m.visible = this.n > 0; }); this.n = 0; }
  drop() { this.m.forEach(m => this.scene.remove(m)); this.g.dispose(); }
}
let MATS;
const WHITE = [1, 1, 1], tmp = newPose(), snap = newPose();

export class Battle {
  /** ui: { word, title, hud, boss, vibrate } callbacks. */
  constructor(ui) {
    this.ui = ui; this.scene = new Scene(); this.bones = boneTexture(); MATS ||= { toon: toon(true), line: line(true, 1.55), cast: cast(true) }; this.fx = new Effects(this.scene); this.troops = {}; this.cap = 34; this.stage = null; this.tip = { len: 1.2, r: new Float32Array(6), l: new Float32Array(6) }; this.foeTip = { len: 1.15, r: new Float32Array(6), l: new Float32Array(6) }; this.reset(); this.time = 0;
    this.cam = { x: 0, y: 3, z: 6, tx: 0, ty: 1.4, tz: -3, yaw: 0, fov: 48, kick: 0, shot: null };
  }
  reset() {
    Object.assign(this, { score: 0, ko: 0, stageKo: 0, combo: 0, comboT: 0, best: 0, foes: [], rage: 0, phase: 'title', t: 0, stop: 0, slow: 0, shake: 0, round: 0, done: 0, spawnT: 0, tokens: 0, boss: null, bossOut: false, cap2: false, twin: false, mirror: null, stick: { x: 0, z: 0 }, perfect: 0 });
    this.free = Array.from({ length: ROWS - 1 }, (_, i) => ROWS - 1 - i);
    this.hero = { x: 0, z: 3, vx: 0, vz: 0, yaw: 0, hp: 100, max: 100, pose: newPose(), cloth: new A.Cloth(), cut: null, cut2: null, lead: -1, ph: 0, hurt: 0, inv: 0, block: 0, chain: 0, chainT: 0, dash: 0, dx: 0, dz: 0, musou: 0, blink: 2, shout: 0, tw: 0, hx: 0, hz: 1 }; A.guard(this.hero.pose, 0);
  }
  load(i, quality) {
    if (this.stage) { this.scene.remove(this.stage.group); this.stage.dispose(); } this.fx.clear(); this.stage = buildStage(i % STAGES.length, quality); this.scene.add(this.stage.group); this.fx.air = this.stage.info.air; this.fx.fires = this.stage.fires; this.index = i % STAGES.length;
    const want = new Map([['hero', 1], ['captain', 3], [this.stage.info.boss, 1], ...new Set(this.stage.info.foes)].map(e => Array.isArray(e) ? e : [e, 64])); for (const k in this.troops) if (!want.has(k)) { this.troops[k].drop(); delete this.troops[k]; } for (const [k, n] of want) this.troops[k] ||= new Troop(k, this.scene, n);
    for (const f of this.foes) this.free.push(f.row); this.foes = []; this.boss = null; this.bossOut = this.cap2 = false; this.stageKo = 0; const h = this.hero; h.x = 0; h.z = 3; h.vx = h.vz = 0; h.yaw = 0; h.cut = h.cut2 = null; h.musou = 0; this.quota = 80 + this.index * 5 + this.round * 20; this.cam.yaw = 0;
  }
  /** Crowd standing about before the fight starts. */
  parade(n = 9) { for (let i = 0; i < n; i++) { const f = this.spawn(this.stage.info.foes[i % 4]); f.x = (i - (n - 1) / 2) * 1.5; f.z = -7.5 - (i % 2) * 1.6; f.st = 'wait'; } }
  begin() { this.phase = 'intro'; this.t = 0; for (const f of this.foes) f.st = 'run'; this.ui.title(this.stage.info.title, this.stage.info.name, this.round * STAGES.length + this.index + 1); snd.play('gong'); snd.music(true, 96 + Math.min(30, this.round * 8 + this.index * 4), this.index); }

  spawn(type, o = {}) {
    if (!this.free.length) return null; const lv = this.round * 5 + this.index, off = type === 'captain', boss = type === this.stage?.info.boss, side = R(), x = side < .2 ? -15 : side > .8 ? 15 : rr(-9, 9), z = side < .2 || side > .8 ? rr(-14, -4) : rr(-22, -18);
    const f = { type, row: this.free.pop(), x, z, y: 0, vx: 0, vz: 0, vy: 0, yaw: Math.PI, st: 'run', t: 0, ph: R(), hp: boss ? 42 + lv * 5 : off ? 13 + lv * 1.5 : type === 'standard' || type === 'sword' ? 1 + (lv > 5 ? 1 : 0) : 1, off, boss, s: (BIG[type] || 1) * rr(.97, 1.04), slot: rr(-1.35, 1.35), ring: rr(2.1, 4.6), pose: newPose(), flash: 0, gone: 0, tilt: 0, roll: 0, fk: 0, fx: 0, fz: 0, seed: R() * 9, wait: rr(1, 4), tint: off || boss ? WHITE : (v => [v, v * rr(.96, 1.02), v * rr(.94, 1.03)])(rr(.86, 1.06)), cloth: off || boss ? new A.Cloth() : null, spear: SPEAR.has(type), stun: 0, poise: 0, speed: rr(3.4, 4.6), ...o };
    f.max = f.hp; A.charge(f.pose, f.ph, 4, f.spear); this.foes.push(f); return f;
  }

  // ---------- the player's orders
  /** u: screen direction, x right, y up. src.u may keep sharpening for a few frames. */
  stroke(src, hand = 1) {
    const h = this.hero; if (this.phase === 'dead' || this.phase === 'over') return false; if (this.phase === 'title') return true;
    h.chain = h.chainT > 0 ? h.chain + 1 : 1; h.chainT = 1.15; const big = h.musou > 0 || h.chain % 5 === 0, one = this.twin || (hand < 0), c = { src, ux: src.u[0], uy: src.u[1], t: 0, b: -9, hand: this.twin ? hand : 1, two: one ? 0 : 1, big, hit: new Set(), n: 0, from: Float32Array.from(h.pose), l0: h.lead, l1: Math.abs(src.u[0]) > .45 ? (src.u[0] < 0 ? 1 : -1) : -Math.sign(h.lead) || 1, arc: false, dur: big ? .22 : .19 };
    h.cut = c; h.lead = c.l1; h.dash = 0; const q = this.aim(7.5); // step in when nobody is in reach
    if (q) { const d = Math.hypot(q.x - h.x, q.z - h.z); if (d > 1.9) { h.dash = .17; const v = Math.min(17, (d - 1.5) / .17); h.dx = (q.x - h.x) / d * v; h.dz = (q.z - h.z) / d * v; if (d > 3) this.fx.dust(h.x, h.z, 4, 1); } }
    snd.play(big ? 'heavy' : 'swish', 1); if (R() < .3 || big) { h.shout = .35; } return true;
  }
  aim(max) { const h = this.hero; let b = null, bd = max; for (const f of this.foes) { if (f.hp <= 0 || f.st === 'wait') continue; const d = Math.hypot(f.x - h.x, f.z - h.z), a = Math.abs(wrap(Math.atan2(-(f.x - h.x), -(f.z - h.z)) - this.cam.yaw)); if (a > 1.5) continue; const v = d + a * 1.2 - (f.boss || f.off ? .8 : 0); if (v < bd) { bd = v; b = f; } } return b; }
  /** 無雙: seconds of unstoppable blades. */
  musou() { const h = this.hero; if (this.rage < 1 || h.musou > 0 || !['fight', 'boss'].includes(this.phase)) return false; this.rage = 0; h.musou = 4.6; h.mt = 0; h.mn = 0; for (const f of this.foes) { const X = f.x - h.x, Z = f.z - h.z, d = Math.hypot(X, Z) || 1; if (f.hp > 0 && d < 5) { f.vx = X / d * (5.5 - d) * 5; f.vz = Z / d * (5.5 - d) * 5; if (f.st !== 'enter') { f.st = 'hit'; f.t = 0; } f.fk = 1; f.fx = X / d; f.fz = Z / d; } } h.inv = 5.2; this.cam.shot = { t: 0, l: .85, kind: 'hero' }; this.slow = .8; this.slowK = .06; h.shout = 1.2; this.ui.word('無雙', 0, { at: 'low', size: .24, col: '#ffdf6b', l: 1 }); snd.play('musou'); this.fx.shock(h.x, h.z, 6, [.6, .85, 1], .7); for (let i = 0; i < 26; i++) { const a = R() * 6.28; this.fx.add(KIND.streak, h.x + Math.cos(a) * .7, rr(0, .6), h.z + Math.sin(a) * .7, { vy: rr(4, 11), s: rr(.1, .24), l: rr(.4, .9), c: [.55, .82, 1], add: 1 }); } return true; }

  // ---------- blows
  kill(f, dx, dz, up, big) {
    f.hp = 0; f.st = 'air'; f.t = 0; f.vx = dx * rr(4.5, 7.5) * (big ? 1.35 : 1); f.vz = dz * rr(4.5, 7.5) * (big ? 1.35 : 1); f.vy = (up ? rr(7.5, 10) : rr(3, 5.2)) * (big ? 1.2 : 1); f.spin = rr(-7.5, -4); f.rollV = rr(-3, 3); f.bounced = 0; this.ko++; this.stageKo++;
    if (this.ko % 50 === 0) { this.ui.word(`${this.ko}人斬`, 0, { at: 'top', size: .13, col: '#ffdf6b', l: 1.6 }); snd.play('drum'); const h = this.hero; h.hp = Math.min(h.max, h.hp + 15); this.ui.heal(); }
  }
  /** Returns true if it landed. dx, dz: push; uy: vertical part of the cut. */
  strike(f, dx, dz, uy, big, c) {
    const h = this.hero, X = f.x, Y = f.y + 1.05 * f.s, Z = f.z; this.combo++; this.comboT = 2.6; this.best = Math.max(this.best, this.combo); this.rage = Math.min(1, this.rage + (h.musou > 0 ? 0 : f.boss || f.off ? .03 : .021)); f.flash = .85; f.fk = 1; f.fx = dx; f.fz = dz; this.fx.hit(X - dx * .1, Y, Z - dz * .1, dx, uy * .8, dz, big ? 1.7 : 1);
    const m = 1 + Math.min(5, this.combo / 20 | 0); f.hp -= big ? 2 : 1;
    if (f.hp <= 0) { const v = f.boss ? 5000 : f.off ? 1000 : 100; this.score += v * m; if (f.boss || f.off) this.fell(f, dx, dz); else this.kill(f, dx, dz, uy > .5, big); }
    else if (f.boss || f.off) { this.score += 50 * m; f.poise++; const guard = f.st === 'wind'; if (guard) { f.poise += 3; this.fx.clang(X, Y + .3, Z); snd.play('clang'); } f.vx += dx * (guard ? 5 : 2.2); f.vz += dz * (guard ? 5 : 2.2); if (f.poise >= (f.boss ? 10 : 6) && f.st !== 'down') { f.poise = 0; f.st = 'stun'; f.t = 0; f.stun = 1.5; if (guard) { this.ui.word('破防', f, { size: .11, col: '#fff', l: .8 }); } } else if (f.st !== 'stun' && f.st !== 'strike') { f.st = 'hit'; f.t = 0; } }
    else { f.st = 'hit'; f.t = 0; f.vx = dx * 5; f.vz = dz * 5; }
    this.ui.hud(); return true;
  }
  fell(f, dx, dz) { // an officer falls
    this.kill(f, dx, dz, true, false); f.spin = -4.2; f.vy = 6.5; this.slow = f.boss ? 1.5 : .7; this.slowK = f.boss ? .16 : .3; this.shake = Math.max(this.shake, f.boss ? .5 : .3); snd.play('fell'); this.fx.shock(f.x, f.z, f.boss ? 8 : 5); for (let i = 0; i < 24; i++) this.fx.add(KIND.petal, f.x, 1.2, f.z, { vx: rr(-5, 5), vy: rr(2, 8), vz: rr(-5, 5), g: 4, drag: 1.4, w: rr(-6, 6), s: rr(.06, .12), l: rr(1.2, 2.4), c: R() < .5 ? [1, .75, .82] : [1, .85, .4], fade: 3 });
    this.ui.word('敵將討取', 0, { at: 'top', size: .16, col: '#fff', l: 1.8 }); if (f.boss) { this.boss = null; this.cam.shot = { t: 0, l: 1.5, kind: 'fall', f }; for (const g of this.foes) if (g.hp > 0) { const a = Math.atan2(g.x - f.x, g.z - f.z); this.kill(g, Math.sin(a), Math.cos(a), false, false); } this.phase = 'clear'; this.t = 0; } this.ui.boss(this.boss); }
  hurt(f, dmg) {
    const h = this.hero; if (h.inv > 0 || h.hp <= 0 || !['fight', 'boss'].includes(this.phase)) return; const dx = h.x - f.x, dz = h.z - f.z, d = Math.hypot(dx, dz) || 1, X = h.x - dx / d * .5, Z = h.z - dz / d * .5;
    if (h.block > .5 || (h.cut && h.cut.t < .15 && !h.cut.auto)) { // blade meets blade
      this.fx.clang(X, 1.3, Z); snd.play('clang'); this.stop = .06; this.shake = Math.max(this.shake, .16); f.flash = .6; h.vx += dx / d * 2.5; h.vz += dz / d * 2.5; this.rage = Math.min(1, this.rage + .05); this.combo++; this.comboT = 2.6; this.ui.word(h.block > .5 ? '防禦' : '彈返', f, { size: .1, col: '#cfe6ff', l: .6 }); if (f.off || f.boss) { f.poise += 3; f.st = 'stun'; f.stun = f.boss ? .9 : 1.3; f.t = 0; } else { f.st = 'hit'; f.t = 0; f.vx = -dx / d * 5; f.vz = -dz / d * 5; } this.ui.hud(); return; }
    h.hp -= dmg; h.inv = .7; h.hurt = 1; h.hx = dx / d; h.hz = dz / d; h.vx = dx / d * (dmg > 8 ? 8 : 3.5); h.vz = dz / d * (dmg > 8 ? 8 : 3.5); this.combo = 0; this.shake = Math.max(this.shake, .1 + dmg * .012); snd.play('hurt'); this.fx.hit(X, 1.2, Z, dx / d, .3, dz / d, 1); this.ui.ouch(dmg); this.ui.hud();
    if (h.hp <= 0) { h.hp = 0; this.phase = 'dead'; this.t = 0; this.slow = 1.2; this.slowK = .2; h.cut = null; snd.music(false); snd.play('over'); this.ui.word('敗北', 0, { at: 'top', size: .24, col: '#ff6a4d', l: 2.4 }); this.ui.hud(); }
  }

  // ---------- one tick
  step(real, now) {
    this.time += real; this.real = real; let dt = real; if (this.stop > 0) { this.stop -= real; dt *= .04; } else if (this.slow > 0) { this.slow -= real; dt *= this.slowK || .3; }
    this.t += dt; const h = this.hero, P = this.phase, live = P === 'fight' || P === 'boss';
    this.comboT -= dt; if (this.comboT <= 0 && this.combo) { this.combo = 0; this.ui.hud(); }
    if (P === 'intro' && this.t > 2.3) { this.phase = 'fight'; this.t = 0; }
    if (live) this.waves(dt); if (P === 'clear' && this.t > 1.1 && !this.won) { this.won = 1; snd.play('win'); this.ui.word('勝利', 0, { at: 'top', size: .24, col: '#ffdf6b', l: 2.2 }); } if (P === 'clear' && this.t > 3.6) { this.won = 0; this.phase = 'next'; this.ui.next(); } if (P === 'dead' && this.t > 1.5) { this.phase = 'over'; this.ui.over(); }
    this.moveHero(dt, real, live); this.moveFoes(dt, live); this.camera(real); this.draw(dt); this.fx.step(dt, this.time, this.cam);
    this.shake *= Math.exp(-7 * real);
  }
  waves(dt) {
    const alive = this.foes.filter(f => f.hp > 0).length, lv = this.round * 5 + this.index, cap = Math.min(this.cap, 15 + lv * 3 + this.stageKo * .25); this.spawnT -= dt;
    if (!this.boss && !this.bossOut && this.stageKo >= this.quota) { this.bossOut = true; this.phase = 'boss'; const f = this.boss = this.spawn(this.stage.info.boss, { x: 0, z: -15, st: 'enter' }); this.cam.shot = { t: 0, l: 2.3, kind: 'boss', f }; this.hero.inv = Math.max(this.hero.inv, 2.6); this.ui.word(this.stage.info.bossName + '參上', 0, { at: 'low', size: .14, col: '#ff7a5a', l: 2 }); this.ui.boss(f); snd.play('boss'); return; }
    if (!this.cap2 && this.stageKo >= this.quota * .45) { this.cap2 = true; const n = 1 + (lv > 3 ? 1 : 0); for (let i = 0; i < n; i++) this.spawn('captain', { x: n > 1 ? (i ? 4 : -4) : 0, z: -18 }); this.ui.word('敵將出陣', 0, { at: 'top', size: .14, col: '#ffb38a', l: 1.5 }); snd.play('drum'); }
    const max = this.bossOut ? Math.min(cap, 13) : cap; if (this.spawnT <= 0 && alive < max) { const n = Math.min(max - alive, 5); for (let i = 0; i < n; i++) this.spawn(this.stage.info.foes[R() * 4 | 0]); this.spawnT = .9; }
  }

  moveHero(dt, real, live) {
    const h = this.hero, t = this.time; h.inv -= dt; h.chainT -= dt; h.hurt = Math.max(0, h.hurt - dt * 3.2); h.shout -= dt; h.blink -= dt; if (h.blink < -.11) h.blink = rr(1.5, 4.5); let wx = 0, wz = 0, face = this.cam.yaw; const S = this.stick, push = Math.hypot(S.x, S.z), q = this.aim(30);
    if (live || this.phase === 'intro') {
      if (q) { face = Math.atan2(-(q.x - h.x), -(q.z - h.z)); const d = Math.hypot(q.x - h.x, q.z - h.z); if (!push && live && d > (q.boss || q.off ? 2.3 : 2.1) && !h.cut) { const v = clamp((d - 1.6) * 3, 1.2, 5.4); wx = (q.x - h.x) / d * v; wz = (q.z - h.z) / d * v; } }
      if (push > .1) { const c = Math.cos(this.cam.yaw), s = Math.sin(this.cam.yaw); wx = (S.x * c + S.z * s) * 5.8; wz = (-S.x * s + S.z * c) * 5.8; if (!h.cut && S.z < .3) face = Math.atan2(-wx, -wz); }
    }
    if (h.musou > 0 && this.cam.shot?.kind !== 'hero') { // storm of cuts through the crowd
      h.musou -= dt; h.mt -= dt; if (q) { const d = Math.hypot(q.x - h.x, q.z - h.z) || 1, v = Math.min(9, d * 5); wx = (q.x - h.x) / d * v * (d > 1.4 ? 1 : 0); wz = (q.z - h.z) / d * v * (d > 1.4 ? 1 : 0); }
      if (h.mt <= 0 && (!h.cut || h.cut.auto || h.cut.t > .15)) { h.mt = .15; const D = [[-1, .25], [1, -.2], [-.6, -.8], [.7, .7], [1, 0], [-.8, .6], [0, -1], [-1, -.1]][h.mn++ % 8], l = Math.hypot(...D); if (h.musou > .3) { this.stroke({ u: [D[0] / l, D[1] / l] }, h.mn % 2 ? 1 : -1); h.cut.auto = true; h.dash = 0; } }
      if (h.musou <= 0) { this.blast(); }
    }
    if (h.dash > 0) { h.dash -= dt; wx = h.dx; wz = h.dz; h.vx = wx; h.vz = wz; }
    const k = h.hurt > .4 ? 3 : h.cut && h.dash <= 0 && h.musou <= 0 ? 12 : 9; h.vx = near(h.vx, wx, k, dt); h.vz = near(h.vz, wz, k, dt); h.x = clamp(h.x + h.vx * dt, -10.5, 10.5); h.z = clamp(h.z + h.vz * dt, -13.5, 5.5);
    face = this.cam.yaw + clamp(wrap(face - this.cam.yaw), -1.15, 1.15); const y0 = h.yaw; if (this.phase === 'title') h.yaw = Math.PI + .1; else h.yaw += wrap(face - h.yaw) * (1 - Math.exp(-(h.cut ? 5 : 8) * dt));
    const v = Math.hypot(h.vx, h.vz), c = Math.cos(h.yaw), s = Math.sin(h.yaw), sx = h.vx * c - h.vz * s, sz = h.vx * s + h.vz * c, p = tmp; h.v = v;
    // pose: stance → steps → cut → flinch
    const M = this.mirror; if (this.phase === 'dead' || this.phase === 'over') { A.kneel(p, t); } else if (this.phase === 'clear' && this.t > .9 || this.phase === 'next') A.triumph(p, this.t - .9); else if (this.phase === 'title') A.swagger(p, t);
    else { A.guard(p, t, M, this.twin); const g = clamp((v - .35) / 1.2, 0, 1); if (g > 0 && !(h.cut && h.dash > 0)) { h.ph = (h.ph + dt / lerp(.95, .56, clamp((v - 1.6) / 3, 0, 1))) % 1; const w = A.gait(p, h.ph, v, sx, sz, g), r = clamp((v - 2.8) / 1.6, 0, 1); if (r && !h.cut) A.runArms(p, w.tw, r * (sz < 0 ? 1 : 0), this.twin); if (w.run > .8 && (h.ph % .5) < dt * 1.9) this.fx.dust(h.x, h.z, 2, .7); } }
    if (h.cut) this.swing(h.cut, p, dt); else mixTo(h.pose, p, 1 - Math.exp(-dt * (this.phase === 'title' ? 60 : 16)));
    if (h.cut) h.pose.set(p); if (h.hurt > 0) { tmp.set(h.pose); A.flinch(tmp, h.hurt * .8, h.hx * c - h.hz * s, h.hx * s + h.hz * c); }
    const tw = h.pose[K.hyaw] + h.pose[K.syaw]; h.cloth.step(Math.min(dt, .033), t, -sz, sx, (h.yaw - y0) / Math.max(.004, dt) * .3 + clamp((tw - h.tw) / Math.max(.004, dt), -16, 16) * .42, this.stage.info.id === 'kabuki' ? .5 : 1.2); h.tw = tw;
    this.tip.len = 1.2; solve(this.bones, 0, h.hurt > 0 ? tmp : h.pose, { x: h.x, y: 0, z: h.z, yaw: h.yaw, one: !this.twin }, h.cloth, this.tip); const hot = h.cut ? clamp((h.cut.t - .035) * 60, 0, 1) * clamp(1 - (h.cut.t - .05) / .26, 0, 1) : 0; this.fx.ribbons[0].push(this.tip.r, this.time, h.cut && h.cut.hand > 0 ? hot : 0); if (this.twin) this.fx.ribbons[1].push(this.tip.l, this.time, h.cut && h.cut.hand < 0 ? hot : 0);
    if (h.musou > 0 && R() < .7) this.fx.add(KIND.streak, h.x + rr(-.5, .5), rr(.1, .8), h.z + rr(-.5, .5), { vy: rr(2, 6), s: rr(.08, .18), l: .5, c: [this.fx.glow.x, this.fx.glow.y, this.fx.glow.z], add: 1 });
    this.troops.hero?.add(0, h.hurt > .7 ? .5 : 0, 0, h.musou > 0 ? [1.12, 1.12, 1.18] : WHITE, h.shout > 0 || h.hurt > .3 ? 2 : h.blink < 0 ? 1 : 0);
  }
  swing(c, p, dt) {
    const h = this.hero; c.t += dt; const u = c.src.u; if (c.t < .075 && u) { c.ux = near(c.ux, u[0], 50, dt); c.uy = near(c.uy, u[1], 50, dt); const l = Math.hypot(c.ux, c.uy) || 1; c.ux /= l; c.uy /= l; }
    const q = c.t / c.dur, [a, b] = A.arc(q), lead = lerp(c.l0, c.l1, ease(c.t / .15)), hold = c.t - c.dur; h.lead = lead; A.mix(p, p, 1);
    if (c.t < c.dur + .36) { snap.set(p); const breathe = Math.max(0, hold) * .35; A.cut(p, c.ux, c.uy, a + breathe * .3, b + breathe, lead, { hand: c.hand, two: c.two, twin: this.twin }); if (c.t < .05) { const k = ease(c.t / .05), z = tmpB; z.set(c.from); A.mix(z, p, k); p.set(z); } if (hold > .1) A.mix(p, snap, ease((hold - .1) / .26)); } else { h.cut = null; h.lead = c.l1; return; }
    const b0 = c.b; c.b = b; if (!c.arc && b > -1.5) { c.arc = true; const r = (c.big ? 3.5 : 2.6) + (Math.abs(c.uy) > .8 ? .3 : 0), s = Math.sin(h.yaw), k = Math.cos(h.yaw), F = [-s, 0, -k], Q = [k * c.ux, c.uy, -s * c.ux]; this.fx.arc([h.x + F[0] * .2, 1.12 + (c.uy < -.6 ? .22 : 0), h.z + F[2] * .2], F, Q, -1.55, c.uy < -.7 ? 1.0 : 1.55, r, c.big ? .42 : .32); if (c.big) this.fx.arc([h.x + F[0] * .5, 1.12, h.z + F[2] * .5], F, Q, -1.4, 1.4, r * 1.25, .5, [1, .72, .3]); }
    // whoever the blade passes between the last frame and this one
    const R0 = REACH + (c.big ? 1.3 : 0) + Math.max(0, Math.abs(c.uy) - .6) * 1.6, half = (.42 + 1.55 * Math.abs(c.ux) ** 1.2) * (c.big ? 1.25 : 1), s = Math.sin(h.yaw), k = Math.cos(h.yaw); let n = 0;
    if (q < 1.05) for (const f of this.foes) { if (f.hp <= 0 && !(f.st === 'air' && f.t > .12 && f.t < 1 && !f.again) || c.hit.has(f) || f.st === 'wait') continue; const X = f.x - h.x, Z = f.z - h.z, d = Math.hypot(X, Z); if (d > R0 + (f.boss ? .4 : 0)) continue; const th = Math.atan2(X * k - Z * s, -(X * s + Z * k)); if (Math.abs(th) > half && d > .9) continue; const at = Math.abs(c.ux) > .3 ? clamp(th * Math.sign(c.ux) / (.35 + .65 * Math.abs(c.ux)), -1.5, 1.4) : -.1; if (b < at || (b0 >= at && b0 > -9 && c.hit.has(f))) continue;
      c.hit.add(f); const side = k * c.ux, sz = -s * c.ux; let dx = X / (d || 1) * .75 + side * .75, dz = Z / (d || 1) * .75 + sz * .75; const l = Math.hypot(dx, dz) || 1; dx /= l; dz /= l; if (f.hp <= 0) { f.again = 1; f.vy = Math.max(f.vy, 5); f.flash = 1; f.vx = dx * 5; f.vz = dz * 5; this.fx.hit(f.x, f.y + 1, f.z, dx, c.uy, dz, .7); this.combo++; this.comboT = 2.6; this.score += 30; n++; continue; } this.strike(f, dx, dz, c.uy, c.big, c); n++; }
    if (n) { c.n += n; this.stop = Math.max(this.stop, h.musou > 0 ? .012 : Math.min(.085, .03 + n * .012 + (c.big ? .02 : 0))); this.shake = Math.max(this.shake, .05 + n * .02 + (c.big ? .1 : 0)); this.cam.kick = Math.max(this.cam.kick, c.big ? 1 : .4); snd.play('cut', Math.min(1, .6 + n * .1)); this.ui.vibrate(); if (c.n >= 5 && !c.said) { c.said = 1; this.ui.word(c.n >= 9 ? '千人斬' : '一閃', 0, { at: 'top', size: .12, col: '#ffdf6b', l: .9 }); } }
    if (c.big && c.uy < -.55 && !c.slam && q > .72) { c.slam = 1; const X = h.x - s * 1.8, Z = h.z - k * 1.8; this.fx.shock(X, Z, 3.6); this.fx.dust(X, Z, 12, 1.6); this.shake = Math.max(this.shake, .32); snd.play('slam'); }
    if (c.uy < -.7 && !c.big && !c.spark && q > .8) { c.spark = 1; this.fx.dust(h.x - s * 1.7, h.z - k * 1.7, 4, .8); }
  }
  /** Last blow of 無雙. */
  blast() { const h = this.hero; this.fx.shock(h.x, h.z, 11, [.6, .85, 1], .7); this.fx.shock(h.x, h.z, 7, [1, .85, .4], .6); this.fx.dust(h.x, h.z, 24, 2.2); this.shake = .7; this.stop = .12; snd.play('slam'); snd.play('fell'); for (const f of this.foes) { if (f.hp <= 0) continue; const X = f.x - h.x, Z = f.z - h.z, d = Math.hypot(X, Z) || 1; if (d < 8.5) { f.hp -= f.boss || f.off ? 3 : 0; this.strike(f, X / d, Z / d, .8, true); } } h.inv = .6; this.stroke({ u: [-.8, .6] }); }

  moveFoes(dt, live) {
    const h = this.hero, t = this.time, L = this.foes, lv = this.round * 5 + this.index; let busy = 0; for (const f of L) if (f.hp > 0 && (f.st === 'wind' || f.st === 'strike')) busy++;
    const seats = 2 + Math.min(4, lv / 2 | 0);
    for (let i = 0; i < L.length; i++) { const f = L[i]; if (f.hp <= 0 || f.st === 'air') continue; for (let j = i + 1; j < L.length; j++) { const g = L[j]; if (g.hp <= 0) continue; const X = f.x - g.x, Z = f.z - g.z, d2 = X * X + Z * Z, r = (f.boss || g.boss ? 1.25 : .82); if (d2 < r * r && d2 > 1e-5) { const d = Math.sqrt(d2), k = (r - d) / d * .5; f.x += X * k * .5; f.z += Z * k * .5; g.x -= X * k * .5; g.z -= Z * k * .5; } } const X = f.x - h.x, Z = f.z - h.z, d = Math.hypot(X, Z), r = f.boss ? 1.3 : 1.0; if (d < r && d > .01) { f.x += X / d * (r - d); f.z += Z / d * (r - d); } }
    for (const f of L) {
      f.t += dt; f.flash = Math.max(0, f.flash - this.real * 9); f.fk = Math.max(0, f.fk - dt * 3.4); f.wait -= dt; const X = h.x - f.x, Z = h.z - f.z, d = Math.hypot(X, Z) || 1, big = f.boss || f.off, p = tmp; let k = 13, y = 0, want = Math.atan2(-X, -Z), sp = 0, at = f.at ||= { x: 0, y: 0, z: 0, yaw: 0, tilt: 0, roll: 0, s: 1 };
      const y0 = f.yaw;
      if (f.st === 'air') {
        f.vy -= 17 * dt; f.y += f.vy * dt; f.x += f.vx * dt; f.z += f.vz * dt; f.tilt += (f.spin || -5) * dt * (f.y > .15 ? 1 : .2); f.roll += f.rollV * dt; A.tumble(p, t, f.seed); k = 18;
        if (f.y <= 0 && f.vy < 0) { f.y = 0; if (!f.bounced) { f.bounced = 1; f.vy = Math.min(3.4, -f.vy * .34); f.vx *= .5; f.vz *= .5; this.fx.dust(f.x, f.z, 5, 1); if (big) this.shake = Math.max(this.shake, .2); } else { f.st = 'down'; f.t = 0; f.tilt0 = f.tilt; const n = Math.round((f.tilt + Math.PI / 2) / (Math.PI * 2)); f.tilt1 = -Math.PI / 2 + n * Math.PI * 2; } } y = f.y; if (f.tilt < -.8) y -= .5 * clamp((-f.tilt - .8), 0, 1) * clamp(1 - f.y * .6, 0, 1); want = f.yaw;
      } else if (f.st === 'down') { const e = ease(f.t / .16); f.tilt = lerp(f.tilt0, f.tilt1, e); f.roll = near(f.roll, 0, 12, dt); f.x += f.vx * dt; f.z += f.vz * dt; f.vx *= Math.exp(-6 * dt); f.vz *= Math.exp(-6 * dt); y = lerp(-.5, -.8, e); A.lying(p, f.seed); want = f.yaw; f.gone = clamp((f.t - (big ? 1.1 : .35)) / .7, 0, 1); }
      else {
        f.vx *= Math.exp(-6 * dt); f.vz *= Math.exp(-6 * dt); let mx = 0, mz = 0; const scared = h.musou > 0;
        if (f.st === 'wait') { if (f.spear) A.spearGuard(p, t, f.seed); else A.swordGuard(p, t, f.seed); }
        else if (f.st === 'enter') { const v = f.t < 1.1 ? 0 : 2.4; mz = f.z < -9.5 && f.t > 1.1 ? v : 0; if (f.t > 2.3) f.st = 'run'; if (f.t < 1.1) A.triumph(p, f.t); else this.foeGuard(f, p, t); }
        else if (f.st === 'hit') { this.foeGuard(f, p, t); if (f.t > (big ? .22 : .4)) { f.st = 'run'; f.wait = rr(.3, 1); } }
        else if (f.st === 'stun') { A.kneel(p, t); k = 9; f.stun -= dt; if (R() < dt * 9) this.fx.add(KIND.star, f.x + rr(-.4, .4), 1.9 * f.s, f.z + rr(-.3, .3), { s: .14, s1: .05, l: .4, c: [1, .9, .4], add: .7, vy: .4 }); if (f.stun <= 0) { f.st = 'run'; f.wait = .5; } }
        else if (f.st === 'wind') { const L2 = f.wl, w = clamp(f.t / L2, 0, 1); if (f.spear) A.thrust(p, t, f.seed, out3(w * 1.6), 0); else { A.cut(p, f.cx, f.cy, -1.55, -1.95 - .15 * Math.sin(t * 30) * w, lerp(1, -1, ease(w * 2)), { two: f.two }); } k = 12; if (d > 2.2 * f.s && f.t < L2 * .8) { mx = X / d * 1.4; mz = Z / d * 1.4; } if (big && !f.glint && w > .45) { f.glint = 1; this.fx.add(KIND.star, f.x - Math.sin(f.yaw) * .3, 2.1 * f.s, f.z - Math.cos(f.yaw) * .3, { s: .3, s1: 1.7, l: .32, c: [1, .35, .2], add: .9 }); snd.play('warn'); } if (f.t > L2) { f.st = 'strike'; f.t = 0; f.did = 0; if (big) snd.play('swish', .8); } }
        else if (f.st === 'strike') { const sl = big ? .24 : .2, q = clamp(f.t / sl, 0, 1), [a, b] = A.arc(q); if (f.spear) A.thrust(p, t, f.seed, 1 - q, out3(q)); else A.cut(p, f.cx, f.cy, a, b, lerp(-1, 1, ease(q * 1.4)), { two: f.two }); k = 60; if (d > 1.4 * f.s && f.t < sl) { const v = big ? 6 : 3; mx = X / d * v; mz = Z / d * v; } if (big && f.boss && !f.did && q > .25 && !f.arcd) { f.arcd = 1; const s = Math.sin(f.yaw), c = Math.cos(f.yaw); if (!f.spear) this.fx.arc([f.x, 1.3 * f.s, f.z], [-s, 0, -c], [c * f.cx, f.cy, -s * f.cx], -1.5, 1.4, 2.7 * f.s, .32, [1, .36, .2]); else this.fx.add(KIND.streak, f.x - s * 1.6, 1.3 * f.s, f.z - c * 1.6, { vx: -s * 9, vz: -c * 9, s: .5, l: .2, c: [1, .4, .2], add: .9 }); } if (!f.did && q > .5) { f.did = 1; if (d < (f.spear ? 2.7 : 2.25) * (big ? f.s * 1.08 : 1)) this.hurt(f, f.boss ? 14 + lv * 1.2 : f.off ? 10 + lv : 4 + lv * .6); } if (f.st === 'strike' && f.t > sl + (big ? .4 : .3)) { f.arcd = 0; if (big && f.combo > 0) { f.combo--; this.wind(f, .3); } else { f.st = 'run'; f.wait = big ? rr(.7, 1.5) : rr(1.4, 3.6); } } }
        else { // move to a place in the ring round the hero, wait for a turn
          const a = f.slot + Math.sin(t * .25 + f.seed) * .35, r = scared && !big ? f.ring + 1.6 : big ? 2.2 : f.wait < 0 && busy < seats ? 1.9 : f.ring, tx = h.x + Math.sin(a) * r, tz = h.z - Math.cos(a) * r, ex = tx - f.x, ez = tz - f.z, e = Math.hypot(ex, ez), far = d > 6; if (e > .35) { const v = Math.min(far ? f.speed : 1.9, e * 2.4); mx = ex / e * v; mz = ez / e * v; }
          if (live && f.wait < 0 && d < (f.spear ? 2.7 : 2.3) * (big ? 1.25 : 1) && (big || busy < seats)) { busy++; this.wind(f, big ? rr(.62, .82) : rr(.5, .7)); if (big) f.combo = f.boss ? (R() * (1 + lv * .25) + .5) | 0 : 0; }
          f.v = near(f.v || 0, Math.hypot(mx, mz), 8, dt); if (f.v > 2.6) { want = Math.atan2(-mx, -mz); f.ph = (f.ph + dt / .6) % 1; A.charge(p, f.ph, f.v, f.spear, t); } else { this.foeGuard(f, p, t); }
        }
        if (this.phase === 'dead' || this.phase === 'over') { if (f.st !== 'air') { mx = mz = 0; if (big || (f.seed * 10 | 0) % 2) { A.triumph(p, this.t - f.seed * .1); p[K.handR + 1] += Math.abs(Math.sin(t * 6 + f.seed)) * .07; } } }
        const V = Math.hypot(mx, mz); f.x += (mx + f.vx) * dt; f.z += (mz + f.vz) * dt; if (V > .3 && f.v <= 2.6 && f.st !== 'strike') { const c = Math.cos(f.yaw), s = Math.sin(f.yaw); f.ph = (f.ph + dt / .85) % 1; A.gait(p, f.ph, V, mx * c - mz * s, mx * s + mz * c, clamp(V / 1.1, 0, 1)); }
        if (f.fk > 0) { const c = Math.cos(f.yaw), s = Math.sin(f.yaw); A.flinch(p, f.fk * (big ? .5 : 1), f.fx * c - f.fz * s, f.fx * s + f.fz * c); k = 26; }
        f.x = clamp(f.x, -17, 17); f.z = clamp(f.z, -26, 9);
      }
      mixTo(f.pose, p, 1 - Math.exp(-k * dt)); f.yaw += wrap(want - f.yaw) * (1 - Math.exp(-(f.st === 'strike' ? 2 : 7) * dt)); at.x = f.x; at.y = y * f.s; at.z = f.z; at.yaw = f.yaw; at.tilt = f.tilt; at.roll = f.roll; at.s = f.s;
      if (f.cloth) f.cloth.step(Math.min(dt, .033), t, f.v || 0, 0, (f.yaw - y0) / Math.max(.004, dt) * .3, 1); solve(this.bones, f.row, f.pose, at, f.cloth, f.boss ? this.foeTip : null); if (f.boss) { this.foeTip.len = f.spear ? 1.75 : 1.3; this.fx.foeRibbon.push(this.foeTip.r, this.time, f.st === 'strike' ? 1 : 0); }
      if (f.boss || Math.hypot(f.x - this.cam.x, f.z - this.cam.z) > (this.cam.shot ? 1.7 : 1.1)) this.troops[f.type]?.add(f.row, f.flash * .85, f.gone, f.boss && f.st === 'wind' ? [1.25, .9, .85] : f.tint, 0);
    }
    this.foes = L.filter(f => { if (f.gone >= 1) { this.free.push(f.row); return false; } return true; });
  }
  foeGuard(f, p, t) { if (f.spear) A.spearGuard(p, t, f.seed); else if (TWIN.has(f.type)) A.guard(p, t + f.seed, null, true); else A.swordGuard(p, t, f.seed); }
  wind(f, l) { f.st = 'wind'; f.t = 0; f.wl = l; f.glint = 0; f.did = 0; f.arcd = 0; const D = [[-.7, -.7], [0, -1], [.7, -.7], [-1, 0], [1, 0]][R() * 5 | 0]; f.cx = D[0]; f.cy = D[1]; f.two = TWIN.has(f.type) ? 0 : 1; }

  camera(dt) {
    const h = this.hero, c = this.cam, asp = this.aspect || 1.5, tall = asp < 1; let fov = tall ? 64 : 48, D = tall ? 6.6 : 5.7, H = tall ? 3.7 : 3.05; c.kick = Math.max(0, c.kick - dt * 3.4);
    const q = this.boss || this.aim(12), want = q && this.phase !== 'title' ? clamp(wrap(Math.atan2(-(q.x - h.x), -(q.z - h.z))), -.6, .6) : clamp(-h.x * .03, -.3, .3); c.yaw += (want - c.yaw) * (1 - Math.exp(-1.1 * dt)); const s = Math.sin(c.yaw), k = Math.cos(c.yaw);
    let gx = h.x + s * D + k * .35, gy = H, gz = h.z + k * D - s * .35, lx = h.x - s * 3.4, ly = 1.25, lz = h.z - k * 3.4, rate = 7; const S = c.shot;
    if (this.boss && !S) { gx += s * .8; gz += k * .8; gy += .25; }
    if (this.phase === 'title') { const a = .3 + Math.sin(this.time * .16) * .12, r = tall ? 4.6 : 3.7; lx = h.x + (tall ? 0 : -.95 * Math.cos(a)); lz = h.z + (tall ? 0 : .95 * Math.sin(a)); gx = lx + Math.sin(a) * r; gz = lz + Math.cos(a) * r; ly = tall ? .72 : 1.12; gy = 1.32; fov = tall ? 52 : 40; rate = 3; if (c.first !== 1) { rate = 1e3; c.first = 1; } }
    else if (this.phase === 'intro') { c.first = 0; const e = ease(this.t / 2.1), o = this.introAt ||= 0; gx = lerp(5.5, gx, e); gy = lerp(7.5, gy, e); gz = lerp(-9, gz, e); lx = lerp(-1, lx, e); ly = lerp(4.6, ly, e); lz = lerp(-30, lz, e); rate = 1e3; }
    else c.first = 0;
    if (S) { S.t += dt; const e = S.t / S.l; rate = 14; if (S.kind === 'hero') { const a = h.yaw + Math.PI - .5 + e * .5; gx = h.x + Math.sin(a) * 2.5; gz = h.z + Math.cos(a) * 2.5; gy = .75 + e * .3; lx = h.x; lz = h.z; ly = 1.25; fov = 46; } else if (S.kind === 'boss') { const f = S.f, a = Math.PI * 0 + .35 - e * .5, r = 4.4 - e * .9; gx = f.x + Math.sin(a) * r; gz = f.z + Math.cos(a) * r; gy = .7 + e * .5; lx = f.x; lz = f.z; ly = 1.6; fov = 44; } else { const f = S.f, a = this.cam.yaw + .9; gx = (f.x + h.x) / 2 + Math.sin(a) * 5; gz = (f.z + h.z) / 2 + Math.cos(a) * 5; gy = 1.1; lx = f.x; lz = f.z; ly = 1.3; fov = 46; } if (S.t >= S.l) c.shot = null; }
    if (S && S.t - dt <= 0) rate = 1e3; const r = 1 - Math.exp(-rate * dt); c.x += (gx - c.x) * r; c.y += (gy - c.y) * r; c.z += (gz - c.z) * r; c.tx += (lx - c.tx) * r; c.ty += (ly - c.ty) * r; c.tz += (lz - c.tz) * r; c.fov += (fov - c.kick * 3.2 + (h.musou > 0 ? 5 : 0) - c.fov) * Math.min(1, dt * 10);
  }
  aimCamera(cam) { const c = this.cam, t = this.time * 47, s = this.shake * .3; cam.position.set(c.x + Math.sin(t) * s, Math.max(.35, c.y + Math.sin(t * 1.31) * s), c.z + Math.sin(t * .83) * s * .5); cam.lookAt(c.tx + Math.sin(t * .9) * s * .5, c.ty, c.tz); if (Math.abs(cam.fov - c.fov) > .01) { cam.fov = c.fov; cam.updateProjectionMatrix(); } U.px.value = 2 * Math.tan(c.fov * Math.PI / 360) / 900; }
  draw() { for (const k in this.troops) this.troops[k].flush(); U.bones.value.needsUpdate = true; U.time.value = this.time; }
}
const tmpB = new Float32Array(SIZE);
const mixTo = (a, b, k) => { for (let i = 0; i < SIZE; i++) a[i] += (b[i] - a[i]) * k; };
