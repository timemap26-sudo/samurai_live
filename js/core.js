// Hand model + stick finder. Runs inside worker.js, or on the page when workers cannot be used.
import { findStick, SIZE, REACH } from './stick.js';
const wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
const canvas = (w, h) => { if (typeof OffscreenCanvas !== 'undefined') return new OffscreenCanvas(w, h); const c = document.createElement('canvas'); c.width = w; c.height = h; return c; };
const clock = () => performance.now();

export class Detector {
  constructor(HandLandmarker, fileset, model) {
    Object.assign(this, { HandLandmarker, fileset, model, one: null, two: null, pair: false, tile: 0, tile2: 0, pairT: 0, scoutT: 0, scoutN: 0, stamp: 0, slots: [], delegate: '', ms: 0, fails: 0 });
    this.patch = canvas(SIZE, SIZE); this.pctx = this.patch.getContext('2d', { willReadFrequently: true, alpha: false });
    this.zoom = canvas(512, 512); this.zctx = this.zoom.getContext('2d', { alpha: false });
  }
  make(delegate, numHands) {
    return this.HandLandmarker.createFromOptions(this.fileset, { baseOptions: { modelAssetBuffer: this.model.slice(), delegate }, runningMode: 'VIDEO', numHands,
      minHandDetectionConfidence: .3, minHandPresenceConfidence: .3, minTrackingConfidence: .3 });
  }
  /** Which of GPU and CPU is quicker differs a lot between devices, so time both. */
  async init(only) {
    let best = null; const c = canvas(640, 360), x = c.getContext('2d'); x.fillStyle = '#987'; x.fillRect(0, 0, 640, 360);
    for (const d of only ? [only] : ['GPU', 'CPU']) try {
      const l = await this.make(d, 1); let ms = 0;
      if (!only) for (let i = 0; i < 6; i++) { const t = clock(); l.detectForVideo(c, ++this.stamp); if (i > 1) ms += (clock() - t) / 4; }
      if (!best || ms < best.ms) { best?.l.close(); best = { l, d, ms }; } else l.close();
    } catch (e) { console.warn(d + ' tracking unavailable', e); }
    if (!best) throw new Error('no hand tracking');
    this.one = best.l; this.delegate = best.d;
  }
  reset() { this.slots.length = 0; this.tile = this.tile2 = 0; this.pair = false; this.scoutN = 0; }

