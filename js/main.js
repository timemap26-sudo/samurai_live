import { drawFighter, drawDummy, drawPoster, shuriken, INK } from './art.js';
import { Sword, STYLES } from './sword.js';
import { drawScene, mount, SCENES } from './scene.js';
import { Blade } from './blade.js';
import * as cam from './tracker.js';
import * as snd from './audio.js';
import { fx, tick as fxTick, clearFx, ink, sparks, flash, word, smoke, slice, drawSmoke, drawPetals, drawHalves, drawTop } from './fx.js';

const $ = id => document.getElementById(id), cv = $('stage'), c = cv.getContext('2d', { alpha: false });
const R = Math.random, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t;
const store = { get: (k, d) => { try { return localStorage.getItem('sl.' + k) ?? d; } catch { return d; } }, set: (k, v) => { try { localStorage.setItem('sl.' + k, v); } catch {} } };
const DEBUG = new URLSearchParams(location.search).has('debug');

let W = 0, H = 0, M = 0, D = 1, pipRight = store.get('pip') === 'r', scene = 'menu', mode = 'touch', style = STYLES[store.get('blade', 'ao')] ? store.get('blade', 'ao') : 'ao', wake, posterAt = 0;
let swords = [new Sword(), new Sword()], blades = [new Blade(0), new Blade(1)], pointer = null, view = null, fps = 60;
let G; // current game

function resize() {
  W = innerWidth; H = innerHeight; M = Math.min(W, H);
  const d = D = Math.min(devicePixelRatio || 1, 1.5); cv.width = Math.round(W * d); cv.height = Math.round(H * d); c.setTransform(d, 0, 0, d, 0, 0);
  posterAt = 0;
}
addEventListener('resize', resize); resize();
const go = s => { scene = s; document.body.dataset.scene = s; posterAt = 0; };

// ---------- game
const newGame = () => ({ phase: 'ready', t: 0, wave: 0, foes: [], stars: [], left: 0, spawnIn: 0, lives: 5, score: 0, kills: 0, combo: 0, comboT: 0, maxCombo: 0, slow: 0, stop: 0, shake: 0, hurt: 0, seenHand: false, sinceHand: 0, dummy: { x: .5, born: 0, cut: false }, cutAt: 0, swing: 0, swingN: 0 });
const FOES = {
  ninja: { hp: 1, time: 3.1, pts: 100, size: .94 }, ronin: { hp: 1, time: 3.9, pts: 120, size: 1 },
  samurai: { hp: 2, time: 4.6, pts: 250, size: 1.04 }, shogun: { hp: 6, time: 5, pts: 1500, size: 1.08 },
};
const NUM = ['', '一', '二', '三', '四', '五', '六', '七', '八', '九', '十'];
const kanji = n => n <= 10 ? NUM[n] : n < 20 ? '十' + NUM[n - 10] : n < 100 ? NUM[n / 10 | 0] + '十' + NUM[n % 10] : String(n);

function startWave() {
  G.wave++; G.phase = 'wave'; G.t = 0; const boss = G.wave % 3 === 0;
  G.queue = []; const n = boss ? 2 + (G.wave / 3 | 0) : 4 + G.wave * 2;
  for (let i = 0; i < n; i++) { const r = R(); G.queue.push(G.wave >= 2 && r < Math.min(.36, .1 + G.wave * .05) ? 'samurai' : r < .68 ? 'ninja' : 'ronin'); }
  if (boss) G.queue.push('shogun');
  G.spawnIn = 1.9; $('wave').textContent = boss ? '將軍' : `第${kanji(G.wave)}波`;
  word(boss ? '將軍現身' : `第${kanji(G.wave)}波`, W / 2, H * .42, M * .17, boss ? '#ff6a4d' : '#fff', 1.7);
  snd.play('drum'); snd.music(true, Math.min(134, 88 + G.wave * 6)); setHint('');
}

function spawn(type) {
  const T = FOES[type]; let x = .5, best = -1;
  for (let i = 0; i < 8; i++) { const q = .14 + R() * .72, d = Math.min(1, ...G.foes.map(f => Math.abs(f.x - q))); if (d > best) { best = d; x = q; } }
  if (type === 'shogun') x = .5;
  const sp = Math.min(1.7, 1 + G.wave * .06), f = { type, x, p: 0, hp: T.hp, max: T.hp, st: 'come', t: 0, t0: 0, time: T.time / sp * (.9 + R() * .25), wind: Math.max(.6, 1.15 - G.wave * .05), born: G.t, cool: 0, hit: 0, ph: R() * 6, back: 0, thrower: type === 'ninja' && R() < .3 + G.wave * .04, threw: false };
  G.foes.push(f); const b = box(f); smoke(b.x, b.y, b.h * .16);
}

