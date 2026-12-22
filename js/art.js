// Woodblock-style characters, drawn as vector paths.
// Local space: feet at (0,0), y grows downward, a standing adult is about 640 units tall.
export const INK = '#15121d';
const cache = new Map();
const P = s => { let p = cache.get(s); if (!p) cache.set(s, p = new Path2D(s)); return p; };

function part(c, d, fill, shade, shadeFill, lw = 5) {
  const p = P(d);
  c.fillStyle = fill; c.fill(p);
  if (shade) { c.save(); c.clip(p); c.fillStyle = shadeFill; c.fill(P(shade)); c.restore(); }
  if (lw) { c.lineWidth = lw; c.strokeStyle = INK; c.stroke(p); }
}
const line = (c, d, col, lw) => { c.strokeStyle = col; c.lineWidth = lw; c.stroke(P(d)); };
const dot = (c, x, y, r, fill, lw = 0) => {
  c.beginPath(); c.arc(x, y, r, 0, 7); c.fillStyle = fill; c.fill();
  if (lw) { c.lineWidth = lw; c.strokeStyle = INK; c.stroke(); }
};

const KIT = {
  ninja: { cloth: '#31467f', dark: '#1d2a55', leg: '#26366a', legD: '#17214a', sleeve: '#31467f', fore: '#1d2a55', skin: '#f2cda4', hilt: '#e23b22' },
  ronin: { cloth: '#3f8a8c', dark: '#28605f', leg: '#4a3f63', legD: '#312945', sleeve: '#3f8a8c', fore: '#f2cda4', skin: '#f2cda4', hilt: '#f4efe4' },
  samurai: { cloth: '#2d5bb0', dark: '#1c3c7c', leg: '#e9e4d6', legD: '#b9b2a2', sleeve: '#24468c', fore: '#23222e', skin: '#23222e', hilt: '#f0b429' },
  shogun: { cloth: '#cf2f1d', dark: '#8e1a12', leg: '#2a2636', legD: '#191624', sleeve: '#a92316', fore: '#1f1c28', skin: '#1f1c28', hilt: '#f0b429' },
};

function legs(c, k, step, armoured) {
  const a = step * 16, b = -a;
  c.save(); c.translate(0, Math.min(0, a));
  part(c, 'M-92 -30 L-34 -30 L-26 0 L-104 0Z', '#efe9dc', 'M-60 -40H0V0H-60Z', '#bdb5a6');
  part(c, 'M-66 -305 L8 -305 L-14 -34 L-118 -30 Q-104 -170 -66 -305Z', k.leg, 'M-22 -310 L30 -310 L0 -20 L-62 -20Z', k.legD);
  line(c, 'M-60 -260 L-86 -44 M-38 -260 L-54 -44', k.legD, 4);
  if (armoured) part(c, 'M-104 -140 L-34 -140 L-38 -40 L-108 -40Z', k.cloth, 'M-62 -150H0V0H-62Z', k.dark);
  c.restore();
  c.save(); c.translate(0, Math.min(0, b));
  part(c, 'M34 -30 L92 -30 L104 0 L26 0Z', '#efe9dc', 'M62 -40H120V0H62Z', '#bdb5a6');
  part(c, 'M-8 -305 L66 -305 Q104 -170 118 -30 L14 -34Z', k.leg, 'M50 -310 L120 -310 L130 -20 L70 -20Z', k.legD);
  line(c, 'M40 -260 L54 -44 M22 -260 L28 -44', k.legD, 4);
  if (armoured) part(c, 'M34 -140 L104 -140 L108 -40 L38 -40Z', k.cloth, 'M74 -150H130V0H74Z', k.dark);
  c.restore();
}

function limb(c, sx, sy, hx, hy, bend, col, fore, w) {
  const mx = (sx + hx) / 2, my = (sy + hy) / 2, dx = hx - sx, dy = hy - sy, d = Math.hypot(dx, dy) || 1;
  const ex = mx - dy / d * bend, ey = my + dx / d * bend;
  c.lineCap = c.lineJoin = 'round';
  const seg = (x0, y0, x1, y1, lw, s) => { c.beginPath(); c.moveTo(x0, y0); c.lineTo(x1, y1); c.lineWidth = lw; c.strokeStyle = s; c.stroke(); };
  seg(ex, ey, hx, hy, w * .62 + 10, INK); seg(ex, ey, hx, hy, w * .62, fore);
  seg(sx, sy, ex, ey, w + 10, INK); seg(sx, sy, ex, ey, w, col);
}

