// One hand: joins the slow, exact hand model with the instant motion sensor into a single path,
// and cuts that path into sword strokes. Lengths are in picture heights, speeds in palms per second.
import { unlike } from './motion.js';
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const TUNE = { on: 26, up: 29, travel: 1.35, turn: .25, drop: .3, mass: .6, stale: 1400 };

export class Hand {
  constructor(id) { this.id = id; this.reset(); }
  reset() { Object.assign(this, { path: [], palm: .09, skin: null, sleeve: null, seen: -1e9, moved: -1e9, stroke: null, ang: null, edge: 0, z: 0, stick: null, raw: null, first: true, mark: null }); }
  get pos() { return this.path[this.path.length - 1]; }
  get known() { return this.path.length > 0; }

  /** Hand model answer for the frame captured at t. Returns a stroke if one went by unseen. aspect = picture width / height. */
  see(h, t, aspect, motion) {
    const p = h.raw.map(q => [q.x * aspect, q.y, q.z * aspect]), mid = (...i) => [0, 1].map(k => i.reduce((s, j) => s + p[j][k], 0) / i.length), dist = (a, b) => Math.hypot(p[a][0] - p[b][0], p[a][1] - p[b][1]);
    const [x, y] = mid(0, 5, 9, 13, 17), size = Math.max(dist(9, 0), dist(5, 17) * 1.15), fresh = t - this.seen > 900;
    this.palm = fresh ? size : this.palm + (size - this.palm) * .15;
    const c = motion.colour([mid(0, 5, 17), mid(5, 9, 13, 17), mid(0, 9)], t); if (c) this.skin = this.skin && !fresh ? this.skin.map((v, i) => v + (c[i] - v) * .1) : c;
    motion.skin = this.skin;
    const [wx, wy] = [p[0][0] - p[9][0], p[0][1] - p[9][1]], n = motion.colour([1.3, 1.7, 2.1].map(k => [p[0][0] + wx * k, p[0][1] + wy * k]), t);
    if (n && this.skin) { const far = unlike(n, this.skin); if (far > 1) this.sleeve = this.sleeve && !fresh ? this.sleeve.map((v, i) => v + (n[i] - v) * .15) : n; else if (fresh) this.sleeve = null; } // bare arms look like the hand: nothing to tell apart
    // the model's place wins for that moment and everything else moves along
    let i = this.path.findIndex(q => q.t >= t - 1);
    if (i < 0 || this.path.length === 0) { this.path.push({ t, x, y, s: 1 }); }
    else { const q = this.path[i], ex = x - q.x, ey = y - q.y, lost = Math.hypot(ex, ey) > this.palm * 1.6; // a small gap is bias and moves the whole path, a large one means we followed the wrong thing
      for (let k = lost ? i : 0; k < this.path.length; k++) { this.path[k].x += ex; this.path[k].y += ey; } if (lost) this.path.splice(0, i); q.s = 1; }
    const ax = [p[5][0] - p[17][0], p[5][1] - p[17][1]], a = h.stick ? h.stick.ang : Math.atan2(ax[1], ax[0]);
    this.stick = h.stick || null; this.ang = this.ang === null || fresh ? a : this.ang + wrap(a - this.ang) * .55;
    this.edge = Math.atan2(p[9][1] - p[0][1], p[9][0] - p[0][0]); this.raw = h.raw; const was = this.mark; this.mark = { x, y, t }; this.seen = t; if (fresh) motion.forget(this.zone);
    // too dark or blurred to follow, but the hand is suddenly somewhere else: that was a cut
    if (!was || t - was.t > 380 || (this.stroke && this.stroke.t > was.t)) return null;
    const dx = (x - was.x) / this.palm, dy = (y - was.y) / this.palm, d = Math.hypot(dx, dy); if (d < 3.2 || d / (t - was.t) * 1000 < 13) return null;
    return this.stroke = { u: [dx / d, dy / d], t, from: was, peak: d / (t - was.t) * 1500, over: t, end: t, late: true };
  }