/** Screen geometry of a foe: feet, height, body capsule. */
function box(f) {
  const e = f.p * f.p * .35 + f.p * .65, near = Math.min(H * .86, W * 1.02) * FOES[f.type].size;
  const h = lerp(near * .34, near, e), y = lerp(H * .66, H * (f.type === 'shogun' ? 1.13 : H > W ? .92 : .96), e), sw = Math.sin(f.t0 * 1.3 + f.ph) * .02 * W * (f.st === 'come' ? 1 : .2);
  return { x: (.5 + (clamp(f.x, .08, .92) - .5) * lerp(.8, 1, e)) * W + sw, y, h, s: h / 660, r: h * .125, top: y - h * .9, bot: y - h * .34 };
}
const dummyBox = () => { const h = Math.min(H * .78, W * .9), port = H > W; let x = .5 * W, y = H * .98;
  if (scene === 'over') { x = port ? W * .5 : W * .77; y = port ? H * .46 : H * .97; } const k = scene === 'over' && port ? Math.min(h, H * .4) : h; return { x, y, h: k, s: k / 690, r: k * .13, top: y - k * .92, bot: y - k * .25 }; };

function pose(f) {
  const T = f.t0 * (f.type === 'ninja' ? 8 : 5.5) + f.ph, step = f.st === 'come' ? Math.sin(T) : 0;
  const rest = { hx: 36, hy: -335, ang: -2.2 }, up = { hx: 24, hy: -650, ang: -1.1 }, down = { hx: 6, hy: -300, ang: 1.95 };
  let a = rest, k = 0, b = rest, len = f.type === 'shogun' ? 400 : 330, l2 = len;
  if (f.st === 'wind') { b = up; k = clamp(f.t / (f.wind * .45), 0, 1); }
  if (f.st === 'strike') { a = up; b = down; k = clamp(f.t / .12, 0, 1); l2 = len * 1.5; }
  if (f.st === 'rest') { a = down; k = clamp((f.t - .25) / .5, 0, 1); len = lerp(len * 1.5, len, k); l2 = len; }
  k = k * k * (3 - 2 * k);
  // blade swings over the top, not through the body
  return { hx: lerp(a.hx, b.hx, k), hy: lerp(a.hy, b.hy, k), ang: lerp(a.ang, b.ang, k), len: lerp(len, l2, k), step, lean: f.back > 0 ? Math.sin(f.back * 9) * .12 : 0,
    glint: f.st === 'wind' ? clamp(Math.sin(f.t * 16), 0, 1) : 0, star: f.thrower && !f.threw && f.st === 'come' ? clamp((f.p - .3) / .2, 0, 1) : null };
}
const paintFoe = f => { const p = pose(f), t = f.t0; return k => drawFighter(k, f.type, p, t); };

function hurt(x, y) {
  if (G.hurt > .9) return;
  G.lives--; G.combo = 0; G.hurt = 1.4; G.shake = 26; snd.play('hurt'); lives(); flash(x, y, .9 + R(), M * .9, '#e23b22');
  if (G.lives <= 0) { G.phase = 'dead'; G.t = 0; G.slow = 1; word('敗北', W / 2, H * .42, M * .24, '#ff6a4d', 2); snd.music(false); snd.play('over'); }
}
function gain(n, x, y) { const m = 1 + Math.min(4, G.combo / 5 | 0); G.score += n * m; $('score').textContent = G.score; word(`${n * m}`, x, y, M * .055, '#ffdf6b', .7); }
function comboUp() { G.combo++; G.comboT = 3.4; G.maxCombo = Math.max(G.maxCombo, G.combo); }

// ---------- blade contact
function segHit(b, tip, f) { // closest approach between the blade and a body's centre line
  let best = 1e9, bu = 0, by = 0;
  for (let i = 0; i <= 10; i++) { const u = i / 10, x = lerp(b[0], tip[0], u), y = lerp(b[1], tip[1], u), cy = clamp(y, f.top, f.bot), d = Math.hypot(x - f.x, y - cy); if (d < best) { best = d; bu = u; by = y; } }
  return { d: best, u: bu, x: lerp(b[0], tip[0], bu), y: by };
}
/** The cut follows the blade's motion, pulled in so both halves stay readable. */
function cutLine(h, v, b) {
  const l = Math.hypot(...v) || 1, u = [v[0] / l, v[1] / l], cy = clamp(h.y, lerp(b.top, b.bot, .2), b.bot), n = [-u[1], u[0]];
  const off = (h.x - b.x) * n[0] + (h.y - cy) * n[1], o = clamp(off, -b.r * .5, b.r * .5);
  return { x: b.x + n[0] * o, y: cy + n[1] * o, ux: u[0], uy: u[1] };
}