export function katana(c, x, y, ang, len, hilt, glint = 0) {
  c.save(); c.translate(x, y); c.rotate(ang);
  c.scale(len / 330, 1);
  part(c, 'M34 -9 Q200 -16 338 -34 L344 -22 Q210 6 34 10Z', '#dfe8f2', 'M34 -10 Q200 -16 340 -36 L338 -30 Q210 -5 34 0Z', '#8597b4', 4);
  if (glint) { c.globalAlpha = glint; line(c, 'M40 2 Q200 -4 338 -28', '#fff', 7); c.globalAlpha = 1; }
  c.scale(330 / len, 1);
  part(c, 'M-62 -10 H30 V11 H-62Z', hilt, 'M-62 2H30V12H-62Z', 'rgba(20,16,30,.35)', 4);
  line(c, 'M-48 -9 l14 19 M-26 -9 l14 19 M-4 -9 l14 19', INK, 3);
  part(c, 'M27 -24 h10 v48 h-10Z', '#f0b429', null, null, 4);
  c.restore();
}

function star(c, x, y, r, a) {
  c.save(); c.translate(x, y); c.rotate(a); c.beginPath();
  for (let i = 0; i < 8; i++) { const q = i * Math.PI / 4, R = i % 2 ? r * .34 : r; c.lineTo(Math.cos(q) * R, Math.sin(q) * R); }
  c.closePath(); c.fillStyle = '#aebbd0'; c.fill(); c.lineWidth = Math.max(2, r * .1); c.strokeStyle = INK; c.stroke();
  dot(c, 0, 0, r * .16, INK); c.restore();
}
export const shuriken = star;

