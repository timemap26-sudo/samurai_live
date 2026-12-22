// Looks for a real stick held in the fist: a thin straight band, different from what is on
// both sides of it, that leaves the hand roughly along the knuckles.
export const SIZE = 176, REACH = 5.2; // patch pixels; patch half-width in palm lengths
const CONE = 50 * Math.PI / 180;

/** px: RGBA of a SIZE×SIZE patch centred on the grip. axis: knuckle direction (radians, little → index finger). expect: where it was last seen, if known. */
export function findStick(px, axis, expect = null) {
  const N = SIZE, mid = N / 2, palm = N / 2 / REACH, r0 = palm * 1.0, r1 = mid - 3, need = palm * 2.3;
  const at = (x, y) => ((y | 0) * N + (x | 0)) * 4;
  const diff = (i, j) => Math.abs(px[i] - px[j]) + Math.abs(px[i + 1] - px[j + 1]) + Math.abs(px[i + 2] - px[j + 2]);
  function trace(ang, off, half, step) {
    const c = Math.cos(ang), s = Math.sin(ang), nx = -s, ny = c, g = half + 2.2;
    let sum = 0, ok = 0, n = 0, miss = 0, last = 0, lastSum = 0, lastOk = 0, lastN = 0, pr = -1;
    for (let r = r0; r < r1; r += step) {
      const x = mid + c * r + nx * off, y = mid + s * r + ny * off;
      if (x < 9 || y < 9 || x > N - 10 || y > N - 10) break;
      const m = at(x, y), e1 = at(x + nx * half * .55, y + ny * half * .55), e2 = at(x - nx * half * .55, y - ny * half * .55);
      const o1 = at(x + nx * g, y + ny * g), o2 = at(x - nx * g, y - ny * g);
      const edge = Math.min(diff(m, o1), diff(m, o2)), flat = diff(e1, e2), along = pr < 0 ? 0 : diff(m, pr);
      n++;
      if (edge > 42 && edge > flat * 1.5 && along < 110) { ok++; miss = 0; sum += Math.min(edge, 160); last = r; lastSum = sum; lastOk = ok; lastN = n; pr = m; }
      else if (++miss * step > palm * .75) break;
    }
    if (last < need || lastOk / lastN < .72) return null;
    return { ang, off, half, len: last / palm, score: lastSum * step * (lastOk / lastN) };
  }
  let best = null;
  const tryAt = (a, o, h, st, k) => { const t = trace(a, o, h, st); if (t) { t.score *= k; if (expect !== null) { const d = Math.sin((a - expect) / 2) * 2; t.score *= 1 + .8 * Math.exp(-d * d / .03); } if (!best || t.score > best.score) best = t; } };
  for (const [flip, w] of [[0, 1], [Math.PI, .6]]) for (let d = -CONE; d <= CONE; d += .05) for (let o = -.4; o <= .41; o += .1) for (const h of [1.3, 2.6, 4.4])
    tryAt(axis + flip + d, o * palm, h, 2, w * (1 - .35 * Math.abs(d) / CONE));
  if (!best) return null;
  const b = best; best = null;
  for (let d = -.05; d <= .051; d += .0125) for (let o = -1.5; o <= 1.6; o += .75) tryAt(b.ang + d, b.off + o, b.half, 1, 1);
  return best || b;
}
