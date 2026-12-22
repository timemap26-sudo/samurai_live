// Swing sensor. A fast swing smears the hand until no hand model can see it, but which part of the
// picture is moving, and where to, stays obvious. Runs on a tiny grey copy of every camera frame.
const LONG = 128;
export class Motion {
  constructor() { this.cv = document.createElement('canvas'); this.c = this.cv.getContext('2d', { willReadFrequently: true, alpha: false }); this.prev = null; this.noise = 1; }
  reset() { this.prev = null; }
  /**
   * anchors: hand positions as fractions of the frame; with two, each gets the movement nearer to it.
   * Returns [{ x, y, area }] (fractions), or null when there is nothing to compare or the whole view moved.
   */
  update(src, vw, vh, anchors) {
    const k = LONG / Math.max(vw, vh), w = Math.round(vw * k), h = Math.round(vh * k), n = w * h;
    if (this.cv.width !== w || this.cv.height !== h) { this.cv.width = w; this.cv.height = h; this.prev = null; }
    this.c.drawImage(src, 0, 0, w, h);
    const px = this.c.getImageData(0, 0, w, h).data, cur = new Int16Array(n), prev = this.prev; this.prev = cur;
    let shift = 0;
    for (let i = 0, j = 0; i < n; i++, j += 4) { cur[i] = (px[j] * 77 + px[j + 1] * 150 + px[j + 2] * 29) >> 8; if (prev) shift += cur[i] - prev[i]; }
    if (!prev) return null;
    shift /= n; // exposure changes brighten everything at once
    const two = anchors.length > 1, out = anchors.map(() => ({ x: 0, y: 0, w: 0, area: 0 })), thr = 7 + this.noise * 3;
    let quiet = 0, qn = 0, total = 0;
    for (let y = 0, i = 0; y < h; y++) for (let x = 0; x < w; x++, i++) {
      const d = Math.abs(cur[i] - prev[i] - shift); if (d <= thr) { quiet += d; qn++; continue; }
      let o = out[0];
      if (two) { const X = x / k, Y = y / k, q = a => (a.x * vw - X) ** 2 + (a.y * vh - Y) ** 2; if (q(anchors[1]) < q(anchors[0])) o = out[1]; }
      const g = Math.min(40, d - thr); o.x += g * x; o.y += g * y; o.w += g; o.area++; total++;
    }
    if (qn) this.noise += (Math.min(6, quiet / qn) - this.noise) * .05;
    if (total > n * .38) return null; // the camera itself is moving
    return out.map(o => ({ x: o.w ? (o.x / o.w + .5) / w : 0, y: o.w ? (o.y / o.w + .5) / h : 0, area: o.area / n }));
  }
}