  crop(src, vw, vh, tile) {
    const sq = Math.min(vw, vh), k = [0, .5, 0, 1][tile];
    return tile ? { x: (vw - sq) * k, y: (vh - sq) * k, w: sq, h: sq } : { x: 0, y: 0, w: vw, h: vh };
  }
  look(model, src, vw, vh, tile) {
    const c = this.crop(src, vw, vh, tile);
    if (tile) this.zctx.drawImage(src, c.x, c.y, c.w, c.h, 0, 0, 512, 512);
    this.stamp = Math.max(this.stamp + 1, clock());
    return model.detectForVideo(tile ? this.zoom : src, this.stamp).landmarks.map(l => l.map(q => ({ x: (c.x + q.x * c.w) / vw, y: (c.y + q.y * c.h) / vh, z: q.z * c.w / vw })));
  }
  /**
   * One hand is followed by the quick single-hand model. Every so often the two-hand model takes a
   * look; it only takes over while it really sees two, because searching for a missing hand is slow.
   */
  detect(src, vw, vh, now) {
    const t0 = clock(); let hands;
    if (this.pair) {
      hands = this.look(this.two, src, vw, vh, this.tile2);
      if (hands.length > 1) this.pairT = now; else if (now - this.pairT > 500) { this.pair = false; this.tile = this.tile2; this.scoutT = now; }
    } else {
      hands = this.look(this.one, src, vw, vh, this.tile);
      if (!hands.length) this.tile = (this.tile + 1) % 4; // a distant fist is tiny: try square close-ups in turn
      else if (this.two && now - this.scoutT > 900) {
        this.tile2 = this.scoutN % 4 < 2 ? 0 : this.tile || 1; const h = this.look(this.two, src, vw, vh, this.tile2);
        if (h.length > 1) { hands = h; this.pair = true; this.pairT = now; } else if (++this.scoutN % 2 === 0) this.scoutT = now;
      } else if (!this.two && !this.making) { this.making = true; this.make(this.delegate, 2).then(l => { this.two = l; }, () => {}); }
    }
    const out = this.identify(hands, src, vw, vh, now); this.ms += (clock() - t0 - this.ms) * .1; return out;
  }
  identify(raws, src, vw, vh, now) {
    const list = raws.map(raw => {
      const at = i => [raw[i].x * vw, raw[i].y * vh], g = [0, 0]; for (const i of [5, 9, 13, 17, 6, 10, 14, 18]) { const q = at(i); g[0] += q[0] / 8; g[1] += q[1] / 8; }
      const a = at(5), b = at(17), w = at(0), m = at(9);
      return { raw, g, axis: Math.atan2(a[1] - b[1], a[0] - b[0]), palm: Math.max(Math.hypot(m[0] - w[0], m[1] - w[1]), Math.hypot(a[0] - b[0], a[1] - b[1]) * 1.15) };
    });
    const pairs = [], used = new Set(), mine = new Map();
    for (const h of list) for (const s of this.slots) if (now - s.t < 700) { const d = Math.hypot(s.x - h.g[0], s.y - h.g[1]); if (d < Math.max(vw, vh) * .5) pairs.push([d, h, s]); }
    for (const [, h, s] of pairs.sort((a, b) => a[0] - b[0])) if (!mine.has(h) && !used.has(s)) { mine.set(h, s); used.add(s); }
    const out = [];
    for (const h of list) {
      let s = mine.get(h);
      if (!s) {
        s = this.slots.find(c => !used.has(c) && now - c.t >= 700);
        if (!s) { if (this.slots.length >= 2) continue; s = { id: this.slots.length }; this.slots.push(s); }
        Object.assign(s, { conf: 0, rel: 0, len: 0, held: false, found: null, moves: false, from: null }); used.add(s);
      }
      s.t = now; s.x = h.g[0]; s.y = h.g[1];
      out.push({ id: s.id, raw: h.raw, stick: this.stick(s, h, src, vh) });
    }
    return out;
  }
  /**
   * Real stick in the fist? Needs several agreeing frames, and it must travel or turn with the hand:
   * a door frame or shelf that happens to line up with the fist stays put. A fast swing blurs the stick
   * away, so the last angle between stick and knuckles carries the blade through the blur.
   */
  stick(s, { g, axis, palm }, src, vh) {
    if (palm < 10) return null;
    const R = palm * REACH, c = this.pctx; c.fillStyle = '#000'; c.fillRect(0, 0, SIZE, SIZE); c.drawImage(src, g[0] - R, g[1] - R, R * 2, R * 2, 0, 0, SIZE, SIZE);
    const f = findStick(c.getImageData(0, 0, SIZE, SIZE).data, axis, s.conf > .2 ? axis + s.rel : null);
    if (f) {
      const rel = wrap(f.ang - axis), agree = s.conf > 0 && Math.abs(wrap(rel - s.rel)) < .45;
      if (agree) { s.rel = wrap(s.rel + wrap(rel - s.rel) * .4); s.len += (f.len - s.len) * .2; s.conf = Math.min(1.6, s.conf + .2); }
      else if (s.conf <= .2) {
        if (!s.from || Math.abs(wrap(rel - s.rel)) > .45) { s.moves = false; s.from = [g[0], g[1], f.ang]; } // same stick after a gap keeps its evidence
        s.rel = rel; s.len = f.len; s.conf = .2;
      } else s.conf -= .15;
      if (agree && !s.moves) {
        const [x, y, a0] = s.from, side = q => Math.abs((g[0] - x) * Math.sin(q) - (g[1] - y) * Math.cos(q));
        s.moves = Math.min(side(f.ang), side(a0)) > palm || Math.abs(wrap(f.ang - a0)) > .22;
      }
      s.found = agree ? f.ang : null;
    } else { s.conf = Math.max(0, s.conf - .06); s.found = null; }
    s.held = s.held ? s.conf >= .3 : s.moves && s.conf >= .9;
    return s.held ? { ang: s.found ?? axis + s.rel, len: s.len * palm / vh, seen: s.found !== null } : null;
  }
}