function cutDummy(k) {
  const b = dummyBox(), t = G.time; G.dummy.cut = true; G.cutAt = 0;
  slice(q => drawDummy(q, t), b.x, b.y, b.s, k.x, k.y, k.ux, k.uy, 1, ['#8f5f1d', '#dba845', '#ffe9b0']); ink(k.x, k.y, k.ux, k.uy, 34, 14, ['#f0c765', '#dba845', '#e23b22']);
  flash(k.x, k.y, Math.atan2(k.uy, k.ux), M * .7); snd.play('cut'); G.shake = 10; word('斬！', b.x, b.top - 10, M * .16);
}
/** Everything a blade can cut right now. */
const targets = () => [...(G.dummy && !G.dummy.cut && G.dummy.born > .6 ? [{ b: dummyBox(), hit: k => cutDummy(k) }] : []),
  ...G.foes.filter(f => f.hp > 0 && f.p >= .2).map(f => ({ f, b: box(f), hit: (k, sw) => strikeFoe(f, box(f), k, sw) }))];
/** w: a recognised camera swing { u, hit, n }; without it (touch) the blade's own speed and direction decide. */
function sweep(sw, steps, now, w) {
  if (!steps.length) return;
  const need = M * 1.5;
  if (!w && mode === 'touch' || pointer) {
    if (sw.speed > M * 3.2 && now - sw.swishAt > 260) { sw.swishAt = now; snd.play('swish', clamp(sw.speed / (M * 9), .4, 1)); }
    if (sw.speed < need) sw.swinging = false; else if (!sw.swinging) { sw.swinging = true; G.swingN = 0; }
  }
  for (const st of steps) {
    for (const s of G.stars) if (!s.dead && s.p > .5) {
      const h = segHit(st.b, st.tip, { x: s.sx, top: s.sy, bot: s.sy });
      if (h.d < s.sr * 1.25 + (w ? M * .08 : 14)) { s.dead = true; sparks(s.sx, s.sy); snd.play('clang'); sw.shine = 1; comboUp(); gain(80, s.sx, s.sy - 40); word('彈返', s.sx, s.sy - M * .11, M * .1, '#fff'); G.shake = 8; }
    }
    if (w && now - w.t0 < 25) continue; // by then the direction has settled
    if (w) { for (const q of targets()) { const h = segHit(st.b, st.tip, q.b); if (h.d < q.b.r + M * .07 && !w.hit.has(q.f || 'dummy')) land(q, h, w, sw); } continue; }
    if (mode !== 'touch' && !pointer || sw.speed < need) continue;
    for (const q of targets()) {
      if (q.f?.cool > 0) continue; const h = segHit(st.b, st.tip, q.b); if (h.d > q.b.r) continue;
      const v = [lerp(st.vb[0], st.vt[0], h.u), lerp(st.vb[1], st.vt[1], h.u)]; if (Math.hypot(...v) < M * .9) continue;
      q.hit(cutLine(h, v, q.b), sw);
    }
  }
}
function land(q, h, w, sw) { w.hit.add(q.f || 'dummy'); w.n++; q.hit(cutLine(h, w.u, q.b), sw); }
/** A swing that passes just short still counts: nobody can judge depth against a mirror. */
function assist(w, sw, x, y) {
  let best = null; for (const q of targets()) { const cy = clamp(y, q.b.top, q.b.bot), d = Math.hypot(q.b.x - x, cy - y) - q.b.r; if (d < M * .78 && (!best || d < best.d)) best = { q, d, cy }; }
  if (best) land(best.q, { x: best.q.b.x, y: best.cy }, w, sw);
}
function strikeFoe(f, b, k, sw) {
  f.hp--; f.cool = .32; comboUp(); sw.shine = 1; const a = Math.atan2(k.uy, k.ux);
  if (f.hp > 0) { sparks(k.x, k.y, 26); snd.play('clang'); snd.play('cut'); flash(k.x, k.y, a, b.h * .55); f.back = .5; f.st = 'come'; f.t = 0; f.p = Math.max(.3, f.p - (f.type === 'shogun' ? .2 : .26)); f.hit = 1; G.stop = .05; G.shake = 9; gain(50, k.x, b.top); if (f.type === 'samurai') word('破甲', b.x, b.top - 20, M * .1); bossBar(); return; }
  slice(paintFoe(f), b.x, b.y, b.s, k.x, k.y, k.ux, k.uy, 1.2);
  ink(k.x, k.y, k.ux, k.uy, 40, 22 * b.s + 5); flash(k.x, k.y, a, b.h * .85); snd.play('cut');
  G.kills++; G.swingN++; G.stop = .06; G.shake = f.type === 'shogun' ? 28 : 13; gain(FOES[f.type].pts, b.x, b.top - 10);
  if (f.type === 'shogun') { word('完勝', W / 2, H * .4, M * .26, '#ffdf6b', 1.8); G.slow = .9; bossBar(); }
  else if (G.swingN >= 2) { word(G.swingN === 2 ? '雙斬' : '無雙', W / 2, H * .3, M * .2, '#ffdf6b', 1.1); gain(200, W / 2, H * .3 + M * .14); }
  else word('斬', b.x + (R() - .5) * 60, lerp(b.top, b.bot, .3), M * .15, '#fff', .6);
}