const HEAD = {
  ninja(c, k, t) {
    const w = Math.sin(t * 5) * 14;
    c.save(); // scarf tails
    part(c, `M20 -505 Q90 ${-500 + w} 150 ${-540 + w} L166 ${-506 + w} Q100 ${-460 + w} 24 -474Z`, '#e23b22', null, null);
    part(c, `M16 -500 Q80 ${-462 - w} 128 ${-470 - w} L132 ${-436 - w} Q70 ${-430 - w} 10 -470Z`, '#a92316', null, null);
    c.restore();
    part(c, 'M-50 -560 Q-54 -628 0 -632 Q54 -628 50 -560 Q48 -500 0 -492 Q-48 -500 -50 -560Z', k.cloth, 'M10 -640H70V-480H-10 Q34 -540 10 -640Z', k.dark);
    part(c, 'M-41 -582 Q0 -594 41 -582 L38 -550 Q0 -542 -38 -550Z', k.skin, null, null, 4);
    line(c, 'M-34 -580 L-9 -569 M34 -580 L9 -569', INK, 7);
    dot(c, -19, -562, 6, INK); dot(c, 19, -562, 6, INK);
    part(c, 'M-60 -506 Q0 -476 60 -506 L56 -468 Q0 -442 -56 -468Z', '#e23b22', 'M0 -510H70V-440H0Z', '#a92316');
  },
  ronin(c, k) {
    part(c, 'M-38 -570 H38 Q42 -506 0 -490 Q-42 -506 -38 -570Z', k.skin, 'M8 -580H50V-480H0Z', '#c99468');
    line(c, 'M-16 -516 Q0 -524 16 -516', INK, 5);
    line(c, 'M-26 -506 L-20 -496 M26 -506 L20 -496 M0 -502 V-494', INK, 3);
    line(c, 'M-36 -560 L-4 -488 L36 -560', '#e23b22', 5);
    part(c, 'M-122 -556 Q-60 -640 0 -664 Q60 -640 122 -556 Q0 -524 -122 -556Z', '#eab852', 'M10 -670 Q80 -620 140 -550 L30 -520 Q50 -600 10 -670Z', '#b67f2c');
    line(c, 'M0 -660 L-70 -551 M0 -660 L-24 -544 M0 -660 L26 -544 M0 -660 L76 -551', '#8f5f1d', 3);
  },
  samurai(c, k) {
    helm(c, '#2b2a38', '#17161f', '#2d5bb0', '#1c3c7c');
    menpo(c, '#b3261a', '#741510');
    part(c, 'M-58 -690 Q-52 -628 0 -620 Q52 -628 58 -690 Q30 -652 0 -650 Q-30 -652 -58 -690Z', '#f0b429', 'M0 -700H70V-610H0Z', '#b97a14', 4);
  },
  shogun(c, k) {
    helm(c, '#1f1c28', '#0e0c14', '#cf2f1d', '#8e1a12');
    menpo(c, '#f4efe4', '#b9b2a2', true);
    part(c, 'M-26 -622 Q-110 -650 -104 -764 Q-62 -690 -10 -664Z', '#f0b429', 'M-60 -650 L-104 -764 L-20 -640Z', '#b97a14', 4);
    part(c, 'M26 -622 Q110 -650 104 -764 Q62 -690 10 -664Z', '#f0b429', 'M60 -650 L104 -764 L120 -600Z', '#b97a14', 4);
    dot(c, 0, -640, 24, '#e23b22', 4);
  },
};
function helm(c, a, b, l, ld) {
  part(c, 'M-60 -590 L-112 -500 Q-70 -478 -44 -492 L-40 -560Z', l, null, null);
  part(c, 'M60 -590 L112 -500 Q70 -478 44 -492 L40 -560Z', ld, null, null);
  line(c, 'M-76 -562 L-46 -548 M-92 -532 L-46 -520 M76 -562 L46 -548 M92 -532 L46 -520', '#f4efe4', 4);
  part(c, 'M-64 -580 Q-66 -664 0 -668 Q66 -664 64 -580 Q0 -604 -64 -580Z', a, 'M14 -680H80V-570H34 Q40 -640 14 -680Z', b);
  line(c, 'M0 -664 V-602 M-28 -656 L-32 -596 M28 -656 L32 -596', '#5b5970', 3);
}
function menpo(c, a, b, oni) {
  part(c, 'M-44 -588 Q0 -602 44 -588 L42 -520 Q24 -486 0 -484 Q-24 -486 -42 -520Z', INK, null, null);
  part(c, 'M-44 -556 Q-20 -548 0 -556 Q20 -548 44 -556 L40 -516 Q24 -482 0 -480 Q-24 -482 -40 -516Z', a, 'M8 -560H50V-470H4Z', b, 4);
  line(c, 'M-22 -512 Q0 -524 22 -512', INK, 6);
  if (oni) part(c, 'M-20 -513 l6 20 l7 -22Z M20 -513 l-6 20 l-7 -22Z', '#f0b429', null, null, 2);
  line(c, 'M-32 -582 L-8 -569 M32 -582 L8 -569', oni ? '#f0b429' : '#f4efe4', 6);
  line(c, 'M-26 -567 h12 M26 -567 h-12', '#ffdf6b', 5);
}

