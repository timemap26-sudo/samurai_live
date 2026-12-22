// Turns raw hands and movement into one steady sword per hand: predicts past the model's delay,
// recognises swings, and plays each cut exactly along the direction of the swing.
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), norm = v => { const d = Math.hypot(...v) || 1; return v.map(a => a / d); };
class Euro { // steady when still, quick when moving
  constructor(min, beta) { this.min = min; this.beta = beta; this.x = null; this.d = 0; }
  f(x, dt) {
    if (this.x === null) return this.x = x;
    const a = c => 1 / (1 + 1 / (2 * Math.PI * c * dt)); this.d += a(2) * ((x - this.x) / dt - this.d);
    return this.x += a(this.min + this.beta * Math.abs(this.d)) * (x - this.x);
  }
}
const CUT = .11, SETTLE = .13; // seconds: blade through the cut, then back to the hand

export class Blade {
  constructor(id) { this.id = id; this.t = -1e9; this.reset(); }
  reset() { this.f = { x: new Euro(4, .02), y: new Euro(4, .02), a: new Euro(3, 1.2), z: new Euro(1.5, .5) }; this.v = [0, 0]; this.w = 0; this.ang = null; this.shown = null; this.swing = null; this.path = []; this.armed = true; this.stick = null; }
  get awake() { return this.t; }

  /** hand landmarks (camera fractions) captured at time t. */
  see(h, view, t) {
    const { ox, oy, vw, vh, scale, mirror, W } = view, p = h.raw.map(q => [mirror ? W - (ox + q.x * vw * scale) : ox + q.x * vw * scale, oy + q.y * vh * scale, q.z * vw * scale]);
    const mid = (...i) => [0, 1, 2].map(k => i.reduce((s, j) => s + p[j][k], 0) / i.length), sub = (a, b) => a.map((v, i) => v - b[i]);
    if (t - this.t > 600) this.reset(); this.gapFrom = this.t;
    const dt = Math.min(.25, Math.max(.012, (t - this.t) / 1000)), g = mid(5, 9, 13, 17, 6, 10, 14, 18), ax = norm(sub(mid(5, 5, 6), mid(17, 17, 18)));
    this.stick = h.stick && { ...h.stick, ang: mirror ? Math.PI - h.stick.ang : h.stick.ang };
    const raw = this.stick ? this.stick.ang : Math.atan2(ax[1], ax[0]), px = this.x, py = this.y, pa = this.ang;
    const near = pa === null ? raw : pa + wrap(raw - pa); // keep the angle continuous
    this.x = this.f.x.f(g[0], dt); this.y = this.f.y.f(g[1], dt); this.ang = this.f.a.f(near, dt); this.z = this.f.z.f(this.stick ? 0 : Math.max(-.6, Math.min(.6, ax[2] * .7)), dt);
    if (t - this.gapFrom > 140) { this.v = [0, 0]; this.w = 0; } // found again after a blur: the jump is not a speed
    else if (pa !== null) { const k = .6; this.v[0] += ((this.x - px) / dt - this.v[0]) * k; this.v[1] += ((this.y - py) / dt - this.v[1]) * k; this.w += ((this.ang - pa) / dt - this.w) * k; }
    const e = sub(p[9], p[0]); this.edge = Math.atan2(e[1], e[0]);
    this.reach = Math.max(Math.hypot(...sub(p[9], p[0])), Math.hypot(...sub(p[5], p[17])) * 1.15); this.t = t; this.raw = h.raw;
  }

