// The player's katana: pose history, swing speed, trail, drawing.
import { INK } from './art.js';
export const STYLES = {
  ao: { name: '蒼月', glow: '120,200,255', wrap: '#22407f', ray: '#efe9dc' },
  aka: { name: '紅蓮', glow: '255,96,64', wrap: '#8e1a12', ray: '#f7d9a0' },
  kin: { name: '金獅子', glow: '255,205,84', wrap: '#2a2636', ray: '#f0b429' },
};
const lerp = (a, b, t) => a + (b - a) * t;
const angLerp = (a, b, t) => { let d = (b - a) % (2 * Math.PI); if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; return a + d * t; };

export class Sword {
  constructor() { this.pose = null; this.seen = -1e9; this.trail = []; this.speed = 0; this.alpha = 0; this.side = 1; this.swishAt = 0; this.swing = 0; this.shine = 0; }

  /** New pose → list of small sweep steps for hit tests. Blade length in px is L. */
  update(p, L, F, now) {
    p.L = L; p.F = F;
    const nx = -p.a[1], ny = p.a[0], d = p.e[0] * nx + p.e[1] * ny;
    if (Math.abs(d) > .22 || !this.pose) this.side = Math.sign(d) || 1;
    p.wide = Math.max(.5, Math.abs(d)); p.side = this.side;
    const at = s => { const k = Math.min(1.7, Math.max(.8, F / (F + p.a[2] * s))); return [p.x + p.a[0] * s * k, p.y + p.a[1] * s * k, k]; };
    p.at = at; p.base = at(p.palm * .9); p.tip = at(p.palm * .9 + L);
    const q = this.pose, gap = now - this.seen, steps = [];
    if (q && gap < 420) {
      const dt = Math.max(.014, gap / 1000);
      const A0 = Math.atan2(q.tip[1] - q.base[1], q.tip[0] - q.base[0]), A1 = Math.atan2(p.tip[1] - p.base[1], p.tip[0] - p.base[0]);
      const l0 = Math.hypot(q.tip[0] - q.base[0], q.tip[1] - q.base[1]), l1 = Math.hypot(p.tip[0] - p.base[0], p.tip[1] - p.base[1]);
      const N = 8; let px = q.base, pt = q.tip, path = 0;
      for (let i = 1; i <= N; i++) {
        const t = i / N, b = [lerp(q.base[0], p.base[0], t), lerp(q.base[1], p.base[1], t)], A = angLerp(A0, A1, t), l = lerp(l0, l1, t);
        const tip = [b[0] + Math.cos(A) * l, b[1] + Math.sin(A) * l];
        const sdt = dt / N;
        steps.push({ b, tip, vb: [(b[0] - px[0]) / sdt, (b[1] - px[1]) / sdt], vt: [(tip[0] - pt[0]) / sdt, (tip[1] - pt[1]) / sdt] });
        path += Math.hypot(tip[0] - pt[0], tip[1] - pt[1]); px = b; pt = tip;
        this.trail.push({ b, tip, t: now - gap * (1 - t) });
      }
      this.speed = path / dt;
    } else { this.trail.length = 0; this.speed = 0; }
    this.pose = p; this.seen = now;
    return steps;
  }
  active(now) { return this.pose && now - this.seen < 260; }

  tick(now, dt) {
    const on = this.active(now);
    this.alpha += ((on ? 1 : 0) - this.alpha) * Math.min(1, dt * (on ? 18 : 9));
    if (!on) this.speed = 0;
    this.shine = Math.max(0, this.shine - dt * 1.6);
    while (this.trail.length && now - this.trail[0].t > 190) this.trail.shift();
  }