function torso(c, k, type) {
  if (type === 'samurai' || type === 'shogun') {
    for (const [x, sh] of [[-78, k.cloth], [-26, k.cloth], [26, k.dark]])
      part(c, `M${x} -306 h52 l${x < -30 ? -14 : x > 0 ? 14 : 0} 92 h-56Z`, sh, null, null, 4);
    line(c, 'M-86 -270 H86 M-90 -240 H90', '#f0b429', 4);
    part(c, 'M-80 -484 Q0 -500 80 -484 L70 -300 H-70Z', k.cloth, 'M24 -500H100V-290H14Z', k.dark);
    line(c, 'M-72 -440 H72 M-71 -404 H71 M-70 -368 H70 M-70 -334 H70', '#f4efe4', 5);
    line(c, 'M-52 -484 V-304 M-18 -488 V-304 M18 -488 V-304 M52 -484 V-304', INK, 2.5);
    part(c, 'M-76 -326 H76 V-296 H-76Z', type === 'shogun' ? '#f0b429' : '#f4efe4', null, null, 4);
  } else {
    part(c, 'M-74 -480 Q0 -506 74 -480 L70 -296 H-70Z', k.cloth, 'M22 -510H100V-280H34Z', k.dark);
    if (type === 'ronin') {
      part(c, 'M-26 -492 L0 -410 L26 -492Z', k.skin, null, null, 4);
      line(c, 'M-34 -490 L22 -330 M34 -490 L-2 -404', '#f4efe4', 9);
    } else {
      line(c, 'M-40 -488 L34 -330 M40 -488 L4 -412', k.dark, 9);
      line(c, 'M-60 -470 L56 -330', '#8f7440', 10);
    }
    part(c, 'M-74 -332 H74 V-294 H-74Z', type === 'ninja' ? '#e23b22' : '#eab852', 'M20 -340H90V-290H20Z', type === 'ninja' ? '#a92316' : '#b67f2c', 4);
  }
}
function pads(c, k) {
  for (const s of [-1, 1]) {
    c.save(); c.scale(s, 1); c.translate(74, -488); c.rotate(-.12);
    part(c, 'M-10 0 H62 L70 118 H-4Z', s < 0 ? k.cloth : k.dark, null, null);
    line(c, 'M-6 28 H62 M-4 56 H64 M-2 84 H66', '#f4efe4', 5); c.restore();
  }
}

/** pose: hx,hy = sword hand; ang = blade angle; step = -1..1; len; glint; star */
export function drawFighter(c, type, pose, t) {
  const k = KIT[type], heavy = type === 'samurai' || type === 'shogun';
  c.save(); c.lineJoin = c.lineCap = 'round';
  legs(c, k, pose.step || 0, heavy);
  c.translate(0, Math.abs(pose.step || 0) * -6);
  c.rotate(pose.lean || 0);
  torso(c, k, type);
  const { hx, hy, ang } = pose, ux = Math.cos(ang), uy = Math.sin(ang);
  const back = hy < -520; // arms overhead: draw the head in front of them
  const armsAndBlade = () => {
    const w = heavy ? 46 : type === 'ronin' ? 58 : 42;
    let lx = hx - ux * 44, ly = hy - uy * 44;
    if (pose.star != null) { lx = -112 - pose.star * 30; ly = -500 - pose.star * 90; }
    katana(c, hx, hy, ang, pose.len || 330, k.hilt, pose.glint || 0);
    limb(c, -70, -458, lx, ly, back ? -40 : 34, k.sleeve, k.fore, w);
    limb(c, 70, -458, hx, hy, back ? 40 : -34, k.dark, k.fore, w);
    if (heavy) pads(c, k);
    dot(c, lx, ly, 19, k.skin, 5); dot(c, hx, hy, 19, k.skin, 5);
    if (pose.star != null) star(c, lx - 6, ly - 22, 36, t * 9);
  };
  if (back) { armsAndBlade(); HEAD[type](c, k, t); } else { HEAD[type](c, k, t); armsAndBlade(); }
  c.restore();
}