  /** Centre of movement in screen pixels. Returns the direction when a swing has just begun. */
  feel(b, now, M) {
    const P = this.path; if (P.length && now - P[P.length - 1].t > 140) P.length = 0;
    if (!b || b.area < .003) { if (!b || b.area < .0015) { P.length = 0; this.armed = true; } return null; }
    P.push({ x: b.x, y: b.y, t: now }); if (P.length > 4) P.shift();
    if (P.length < 3) return null;
    const [p, q, r] = P.slice(-3), step = (a, c) => { const dt = Math.max(.012, (c.t - a.t) / 1000); return [(c.x - a.x) / dt / M, (c.y - a.y) / dt / M]; };
    const s1 = step(p, q), s2 = step(q, r), n1 = Math.hypot(...s1), n2 = Math.hypot(...s2), same = (s1[0] * s2[0] + s1[1] * s2[1]) / (n1 * n2 || 1);
    const u = norm([s1[0] * .3 + s2[0] * .7, s1[1] * .3 + s2[1] * .7]);
    if (this.swing) { // the direction sharpens during the first frames of the cut
      const c = this.swing.u; if (now - this.swing.t0 < 80 && u[0] * c[0] + u[1] * c[1] > .3 && n2 > 1) this.swing.u = norm([c[0] * .35 + u[0] * .65, c[1] * .35 + u[1] * .65]);
      if (u[0] * c[0] + u[1] * c[1] < -.3 && now - this.swing.t0 > 160) this.armed = true;
      return null;
    }
    if (n2 < .5) this.armed = true;
    const dot = this.last ? u[0] * this.last[0] + u[1] * this.last[1] : 1; if (dot < 0) this.armed = true;
    if (!this.armed || P.length < 4 || same < .7 || this.again(u, now)) return null;
    const s0 = step(P[0], p), n0 = Math.hypot(...s0); // three steps in a row the same way: swaying never manages that
    if (n0 < .7 || (s0[0] * s1[0] + s0[1] * s1[1]) / (n0 * n1) < .6) return null;
    return n1 > .8 && n2 > 1 && Math.max(n0, n1, n2) > (this.calm(u, now) ? 4.3 : 1.8) ? u : null;
  }
  /** The tail of the swing just played, not a new one. */
  again(u, now) { return !!this.last && now - this.lastT < 420 && u[0] * this.last[0] + u[1] * this.last[1] > .3; }
  /** Lifting the sword to strike, or bringing it back straight after, is a gentler movement than a cut: ask for more speed. */
  calm(u, now) { return u[1] < -.4 || (!!this.last && u[0] * this.last[0] + u[1] * this.last[1] < -.3 && now - this.lastT < 650); }
  /** An unhurried swing, or a view where everything moves (rear camera): go by the tracked hand itself. */
  glide(now, M) {
    const s = Math.hypot(...this.v) / M, u = norm(this.v); if (s < .5 || (this.last && u[0] * this.last[0] + u[1] * this.last[1] < 0)) this.armed = true;
    return !this.swing && this.armed && !this.again(u, now) && now - this.t < 200 && s > (this.calm(u, now) ? 3.4 : 1.5) ? u : null;
  }

  appear(x, y) { this.shown = { x, y, ang: this.shown?.ang ?? -Math.PI / 2 }; if (this.ang === null) { this.x = x; this.y = y; this.ang = -Math.PI / 2; this.z = 0; this.edge = 0; } }

  /** side: +1 / -1 picks which side of the hand the blade passes. */
  cut(u, now, side) { const s = this.shown; this.swing = { u, t0: now, side, a0: s.ang, x: s.x, y: s.y, hit: new Set(), n: 0 }; this.armed = false; this.last = u; this.lastT = now; }

  /** Pose for this instant. */
  pose(now, dt, M) {
    if (this.ang === null) return null;
    const lead = Math.min(.085, Math.max(0, (now - this.t) / 1000)) * .85, tx = this.x + this.v[0] * lead, ty = this.y + this.v[1] * lead, ta = this.ang + Math.max(-9, Math.min(9, this.w)) * lead;
    const s = this.shown ||= { x: tx, y: ty, ang: ta }, k = 1 - Math.exp(-dt * 38); let edge = this.edge, z = this.z;
    if (this.swing) {
      const w = this.swing, T = (now - w.t0) / 1000, ua = Math.atan2(w.u[1], w.u[0]), mid = ua - w.side * Math.PI / 2, end = mid + w.side * 1.25;
      let from = w.a0, turn = ((end - from) * w.side) % (2 * Math.PI); if (turn < 0) turn += 2 * Math.PI;
      if (turn > 4.2 || turn < 1.5) { from = mid - w.side * 1.1; turn = 2.35; }
      const q = Math.min(1, T / CUT), e = q * q * (3 - 2 * q); // at mid-cut the tip travels exactly along u
      s.ang = from + w.side * turn * e; s.x = w.x + w.u[0] * M * .26 * e; s.y = w.y + w.u[1] * M * .26 * e; edge = ua; z = 0;
      if (T > CUT + SETTLE || (q === 1 && now - this.t < 60 && T > CUT + .04)) { this.swing = null; s.ang = ta + wrap(s.ang - ta); }
    } else { s.x += (tx - s.x) * k; s.y += (ty - s.y) * k; s.ang += wrap(ta - s.ang) * k; }
    const flat = Math.sqrt(1 - z * z);
    return { id: this.id, x: s.x, y: s.y, a: [Math.cos(s.ang) * flat, Math.sin(s.ang) * flat, z], e: [Math.cos(edge), Math.sin(edge), 0], palm: M * .085, t: now };
  }
}