  /** Gloved fist on the hilt. Local x runs along the handle; the wrist sits behind the cutting edge. */
  drawHand(c, pm, hw, st) {
    c.scale(1, -this.pose.side); // +y is now toward the wrist
    const lw = Math.max(3, pm * .06), a = -pm * .56, w = pm * .27, up = -hw * 1.75, dn = hw * 1.5;
    c.lineWidth = lw; c.strokeStyle = INK;
    // sleeve, cuff, palm
    c.beginPath(); c.moveTo(-pm * .5, pm * 1.0); c.lineTo(pm * .46, pm * 1.0); c.quadraticCurveTo(pm * .62, pm * 1.6, pm * .86, pm * 2.05); c.quadraticCurveTo(0, pm * 2.4, -pm * .92, pm * 2.05); c.quadraticCurveTo(-pm * .64, pm * 1.6, -pm * .5, pm * 1.0); c.closePath(); c.fillStyle = st.wrap; c.fill(); c.stroke();
    c.beginPath(); c.moveTo(-pm * .8, pm * 1.86); c.quadraticCurveTo(0, pm * 2.2, pm * .75, pm * 1.86); c.lineWidth = pm * .09; c.strokeStyle = st.ray; c.stroke();
    c.lineWidth = lw; c.strokeStyle = INK; c.fillStyle = '#e9e1cf';
    c.beginPath(); c.moveTo(-pm * .56, 0); c.lineTo(pm * .52, 0); c.quadraticCurveTo(pm * .58, pm * .7, pm * .44, pm * 1.12); c.lineTo(-pm * .46, pm * 1.12); c.quadraticCurveTo(-pm * .6, pm * .7, -pm * .56, 0); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(-pm * .5, pm * .92); c.lineTo(pm * .48, pm * .92); c.lineWidth = pm * .1; c.strokeStyle = '#e23b22'; c.stroke();
    c.lineWidth = lw; c.strokeStyle = INK;
    for (let i = 0; i < 4; i++) { c.beginPath(); c.roundRect(a + i * w, up + (i === 0 || i === 3 ? pm * .05 : 0), w, dn - up, w * .48); c.fillStyle = i ? '#f6f2e8' : '#d8cfba'; c.fill(); c.stroke(); }
    c.beginPath(); c.roundRect(-pm * .18, hw * .75, pm * .8, w * 1.05, w * .5); c.fillStyle = '#f6f2e8'; c.fill(); c.stroke();
  }

  drawTrail(c, st, now, fast) {
    const T = this.trail; if (T.length < 2) return;
    c.save();
    for (let i = 1; i < T.length; i++) {
      const a = T[i - 1], b = T[i], k = 1 - (now - b.t) / 190; if (k <= 0) continue;
      const v = Math.min(1, Math.hypot(b.tip[0] - a.tip[0], b.tip[1] - a.tip[1]) / fast); if (v < .12) continue;
      const m = (p, f) => [lerp(p.b[0], p.tip[0], f), lerp(p.b[1], p.tip[1], f)];
      for (const [f, al, col] of [[.42 + .3 * (1 - k), .3, st.glow], [.86 + .1 * (1 - k), .85, '255,255,255']]) {
        const p0 = m(a, f), p1 = m(b, f);
        c.beginPath(); c.moveTo(...p0); c.lineTo(...a.tip); c.lineTo(...b.tip); c.lineTo(...p1); c.closePath();
        c.fillStyle = `rgba(${col},${al * k * v})`; c.fill();
      }
    }
    c.restore();
  }