export function drawDummy(c, t) {
  c.save(); c.lineJoin = c.lineCap = 'round'; c.rotate(Math.sin(t * 1.4) * .012);
  part(c, 'M-14 -640 H14 V0 H-14Z', '#8a5a2b', 'M2 -640H20V0H2Z', '#5e3a18');
  part(c, 'M-190 -468 H190 V-438 H-190Z', '#8a5a2b', 'M-190 -452H190V-430H-190Z', '#5e3a18');
  for (const s of [-1, 1]) { c.save(); c.scale(s, 1); part(c, 'M92 -486 L176 -494 L196 -470 L186 -446 L194 -420 L92 -424Z', s < 0 ? '#f0c765' : '#dba845', null, null); line(c, 'M150 -492 V-422', '#e23b22', 9); c.restore(); }
  part(c, 'M-76 -500 Q0 -524 76 -500 L88 -210 L62 -176 L44 -206 L18 -166 L-8 -204 L-34 -170 L-54 -206 L-90 -190Z', '#f0c765', 'M20 -520H110V-150H34Z', '#c98f34');
  line(c, 'M-46 -480 L-52 -240 M-18 -486 L-20 -240 M12 -486 L14 -240 M44 -480 L52 -240', '#a8752a', 4);
  part(c, 'M-80 -400 H80 V-372 H-80Z', '#e23b22', 'M20 -410H90V-360H20Z', '#a92316', 4);
  part(c, 'M-84 -290 H84 V-262 H-84Z', '#e23b22', 'M20 -300H90V-250H20Z', '#a92316', 4);
  part(c, 'M-50 -560 Q-52 -616 0 -620 Q52 -616 50 -560 Q46 -500 0 -498 Q-46 -500 -50 -560Z', '#f4efe4', 'M10 -630H60V-490H0Z', '#c9c1b0');
  line(c, 'M-30 -572 L-12 -554 M-12 -572 L-30 -554 M30 -572 L12 -554 M12 -572 L30 -554', INK, 6);
  line(c, 'M-18 -524 Q0 -534 18 -524', INK, 5);
  part(c, 'M-118 -590 Q-60 -664 0 -686 Q60 -664 118 -590 Q0 -560 -118 -590Z', '#eab852', 'M10 -690 Q80 -650 130 -580 L30 -560 Q50 -630 10 -690Z', '#b67f2c');
  c.restore();
}

/** Title illustration: sun, ridge lines, lone warrior. */
export function drawPoster(c, W, H, t) {
  const g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, '#1b3a78'); g.addColorStop(.62, '#3f78b5'); g.addColorStop(1, '#8fc0d8');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  const wide = W > H, m = Math.min(W, H), cx = wide ? W * .7 : W * .5, base = H * 1.04;
  const s = (wide ? H * .98 : H * .56) / 760, fy = wide ? base : H * .6;
  c.fillStyle = '#e23b22'; c.beginPath(); c.arc(cx, fy - 470 * s, m * (wide ? .4 : .36), 0, 7); c.fill();
  const ridge = (y, amp, f, ph, col) => {
    c.beginPath(); c.moveTo(0, H); for (let x = 0; x <= W + 20; x += 20) c.lineTo(x, y - amp * (.55 * Math.abs(Math.sin(x * f / m + ph)) + .45 * Math.sin(x * f * .37 / m + ph * 2)));
    c.lineTo(W, H); c.fillStyle = col; c.fill();
  };
  const r = wide ? H : H * .72;
  ridge(r * .78, m * .13, 4.2, 1.1, '#5f97c4'); ridge(r * .86, m * .1, 3.1, 2.2, '#2f5e9e'); ridge(r * .95, m * .07, 5, .4, '#1b3a78');
  c.fillStyle = 'rgba(244,239,228,.85)';
  for (let i = 0; i < 3; i++) { const x = ((i * .43 + t * .006) % 1.3 - .15) * W, y = r * (.62 + i * .07); c.beginPath(); c.roundRect(x, y, m * .34, m * .016, 99); c.roundRect(x + m * .07, y + m * .024, m * .28, m * .014, 99); c.fill(); }
  c.save(); c.translate(cx, fy); c.scale(s, s);
  drawFighter(c, 'shogun', { hx: 34, hy: -330 + Math.sin(t * 1.5) * 4, ang: -2.25, len: 400, step: 0, glint: Math.max(0, Math.sin(t * .9)) ** 8 }, t);
  c.restore();
  if (wide) { const q = c.createLinearGradient(0, 0, W * .56, 0); q.addColorStop(0, 'rgba(18,28,64,.88)'); q.addColorStop(.6, 'rgba(18,28,64,.6)'); q.addColorStop(1, 'rgba(18,28,64,0)'); c.fillStyle = q; c.fillRect(0, 0, W * .56, H); }
  if (!wide) { const q = c.createLinearGradient(0, H * .5, 0, H * .62); q.addColorStop(0, 'rgba(22,34,74,0)'); q.addColorStop(1, '#16224a'); c.fillStyle = q; c.fillRect(0, H * .5, W, H * .5); }
}