// ---------- step
function step(dt, now) {
  G.time = (G.time || 0) + dt; G.t += dt; G.cutAt += dt; if (G.dummy) G.dummy.born += dt;
  G.hurt = Math.max(0, G.hurt - dt); G.comboT -= dt; if (G.comboT <= 0) G.combo = 0;
  if (G.phase === 'ready') {
    if (G.seenHand || mode === 'touch') setHint(mode === 'touch' ? '用手指快速劃過草人' : hands.filter(h => h.stick).length > 1 ? '兩支棍子，雙刀！揮下去，斬開草人' : hands.some(h => h.stick) ? '認出棍子了！揮下去，斬開草人' : '揮刀，斬開草人');
    else setHint(G.t < 9 ? (mode === 'rear' ? '把另一隻手伸到鏡頭前，握拳像拿著刀' : '面對鏡頭，舉起拳頭，或握一支棍子') : '還看不到手。離鏡頭約一公尺、開亮一點，或直接用手指劃');
    if (G.dummy.cut && G.cutAt > 1.1) { G.dummy = null; startWave(); }
  }
  if (G.phase === 'wave') {
    G.spawnIn -= dt; const cap = Math.min(4, 2 + (G.wave / 2 | 0));
    if (G.queue.length && G.spawnIn <= 0 && G.foes.length < cap) { const n = G.queue[0]; if (n !== 'shogun' || !G.foes.length) { G.queue.shift(); spawn(n); bossBar(); G.spawnIn = Math.max(.45, 1.7 - G.wave * .12) * (.7 + R() * .6); } }
    if (!G.queue.length && !G.foes.length && !G.stars.length) { G.phase = 'clear'; G.t = 0; if (G.lives < 5 && G.wave % 3 === 0) { G.lives++; lives(); } }
  }
  if (G.phase === 'clear' && G.t > 1.5) startWave();
  if (G.phase === 'dead' && G.t > 1.4) return finish();
  for (const f of G.foes) {
    f.t += dt; f.t0 = (f.t0 || 0) + dt; f.cool -= dt; f.back = Math.max(0, f.back - dt); f.hit = Math.max(0, f.hit - dt * 5);
    if (G.phase === 'dead') continue;
    if (f.st === 'come') {
      if (f.back <= 0) f.p += dt / f.time;
      if (f.thrower && !f.threw && f.p > .52) { f.threw = true; const b = box(f); G.stars.push({ x: b.x - b.h * .2, y: b.y - b.h * .88, tx: W * (.3 + R() * .4), ty: H * (.35 + R() * .3), p: 0, t: 0, r0: b.h * .05 }); snd.play('throw'); }
      if (f.p >= 1) { f.p = 1; f.st = 'wind'; f.t = 0; snd.play('warn'); }
    } else if (f.st === 'wind' && f.t > f.wind) { f.st = 'strike'; f.t = 0; f.done = false; }
    else if (f.st === 'strike') {
      if (!f.done && f.t > .1) {
        f.done = true; const b = box(f), now2 = performance.now();
        const guard = swords.find(s => s.active(now2) && segHit(s.pose.base, s.pose.tip, b).d < b.r * 1.35);
        if (guard) { const x = b.x, y = lerp(b.top, b.bot, .45); sparks(x, y, 34); snd.play('clang'); guard.shine = 1; word('彈返', x, y - M * .1, M * .13); f.back = .7; f.st = 'come'; f.p = .62; f.t = 0; G.shake = 14; comboUp(); gain(80, x, y); continue; }
        hurt(b.x, lerp(b.top, b.bot, .3));
      }
      if (f.t > .2) { f.st = 'rest'; f.t = 0; }
    } else if (f.st === 'rest' && f.t > 1) { f.st = 'wind'; f.t = 0; snd.play('warn'); }
  }
  G.foes = G.foes.filter(f => f.hp > 0);
  for (const s of G.stars) { s.t += dt; s.p += dt / 1.25; const e = s.p ** 1.7; s.sx = lerp(s.x, s.tx, e); s.sy = lerp(s.y, s.ty, e) - Math.sin(s.p * 3.14) * H * .06; s.sr = lerp(s.r0, M * .13, e); if (!s.dead && s.p >= 1) { s.dead = true; if (G.phase !== 'dead') hurt(s.sx, s.sy); } }
  G.stars = G.stars.filter(s => !s.dead);
}
function finish() {
  const best = +store.get('best', 0), rec = G.score > best; if (rec) store.set('best', G.score);
  $('rank').textContent = G.wave >= 10 ? '劍聖' : G.wave >= 7 ? '劍豪' : G.wave >= 4 ? '武士' : G.wave >= 2 ? '浪人' : '足輕';
  $('best').textContent = rec ? '新紀錄！' : `最高紀錄 ${best}`;
  $('oScore').textContent = G.score; $('oKills').textContent = G.kills; $('oCombo').textContent = G.maxCombo;
  G.foes = []; G.stars = []; G.phase = 'over'; G.dummy = { born: -1, cut: false }; bossBar(); go('over');
}