  draw(c, st, now) {
    const p = this.pose; if (!p || this.alpha < .02) return;
    const n0 = [-(p.tip[1] - p.base[1]), p.tip[0] - p.base[0]], nl = Math.hypot(...n0) || 1, n = [n0[0] / nl * p.side, n0[1] / nl * p.side];
    const L = p.L, G = p.palm * .9, half = Math.max(5, L * .029) * p.wide, bow = L * .055 * p.wide;
    const N = 18, back = [], ridge = [], edge = [], temper = [];
    for (let i = 0; i <= N; i++) {
      const u = i / N, [x, y, k] = p.at(G + L * u), arc = -bow * (4 * u * (1 - u)) * -1; // belly toward the edge
      const w = half * k * (1 - .22 * u), tipT = Math.max(0, (u - .93) / .07);
      const o = v => [x + n[0] * (arc + v), y + n[1] * (arc + v)];
      back.push(o(-w)); ridge.push(o(-w * (.15 + .85 * tipT))); edge.push(o(w * (1 - 1.96 * tipT ** 1.6)));
      temper.push(o(w * (.5 + .16 * Math.sin(u * 46) + .1 * Math.sin(u * 23 + 1)) * (1 - tipT) - w * tipT));
    }
    const poly = (a, b, col) => { c.beginPath(); a.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); for (let i = b.length; i--;) c.lineTo(...b[i]); c.closePath(); c.fillStyle = col; c.fill(); };
    c.save(); c.globalAlpha = this.alpha; c.lineJoin = c.lineCap = 'round';
    // aura
    c.beginPath(); back.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q));
    const heat = Math.min(1, this.speed / (L * 9));
    for (const [w, a] of [[7, .1], [4.4, .16]]) { c.lineWidth = half * w; c.strokeStyle = `rgba(${st.glow},${a + heat * .16 + this.shine * .3})`; c.stroke(); }
    // blade
    c.beginPath(); back.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); for (let i = edge.length; i--;) c.lineTo(...edge[i]); c.closePath();
    c.lineWidth = Math.max(4, half * .55); c.strokeStyle = INK; c.stroke();
    poly(back, ridge, '#8da0bd'); poly(ridge, edge, '#cfdbe9'); poly(temper, edge, '#ffffff');
    c.beginPath(); ridge.forEach((q, i) => i ? c.lineTo(...q) : c.moveTo(...q)); c.lineWidth = 1.5; c.strokeStyle = '#5a6c8c'; c.stroke();
    // travelling glint
    const gi = ((now / 1700) % 1.6) * N, g0 = Math.max(0, Math.floor(gi - 1)), g1 = Math.min(N, Math.ceil(gi + 1));
    if (g0 < g1) { c.beginPath(); for (let i = g0; i <= g1; i++) i === g0 ? c.moveTo(...ridge[i]) : c.lineTo(...ridge[i]); c.lineWidth = half * .7; c.strokeStyle = 'rgba(255,255,255,.75)'; c.stroke(); }
    // handle, collar, guard — drawn along the axis
    const A = Math.atan2(p.a[1], p.a[0]), pm = p.palm, f = Math.max(.6, Math.hypot(p.a[0], p.a[1])), hw = Math.max(half * 1.1, pm * .15);
    c.translate(p.x, p.y); c.rotate(A);
    const x0 = -pm * 1.35 * f, x1 = G * f;
    c.lineWidth = Math.max(3, half * .4); c.strokeStyle = INK;
    c.beginPath(); c.roundRect(x0, -hw, x1 - x0, hw * 2, hw * .5); c.fillStyle = st.wrap; c.fill(); c.stroke();
    const step = hw * 1.7; c.fillStyle = st.ray;
    for (let x = x0 + step * .9; x < x1 - step * .5; x += step) { c.beginPath(); c.moveTo(x - step * .34, 0); c.lineTo(x, -hw * .62); c.lineTo(x + step * .34, 0); c.lineTo(x, hw * .62); c.closePath(); c.fill(); }
    c.fillStyle = '#f0b429';
    c.beginPath(); c.roundRect(x0 - hw * .35, -hw * 1.1, hw * .8, hw * 2.2, hw * .4); c.fill(); c.stroke();
    c.beginPath(); c.roundRect(x1, -half * 1.15, half * 1.9, half * 2.3, 2); c.fill(); c.stroke();
    const tr = hw * 2.3, tx = Math.max(hw * .42, tr * Math.abs(p.a[2]) * .8);
    c.beginPath(); c.ellipse(x1, 0, tx, tr, 0, 0, 7); c.fillStyle = '#2a2636'; c.fill(); c.stroke();
    c.beginPath(); c.ellipse(x1, 0, tx * .72, tr * .8, 0, 0, 7); c.lineWidth = Math.max(2, hw * .18); c.strokeStyle = '#f0b429'; c.stroke();
    this.drawHand(c, pm, hw, st);
    c.restore();
  }
}