  /** Every new camera frame. Follows the hand and returns a stroke object when a cut begins. */
  frame(t, motion, other) {
    const P = this.path, q = this.pos; if (!q || t <= q.t) return null;
    if (t - Math.max(this.seen, this.moved) > TUNE.stale) return null;
    const v = this.velocity(), dt = (t - q.t) / 1000, reach = this.palm * (3.2 + Math.min(6, Math.hypot(v[0], v[1]) * dt * .8));
    const m = motion.locate({ x: q.x + v[0] * dt * this.palm * .8, y: q.y + v[1] * dt * this.palm * .8, reach }, this.palm, this.skin, this.sleeve, other);
    if (m && m.mass > TUNE.mass * Math.min(1, this.skin[2] / 230)) { P.push({ t, x: m.x, y: m.y, s: 0 }); this.moved = t; } else P.push({ t, x: q.x, y: q.y, s: 0 });
    while (P.length > 24) P.shift();
    return this.judge(t);
  }
  /** Areas the motion sensor must not learn as background. */
  get zone() { return this.known ? { x: this.pos.x, y: this.pos.y, r: this.palm * 2 } : null; }
  /** Palms per second over the last step or two. */
  velocity(n = 1) { const P = this.path, a = P[P.length - 1 - n], b = P[P.length - 1]; if (!a || b.t - a.t > 200) return [0, 0]; const d = (b.t - a.t) / 1000 * this.palm; return [(b.x - a.x) / d, (b.y - a.y) / d]; }

  judge(t) {
    const P = this.path, n = P.length; if (n < 3) return null;
    { // one frame that jumped off the line (a face behind the hand, say) shows itself as soon as the next one is back on it
      const [a, b, c] = P.slice(-3), dx = c.x - a.x, dy = c.y - a.y, d = Math.hypot(dx, dy), k = d ? ((b.x - a.x) * dx + (b.y - a.y) * dy) / (d * d) : 0, off = d ? Math.abs((b.x - a.x) * dy - (b.y - a.y) * dx) / d : 0;
      if (d > this.palm * 1.2 && !b.s && (off > d * .45 || k < -.2 || k > 1.2)) { b.x = a.x + dx * .5; b.y = a.y + dy * .5; }
    } const L = this.palm, vel = (a, b) => { const d = Math.max(.008, (b.t - a.t) / 1000) * L; return [(b.x - a.x) / d, (b.y - a.y) / d]; };
    const v = vel(P[n - 2], P[n - 1]), s = Math.hypot(v[0], v[1]), S = this.stroke;
    if (S && !S.over) {
      const along = s ? (v[0] * S.u[0] + v[1] * S.u[1]) / s : 0; S.peak = Math.max(S.peak, s);
      if (s > S.peak * TUNE.drop && along > TUNE.turn) { // still the same cut: its direction gets surer with length
        if (t - S.t < 90) { const a = S.from, b = P[n - 1], d = Math.hypot(b.x - a.x, b.y - a.y); if (d > 0) S.u = [(b.x - a.x) / d, (b.y - a.y) / d]; }
        return null;
      }
      S.over = t;
    }
    // walk back to where this movement began: the last place that was slow or heading elsewhere
    if (s < TUNE.on * .6) return null;
    let i = n - 2, top = s, dir = [v[0] / s, v[1] / s];
    while (i > 0) { const w = vel(P[i - 1], P[i]), k = Math.hypot(w[0], w[1]); if (k < Math.max(5, top * .2) || (w[0] * dir[0] + w[1] * dir[1]) / k < TUNE.turn || P[n - 1].t - P[i - 1].t > 420 || (S && P[i - 1].t < S.end)) break; top = Math.max(top, k); i--; }
    top = 0; const wide = P[n - 1].t - P[n - 2].t < 22 ? 4 : 2; for (let k = Math.max(wide, Math.min(n - 1, i + wide)); k < n; k++) { const w = vel(P[k - wide], P[k]); top = Math.max(top, Math.hypot(w[0], w[1])); } // speed held for two frames, not one noisy step
    const a = P[i], b = P[n - 1], dx = (b.x - a.x) / L, dy = (b.y - a.y) / L, d = Math.hypot(dx, dy), u = [dx / d, dy / d];
    const need = u[1] < -.6 ? TUNE.up : TUNE.on; // lifting the sword is gentler than cutting upward
    if (top < need || d < TUNE.travel || n - 1 - i < (P[n - 1].t - P[n - 2].t < 22 ? 3 : 2)) return null;
    if (S && t - S.over < 260 && u[0] * S.u[0] + u[1] * S.u[1] > .5) return null; // tail of the last cut
    if (S) S.end = 0;
    return this.stroke = { u, t, from: { x: a.x, y: a.y, t: a.t }, peak: top, over: 0, end: b.t };
  }
}