// ---------- HUD
const lives = () => { $('lives').innerHTML = [0, 1, 2, 3, 4].map(i => `<i class="${i < G.lives ? '' : 'off'}"></i>`).join(''); };
const bossBar = () => { const b = G.foes.find(f => f.type === 'shogun' && f.hp > 0); $('boss').classList.toggle('on', !!b); if (b) $('boss').firstChild.style.transform = `scaleX(${b.hp / b.max})`; };
let hintNow = ''; const setHint = t => { if (t !== hintNow) { hintNow = t; $('hint').textContent = t; $('hint').classList.toggle('on', !!t); } };

// ---------- input
function camView() {
  const vw = cam.video.videoWidth || 1280, vh = cam.video.videoHeight || 720, scale = Math.max(W / vw, H / vh) * 1.2; // reach the screen edges without leaving the camera's view
  return view = { vw, vh, scale, ox: (W - vw * scale) / 2, oy: (H - vh * scale) / 2, mirror: mode === 'front', W, H };
}
let hands = [], mainHand = 0, twoUntil = 0;
/** Both fists on one stick, one above the other: that is a single sword. */
function sharedStick(a, b) {
  const s = a.stick || b.stick; if (!s) return false;
  const dx = a.x - b.x, dy = a.y - b.y, d = Math.hypot(dx, dy), off = (p, q) => Math.abs(Math.sin(p - q));
  return d < (a.reach + b.reach) * 1.8 && off(Math.atan2(dy, dx), s.ang) < .4 && (!a.stick || !b.stick || off(a.stick.ang, b.stick.ang) < .35);
}
/** Which hands carry a sword: two when both hold sticks (or in two-sword mode), otherwise one. */
function wield(seen, now) {
  if (seen.length < 2) {
    if (seen.length && now > twoUntil && now - blades[mainHand].t > 400) mainHand = seen[0].id;
    return now < twoUntil ? seen : seen.filter(p => p.id === mainHand);
  }
  const [a, b] = seen;
  if (sharedStick(a, b)) twoUntil = 0;
  else if ((a.stick && b.stick) || (mode === 'front' && $('dual').checked)) twoUntil = now + 1200;
  if (now < twoUntil) return seen;
  const cur = blades[mainHand], alt = blades[1 - mainHand]; if (alt.stick && !cur.stick) mainHand = alt.id;
  return seen.filter(p => p.id === mainHand);
}
/** Start a cut, passing on whichever side of the hand has something to hit. */
function strike(bl, u, now) {
  if (!bl.shown) return;
  const ua = Math.atan2(u[1], u[0]), cost = side => {
    const m = ua - side * Math.PI / 2, x = bl.shown.x + u[0] * M * .13 + Math.cos(m) * M * .4, y = bl.shown.y + u[1] * M * .13 + Math.sin(m) * M * .4;
    return Math.min(M * 1.2, ...targets().map(q => Math.hypot(q.b.x - x, clamp(y, q.b.top, q.b.bot) - y))) + Math.abs(Math.atan2(Math.sin(m - bl.shown.ang), Math.cos(m - bl.shown.ang))) * M * .06;
  };
  bl.cut(u, now, cost(1) <= cost(-1) ? 1 : -1); G.swingN = 0; G.sinceHand = 0; snd.play('swish', 1);
}
function readCamera(now, dt) {
  const two = now < twoUntil && blades.every(b => now - b.t < 700 && b.raw), v = camView();
  const r = cam.poll(now, two ? blades.map(b => b.raw[9]) : [null]), playing = scene === 'play' || scene === 'over';
  if (r.hands) {
    const back = now - Math.max(blades[0].t, blades[1].t) > 1500;
    for (const h of r.hands) blades[h.id].see(h, v, r.t);
    hands = wield(r.hands.map(h => blades[h.id]), now);
    if (hands.length) { if (back || !G.seenHand) snd.play('draw'); G.seenHand = true; G.sinceHand = 0; }
  }
  if (r.blobs !== undefined && playing) {
    const swing = (bl, blob) => {
      const p = blob && { x: v.mirror ? W - (v.ox + blob.x * v.vw * v.scale) : v.ox + blob.x * v.vw * v.scale, y: v.oy + blob.y * v.vh * v.scale, area: blob.area };
      const u = bl.feel(p, now, M) || bl.glide(now, M); if (!u) return;
      if (!two) { // the hand that swings is the sword hand
        const alt = blades[1 - bl.id], q = bl.path[0]; if (q && !bl.stick && now - alt.t < 300 && Math.hypot(alt.x - q.x, alt.y - q.y) < Math.hypot(bl.x - q.x, bl.y - q.y) * .6) { mainHand = alt.id; alt.pose(now, dt, M); alt.path = bl.path; bl = alt; }
        if (p && (now - bl.t > 700 || !bl.shown)) bl.appear(p.x, p.y); // swinging, but the model has not found the hand yet
      }
      strike(bl, u, now);
    };
    if (two) blades.forEach((b, i) => swing(b, r.blobs?.[i])); else swing(blades[mainHand], r.blobs?.[0]);
  }
  for (const bl of blades) {
    if (!(two || bl.id === mainHand) || (now - bl.t > 330 && !bl.swing)) continue;
    const w = bl.swing, p = bl.pose(now, dt, M); if (!p) continue;
    const sw = swords[bl.id], st = sw.update(p, M * .64, M * 2.4, now); if (!playing) continue;
    sweep(sw, st, now, w); if (w && !w.n && now - w.t0 > 70) { assist(w, sw, p.x, p.y); if (!w.n && now - w.t0 > 150) w.n = -1; }
  }
}
function readInput(now, dt) {
  if (mode !== 'touch' && !pointer) readCamera(now, dt);
  if (pointer) {
    const sw = swords[0], ax = W * .5, ay = H * 1.12, dx = pointer.x - ax, dy = pointer.y - ay, d = Math.hypot(dx, dy) || 1, a = [dx / d, dy / d, 0], L = M * .62, palm = M * .085, k = L + palm * .9;
    const right = pointer.x >= (sw.lastX ?? pointer.x); sw.lastX = pointer.x;
    const st = sw.update({ x: pointer.x - a[0] * k, y: pointer.y - a[1] * k, a, e: right ? [-a[1], a[0], 0] : [a[1], -a[0], 0], palm, t: now }, L, 1e9, now);
    if (scene === 'play' || scene === 'over') sweep(sw, st, now);
  }
}
cv.addEventListener('pointerdown', e => { snd.unlock(); if (scene !== 'play' && scene !== 'over') return; { const b = pipBox(); if (b && e.clientX > b.x - b.b && e.clientX < b.x + b.w + b.b && e.clientY > b.y - b.b && e.clientY < b.y + b.h + b.b) { pipRight = !pipRight; store.set('pip', pipRight ? 'r' : 'l'); return; } }
  if (!pointer) { swords[0].seen = -1e9; swords[0].lastX = undefined; } pointer = { id: e.pointerId, x: e.clientX, y: e.clientY }; if (G) G.sinceHand = 0; });
