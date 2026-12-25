// Finds the hand in every camera frame without waiting for the hand model, and through motion blur.
// The model tells us what colour the hand is; pixels that have that colour now and did not a frame ago
// are where the hand has just arrived. Sleeves, the body and the background do not pass that test.
export const LONG = 192;
const KEEP = 8;

/** How much pixel j looks like colour c (chroma and brightness), 0…1. */
const like = (px, j, c) => { const s = px[j] + px[j + 1] + px[j + 2] + 1, a = (px[j] / s - c[0]) / .045, b = (px[j + 1] / s - c[1]) / .028, d = (s - c[2]) / (60 + c[2] * .6); return Math.exp(-(a * a + b * b + d * d) * .5); };
export const unlike = (a, b) => Math.hypot((a[0] - b[0]) / .045, (a[1] - b[1]) / .028, (a[2] - b[2]) / (60 + b[2] * .6));

export class Motion {
  constructor() { this.frames = []; this.noise = 2; this.still = null; this.skin = null; }
  reset() { this.frames.length = 0; this.still = null; }
  /** Grab a small copy of the camera picture. */
  grab(src, vw, vh, t, keep) {
    const k = LONG / Math.max(vw, vh), w = Math.round(vw * k), h = Math.round(vh * k);
    if (!this.cv) { this.cv = document.createElement('canvas'); this.c = this.cv.getContext('2d', { willReadFrequently: true, alpha: false }); }
    if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; this.reset(); }
    this.c.drawImage(src, 0, 0, w, h); this.feed(this.c.getImageData(0, 0, w, h).data, w, h, t, keep);
  }
  /** keep: places where hands are, which must never become part of the still background. px: RGBA. Everything below works in units of the picture height, so x runs 0…aspect. */
  feed(px, w, h, t, keep = []) {
    const old = this.frames[this.frames.length - 1], n = w * h, diff = new Float32Array(n), f = { px, w, h, t, diff, moving: 0 };
    if (old && old.w === w && old.h === h) {
      const q = old.px; let r = 0, g = 0, b = 0, m = 0;
      for (let i = 0; i < n * 4; i += 16) { r += px[i] - q[i]; g += px[i + 1] - q[i + 1]; b += px[i + 2] - q[i + 2]; m++; }
      r /= m; g /= m; b /= m; // exposure changes shift the whole picture at once
      const thr = 5 + this.noise * 2.2; let quiet = 0, qn = 0;
      for (let i = 0, j = 0; i < n; i++, j += 4) {
        const d = (Math.abs(px[j] - q[j] - r) + Math.abs(px[j + 1] - q[j + 1] - g) + Math.abs(px[j + 2] - q[j + 2] - b)) / 3;
        if (d > thr) { diff[i] = Math.min(50, d - thr); f.moving++; } else { quiet += d; qn++; }
      }
      // Skin that stays put (the face) is remembered for a long time, even while the arm covers it.
      const F = this.face; if (this.skin) for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
        if (!diff[i] && !keep.some(k => (x / h - k.x) ** 2 + (y / h - k.y) ** 2 < k.r * k.r) && like(px, i * 4, this.skin) > .4) F[i] = Math.min(1, F[i] + .06); else if (F[i]) F[i] *= .998;
      }
      // Slowly learnt background. A face coming back into view behind the arm is skin and is new, but it is not the hand.
      const S = this.still, A = this.sure; for (let y = 0, i = 0, j = 0; y < h; y++) for (let x = 0; x < w; x++, i++, j += 4) {
        if (diff[i] || keep.some(k => (x / h - k.x) ** 2 + (y / h - k.y) ** 2 < k.r * k.r)) continue;
        const k = A[i] < 12 ? 1 / ++A[i] : .015; S[j] += (px[j] - S[j]) * k; S[j + 1] += (px[j + 1] - S[j + 1]) * k; S[j + 2] += (px[j + 2] - S[j + 2]) * k;
      }
      if (qn) this.noise += (Math.min(8, quiet / qn) - this.noise) * .08;
      f.moving /= n;
    }
    if (!this.still) { this.still = Float32Array.from(px); this.sure = new Uint8Array(n); this.face = new Float32Array(n); }
    this.frames.push(f); if (this.frames.length > KEEP) this.frames.shift();
  }
  /** A hand turned up here: whatever we thought the background was, it was the hand. */
  forget(z) { const f = this.last; if (f) for (let y = 0, i = 0; y < f.h; y++) for (let x = 0; x < f.w; x++, i++) if ((x / f.h - z.x) ** 2 + (y / f.h - z.y) ** 2 < z.r * z.r) this.sure[i] = this.face[i] = 0; }
  get last() { return this.frames[this.frames.length - 1]; }
  at(t) { let b = null; for (const f of this.frames) if (!b || Math.abs(f.t - t) < Math.abs(b.t - t)) b = f; return b; }

  /** Colour of the hand (chroma + brightness) from a few points on it. */
  colour(points, t) {
    const f = this.at(t); if (!f) return null; let r = 0, g = 0, b = 0, n = 0;
    for (const [x, y] of points) for (let a = -1; a <= 1; a++) for (let c = -1; c <= 1; c++) {
      const X = Math.round(x * f.h) + a, Y = Math.round(y * f.h) + c; if (X < 0 || Y < 0 || X >= f.w || Y >= f.h) continue;
      const j = (Y * f.w + X) * 4; r += f.px[j]; g += f.px[j + 1]; b += f.px[j + 2]; n++;
    }
    if (!n) return null; const s = r + g + b + 1; return [r / s, g / s, s / n];
  }

  /**
   * Where did the hand arrive? guess: expected position; palm: hand size; skin: colour() result;
   * sleeve: colour() of the arm behind it; avoid: position of the other hand, if any. → { x, y, mass } or null when nothing fitting moved.
   */
  locate(guess, palm, skin, sleeve, avoid) {
    const f = this.last; if (!f || !skin || f.moving > .6) return null;
    const { w, h, px, diff } = f, S = this.still, A = this.sure, n = w * h, map = this.map?.length === n ? this.map : (this.map = new Float32Array(n)), R = Math.max(2, Math.round(palm * h * .75));
    const sum = this.sum?.length === (w + 1) * (h + 1) ? this.sum : (this.sum = new Float32Array((w + 1) * (h + 1)));
    for (let y = 0, i = 0; y < h; y++) {
      let row = 0;
      for (let x = 0; x < w; x++, i++) {
        let v = 0;
        if (diff[i]) {
          const j = i * 4;
          const e = (Math.abs(px[j] - S[j]) + Math.abs(px[j + 1] - S[j + 1]) + Math.abs(px[j + 2] - S[j + 2])) / 3, k = like(px, j, skin);
          v = diff[i] * k * (A[i] < 12 ? 1 : Math.min(1, e / 24)) * (1 - .92 * this.face[i]); if (sleeve) v *= k / (k + like(px, j, sleeve) + .02);
          if (avoid) { const X = x / h, Y = y / h, p = (X - avoid.x) ** 2 + (Y - avoid.y) ** 2, q = (X - guess.x) ** 2 + (Y - guess.y) ** 2; if (p < q) v *= .1; }
        }
        map[i] = v; row += v; sum[(y + 1) * (w + 1) + x + 1] = sum[y * (w + 1) + x + 1] + row;
      }
    }
    const box = (x, y, r) => { const x0 = Math.max(0, x - r), y0 = Math.max(0, y - r), x1 = Math.min(w, x + r + 1), y1 = Math.min(h, y + r + 1), W = w + 1; return sum[y1 * W + x1] - sum[y0 * W + x1] - sum[y1 * W + x0] + sum[y0 * W + x0]; };
    const gx = guess.x * h, gy = guess.y * h, far = 2 * (guess.reach * h) ** 2, cap = R * R * 14; let best = 0, bx = 0, by = 0;
    for (let y = 0; y < h; y += 2) for (let x = 0; x < w; x += 2) { const v = Math.min(box(x, y, R), cap) * Math.exp(-((x - gx) ** 2 + (y - gy) ** 2) / far); if (v > best) { best = v; bx = x; by = y; } }
    let mass = 0;
    for (let k = 0; k < 3; k++) { // settle on the middle of the patch
      let sx = 0, sy = 0, m = 0; const r = R + 1, x0 = Math.max(0, Math.round(bx) - r), x1 = Math.min(w - 1, Math.round(bx) + r), y0 = Math.max(0, Math.round(by) - r), y1 = Math.min(h - 1, Math.round(by) + r);
      for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) { const v = map[y * w + x]; m += v; sx += v * x; sy += v * y; }
      if (!m) return null; bx = sx / m; by = sy / m; mass = m;
    }
    return { x: (bx + .5) / h, y: (by + .5) / h, mass: mass / (Math.PI * R * R) };
  }
}