addEventListener('pointermove', e => { if (pointer?.id === e.pointerId) { pointer.x = e.clientX; pointer.y = e.clientY; } });
for (const n of ['pointerup', 'pointercancel']) addEventListener(n, e => { if (pointer?.id === e.pointerId) pointer = null; });
for (const n of ['gesturestart', 'dblclick', 'contextmenu']) document.addEventListener(n, e => e.preventDefault());
document.addEventListener('touchmove', e => { if (scene !== 'menu') e.preventDefault(); }, { passive: false });

// ---------- render
/** Side window for the camera; tap it to move it to the other side. */
function pipBox() {
  if (mode === 'touch' || !cam.live()) return null;
  const r = cam.video.videoWidth / cam.video.videoHeight, port = H > W, over = scene === 'over', w = r > 1 ? M * (port ? .3 : .32) : M * .22, h = w / r, b = M * .02, m = M * .025 + b;
  return { x: (over ? !port : pipRight) ? W - w - m : m, y: (over && port ? H * .45 : H) - h - m, w, h, b };
}
function drawPip() {
  const p = pipBox(); if (!p) return;
  const mir = mode === 'front', seen = hands.length > 0; mount(c, p.x, p.y, p.w, p.h, p.b, seen);
  c.save(); c.beginPath(); c.rect(p.x, p.y, p.w, p.h); c.clip();
  c.save(); if (mir) { c.translate(p.x * 2 + p.w, 0); c.scale(-1, 1); } c.drawImage(cam.video, p.x, p.y, p.w, p.h); c.restore();
  c.lineCap = 'round';
  for (const h of hands) { // small drawn blade, so it is clear what the camera sees
    const q = i => [p.x + (mir ? 1 - h.raw[i].x : h.raw[i].x) * p.w, p.y + h.raw[i].y * p.h], a = q(5), b = q(17), gx = (a[0] + b[0]) / 2, gy = (a[1] + b[1]) / 2, l = h.stick ? h.stick.len * p.h : p.h * .42;
    for (const [w, col] of [[7, INK], [3.5, h.stick ? '#ffcf5c' : '#fff']]) { c.beginPath(); c.moveTo(gx - Math.cos(h.ang) * l * .25, gy - Math.sin(h.ang) * l * .25); c.lineTo(gx + Math.cos(h.ang) * l, gy + Math.sin(h.ang) * l); c.lineWidth = w; c.strokeStyle = col; c.stroke(); }
  }
  c.restore();
}
function render(now, dt) {
  c.save();
  if (G.shake > .3) { c.translate((R() - .5) * G.shake, (R() - .5) * G.shake); G.shake *= Math.exp(-9 * dt); }
  drawScene(c, W, H, D, (Math.max(0, G.wave - 1) / 3 | 0) % SCENES, dt); drawPetals(c); drawSmoke(c);
  if (G.dummy && !G.dummy.cut && G.dummy.born > 0) { const b = dummyBox(); shadow(b); c.save(); c.globalAlpha = clamp(G.dummy.born * 3, 0, 1); c.translate(b.x, b.y); c.scale(b.s, b.s); drawDummy(c, G.time); c.restore(); }
  for (const f of [...G.foes].sort((a, b) => a.p - b.p)) {
    const b = box(f); shadow(b); c.save(); c.globalAlpha = clamp((G.time - (f.at ??= G.time)) * 4, 0, 1); c.translate(b.x + (f.hit ? (R() - .5) * 14 : 0), b.y); c.scale(b.s, b.s); paintFoe(f)(c); c.restore();
    if (f.st === 'wind') { const k = f.t / f.wind, y = lerp(b.top, b.bot, .45), q = lerp(b.h * .36, b.h * .13, k); c.lineWidth = 6 + 6 * k; c.strokeStyle = INK; c.beginPath(); c.arc(b.x, y, q, 0, 7); c.stroke(); c.lineWidth = 3 + 5 * k; c.strokeStyle = '#ff4a2e'; c.stroke(); }
  }
  drawHalves(c);
  for (const s of G.stars) { if (s.p > .35) { c.strokeStyle = `rgba(255,74,46,${s.p})`; c.lineWidth = 4; c.beginPath(); c.arc(s.sx, s.sy, s.sr * (2.6 - 1.4 * s.p), 0, 7); c.stroke(); } shuriken(c, s.sx, s.sy, s.sr, s.t * 14); }
  for (const s of swords) {
    s.drawTrail(c, STYLES[style], now, M * .035); s.draw(c, STYLES[style], now);
  }
  drawPip(); drawTop(c); c.restore();
  if (G.hurt > 0) { const g = c.createRadialGradient(W / 2, H / 2, M * .3, W / 2, H / 2, Math.hypot(W, H) * .55); g.addColorStop(0, 'rgba(226,59,34,0)'); g.addColorStop(1, `rgba(226,59,34,${Math.min(.8, G.hurt * .7)})`); c.fillStyle = g; c.fillRect(0, 0, W, H); }
  if (scene === 'play' && G.combo >= 3) { const z = M * .1; c.font = `${z}px Brush, serif`; c.textAlign = 'right'; c.textBaseline = 'top'; c.lineJoin = 'round'; c.lineWidth = z * .16; c.strokeStyle = INK; const s = `${G.combo}連擊`, y = 78; c.strokeText(s, W - 22, y); c.fillStyle = G.combo >= 10 ? '#ff6a4d' : '#fff'; c.fillText(s, W - 22, y); }
  if (DEBUG) { c.fillStyle = '#0f0'; c.font = '14px monospace'; c.textAlign = 'left'; c.textBaseline = 'top'; c.fillText(`${fps.toFixed(0)} fps ${cam.info()} hands ${hands.length} speed ${(swords[0].speed / M).toFixed(1)} stick ${hands.map(h => h.stick ? (h.stick.seen ? 'seen' : 'held') : '-')}`, 20, H - 30); }
}
function shadow(b) { c.fillStyle = 'rgba(21,18,29,.35)'; c.beginPath(); c.ellipse(b.x, b.y - 4, b.h * .24, b.h * .035, 0, 0, 7); c.fill(); }

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = clamp((now - last) / 1000, .001, .05); fps += (1000 / Math.max(1, now - last) - fps) * .05; last = now;
  if (scene === 'menu' || scene === 'error') { if (now - posterAt > 40) { posterAt = now; drawPoster(c, W, H, now / 1000); fxTick(.04, W, H); drawPetals(c); } return; }
  if ((scene !== 'play' && scene !== 'over') || !G) return;
  const n = performance.now(); readInput(n, dt);
  let g = dt; if (G.stop > 0) { G.stop -= dt; g = 0; } else if (G.slow > 0) { G.slow -= dt; g = dt * .28; }
  if (g) step(g, n);
  fxTick(g || .001, W, H); swords.forEach(s => s.tick(n, dt)); G.sinceHand += dt;
  if (scene === 'play' && G.phase !== 'ready') setHint(mode !== 'touch' && G.sinceHand > 2.5 ? '看不到你的手，把拳頭舉到鏡頭前' : '');
  if (scene === 'over' && G.dummy?.cut && G.cutAt > .8) return begin();
  if (scene === 'play' || scene === 'over') render(performance.now(), dt);
}

// ---------- flow
function begin() { document.body.dataset.cam = mode === 'touch' ? '' : '1'; hands = []; mainHand = twoUntil = 0; blades = [new Blade(0), new Blade(1)]; cam.fresh(); clearFx(); G = newGame(); swords = [new Sword(), new Sword()]; pointer = null; G.time = 0; lives(); bossBar(); $('score').textContent = '0'; $('wave').textContent = ''; setHint(''); snd.music(false); last = performance.now(); go('play'); keepAwake(); }
async function keepAwake() { try { wake = await navigator.wakeLock?.request('screen'); } catch {} }
let run = 0;
async function start(m) {
  snd.unlock(); mode = m; const id = ++run;
  if (m === 'touch') { cam.closeCamera(); return begin(); }
  go('loading'); const show = k => { $('fill').style.transform = `scaleX(${k})`; $('loadtext').textContent = k < 1 ? `下載手部追蹤 ${Math.round(k * 100)}%（約 19 MB，只有第一次）` : '快好了…'; };
  let step = 'camera';
  try {
    await cam.openCamera(m === 'front' ? 'user' : 'environment'); if (id !== run) return;
    step = 'model'; await cam.load(show); if (id !== run) return;
    begin();
  } catch (e) { if (id !== run) return; console.error(e); cam.closeCamera(); fail(step, e); }
}
function fail(step, e) {
  const deny = e.name === 'NotAllowedError' || e.name === 'SecurityError';
  const [a, b] = step === 'model' ? ['手部追蹤沒有載入', '檢查一下網路，再試一次。'] :
    deny ? ['沒有鏡頭權限', '在 Safari 網址列旁的選單打開「網站設定」，把「相機」改成「允許」，再試一次。'] :
    e.name === 'NoApi' ? ['這個瀏覽器不能用鏡頭', '如果是從 LINE、Facebook 之類的 App 點進來，請改用 Safari 開啟這個網址。'] :
    ['打不開鏡頭', '可能有其他 App 正在使用鏡頭。關掉它們，再試一次。'];
  $('errTitle').textContent = a; $('errText').textContent = b; go('error');
}
function menu() { run++; snd.music(false); cam.closeCamera(); wake?.release?.().catch(() => {}); wake = null; G = null; clearFx(); go('menu'); }
function pause() { if (scene !== 'play') return; pointer = null; snd.music(false); $('mute').textContent = `聲音：${snd.muted ? '關' : '開'}`; go('paused'); }
async function resume() { snd.unlock(); if (mode !== 'touch' && !cam.nudge()) return start(mode); last = performance.now(); swords.forEach(s => s.seen = -1e9); blades = [new Blade(0), new Blade(1)]; cam.fresh(); go('play'); if (G.phase === 'wave' || G.phase === 'clear') snd.music(true); keepAwake(); }

$('front').onclick = () => start('front'); $('rear').onclick = () => start('rear'); $('touch').onclick = $('errTouch').onclick = () => start('touch');
$('retry').onclick = () => start(mode); $('pause').onclick = pause; $('resume').onclick = resume; $('again').onclick = () => { snd.unlock(); begin(); };
$('quit').onclick = $('home').onclick = $('errHome').onclick = menu;
$('mute').onclick = () => { snd.setMuted(!snd.muted); $('mute').textContent = `聲音：${snd.muted ? '關' : '開'}`; };
document.addEventListener('visibilitychange', () => { if (document.hidden) pause(); else cam.nudge(); });

for (const [k, s] of Object.entries(STYLES)) { const l = document.createElement('label'); l.style.setProperty('--g', s.glow); l.innerHTML = `<input type="radio" name="blade" value="${k}" ${k === style ? 'checked' : ''}><i></i>${s.name}`; $('blades').append(l); }
$('blades').onchange = e => { style = e.target.value; store.set('blade', style); };
$('dual').checked = store.get('dual') === '1'; $('dual').onchange = e => store.set('dual', e.target.checked ? '1' : '0');
if (DEBUG) window.__sl = { wield, get G() { return G; }, swords, spawn, box, startWave, get hands() { return hands; }, get swordsNow() { return swords; } };
document.fonts?.load('40px Brush', '斬').catch(() => {});
requestAnimationFrame(frame);
