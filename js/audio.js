// Every sound is synthesised, so there is nothing to download.
let ac, out, sfx, bgm, noise, timer, step = 0, next = 0, bpm = 92, pluckBuf = {};
export let muted = localStorage.getItem('sl.mute') === '1';

export function unlock() {
  if (!ac) {
    const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
    ac = new AC();
    out = ac.createGain(); out.gain.value = muted ? 0 : .9;
    const comp = ac.createDynamicsCompressor(); out.connect(comp); comp.connect(ac.destination);
    sfx = ac.createGain(); sfx.connect(out); bgm = ac.createGain(); bgm.gain.value = .5; bgm.connect(out);
    noise = ac.createBuffer(1, ac.sampleRate, ac.sampleRate);
    const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  if (ac.state !== 'running') ac.resume().catch(() => {});
}
export function setMuted(m) { muted = m; localStorage.setItem('sl.mute', m ? '1' : '0'); if (out) out.gain.value = m ? 0 : .9; }

const env = (g, t, a, peak, d) => { g.gain.setValueAtTime(.0001, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + d); };
function hiss(t, type, f0, f1, q, peak, a, d, dst = sfx) {
  const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain();
  s.buffer = noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(f1, t + a + d);
  env(g, t, a, peak, d); s.connect(f); f.connect(g); g.connect(dst); s.start(t, Math.random() * .5); s.stop(t + a + d + .05);
}
function tone(t, type, f0, f1, peak, a, d, dst = sfx) {
  const o = ac.createOscillator(), g = ac.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(f1, t + a + d);
  env(g, t, a, peak, d); o.connect(g); g.connect(dst); o.start(t); o.stop(t + a + d + .05);
}
function taiko(t, v, dst = sfx, f = 95) { tone(t, 'sine', f * 1.7, f * .55, v, .003, .42, dst); hiss(t, 'lowpass', 900, 200, .7, v * .5, .002, .07, dst); }

/** Kabuki clappers. */
function clack(t, v, dst = sfx) { tone(t, 'triangle', 1480, 1390, v * .5, .001, .07, dst); tone(t, 'sine', 2350, 2300, v * .4, .001, .045, dst); hiss(t, 'highpass', 3000, 2500, .7, v * .3, .001, .02, dst); }

const S = {
  swish: v => { const t = ac.currentTime; hiss(t, 'bandpass', 700, 3600, 1.4, .28 * v, .05, .13); },
  cut: () => { const t = ac.currentTime; hiss(t, 'highpass', 5200, 1800, .8, .5, .002, .16); hiss(t + .02, 'bandpass', 1500, 260, 1, .7, .004, .22); tone(t, 'triangle', 190, 48, .7, .003, .2); },
  clang: () => { const t = ac.currentTime; for (const [f, v, d] of [[1870, .2, .7], [2790, .16, .5], [4130, .12, .4], [5480, .08, .3], [940, .1, .25]]) tone(t, 'sine', f, f * .995, v, .001, d); hiss(t, 'highpass', 6000, 4000, .7, .35, .001, .05); },
  draw: () => { const t = ac.currentTime; hiss(t, 'bandpass', 2200, 7600, 5, .4, .12, .22); tone(t + .28, 'sine', 3300, 3290, .1, .002, .8); tone(t + .28, 'sine', 4980, 4970, .06, .002, .6); },
  warn: () => { const t = ac.currentTime; tone(t, 'sine', 2600, 2620, .1, .002, .28); },
  hurt: () => { const t = ac.currentTime; taiko(t, 1, sfx, 70); hiss(t, 'lowpass', 1800, 200, 1, .6, .002, .25); },
  drum: () => { const t = ac.currentTime; taiko(t, .9); taiko(t + .16, .6); taiko(t + .32, 1.1, sfx, 80); },
  throw: () => { const t = ac.currentTime; for (let i = 0; i < 4; i++) hiss(t + i * .07, 'bandpass', 3000, 4200, 6, .2, .01, .04); },
  heavy: () => { const t = ac.currentTime; hiss(t, 'bandpass', 420, 2600, 1.1, .5, .06, .2); hiss(t + .03, 'bandpass', 900, 5200, 2, .24, .05, .18); },
  slam: () => { const t = ac.currentTime; tone(t, 'sine', 120, 32, 1.1, .002, .5); hiss(t, 'lowpass', 1400, 90, .8, .9, .002, .45); },
  fell: () => { const t = ac.currentTime; taiko(t, 1.1, sfx, 74); hiss(t, 'highpass', 5200, 1200, .8, .5, .002, .5); clack(t + .12, .5); },
  gong: () => { const t = ac.currentTime; for (const [f, v, d] of [[98, .5, 2.6], [147, .26, 2.2], [233, .2, 1.8], [311, .14, 1.4], [523, .07, 1]]) tone(t, 'sine', f, f * .985, v, .006, d); taiko(t, 1); clack(t, .6); clack(t + .5, .6); clack(t + .8, .55); clack(t + 1, .5); clack(t + 1.15, .5); },
  boss: () => { const t = ac.currentTime; taiko(t, 1.2, sfx, 60); taiko(t + .5, 1.2, sfx, 60); for (let i = 0; i < 9; i++) taiko(t + .9 + .55 * (1 - Math.pow(.8, i)) * 1.6, .35 + i * .07, sfx, 96); tone(t, 'sawtooth', 73, 71, .14, .3, 1.6); tone(t, 'sawtooth', 77.8, 77, .1, .3, 1.6); },
  musou: () => { const t = ac.currentTime; tone(t, 'sawtooth', 110, 440, .16, .5, .4); hiss(t, 'bandpass', 300, 6000, 1.5, .5, .55, .25); taiko(t, 1.2, sfx, 66); taiko(t + .62, 1.2, sfx, 78); for (const f of [880, 1320, 1760]) tone(t + .62, 'sine', f, f, .1, .002, 1.1); },
  full: () => { const t = ac.currentTime; [587, 784, 1175].forEach((f, i) => tone(t + i * .07, 'sine', f, f, .12, .002, .5)); },
  win: () => { const t = ac.currentTime; taiko(t, 1); taiko(t + .2, .8); taiko(t + .4, 1.2, sfx, 80); [293.66, 392, 440, 587.33].forEach((f, i) => tone(t + .4 + i * .13, 'triangle', f, f, .2, .004, .7)); clack(t + .95, .6); clack(t + 1.1, .6); },
  over: () => { const t = ac.currentTime; taiko(t, 1.1, sfx, 70); taiko(t + .7, .8, sfx, 62); taiko(t + 1.5, .6, sfx, 55); },
};
const lastPlayed = {};
/** A crowd can fall in one frame: the same sound never starts twice within a few hundredths of a second. */
export function play(n, v = 1) { if (!ac || ac.state !== 'running' || muted || ac.currentTime - (lastPlayed[n] ?? -1) < .045) return; lastPlayed[n] = ac.currentTime; S[n](v); }

function pluck(t, f, v) {
  let b = pluckBuf[f];
  if (!b) {
    const sr = ac.sampleRate, n = sr * 1.6 | 0, N = Math.round(sr / f); b = pluckBuf[f] = ac.createBuffer(1, n, sr);
    const d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = i < N ? Math.random() * 2 - 1 : (d[i - N] + d[Math.max(0, i - N - 1)]) * .498;
  }
  const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; g.gain.value = v; s.connect(g); g.connect(bgm); s.start(t);
}
// Each place has its own scale, drum pattern and tune; the battlefield is all drums, the theatre has clappers.
const SONGS = [
  { drum: [1, 0, .4, .3, 0, .4, .7, 0, .9, 0, .3, .5, .6, .5, .3, 0], scale: [146.83, 155.56, 196, 220, 233.08, 293.66, 311.13, 392], tune: [0, , , 2, , 3, , , 4, , 3, , 1, , , , 5, , 6, , 5, , 3, , 4, , , 2, , 1, 0, ,] },
  { drum: [.8, 0, 0, 0, .4, 0, 0, .3, .7, 0, 0, 0, .5, 0, .3, 0], scale: [164.81, 185, 220, 246.94, 293.66, 329.63, 369.99, 440], tune: [0, , 2, 3, , 5, , 4, 3, , 2, , 3, , , , 5, , 6, 5, , 3, , 4, 2, , 1, , 0, , , ,] },
  { drum: [1, 0, 0, 0, .5, 0, .3, 0, .8, 0, 0, .3, .5, 0, 0, 0], scale: [146.83, 164.81, 196, 220, 261.63, 293.66, 329.63, 392], tune: [3, , , 4, 5, , , , 4, , 3, , 2, , , , 3, , 5, , 7, , 6, 5, 4, , , 3, , 2, 3, ,] },
  { drum: [1, 0, .3, 0, 0, 0, .6, .3, .9, 0, .3, 0, .4, .4, .5, 0], scale: [138.59, 146.83, 185, 207.65, 220, 277.18, 293.66, 369.99], tune: [0, , , , 4, , 3, , 2, , , 1, , , 0, , 5, , , 6, 5, , 4, , 3, , 2, , 1, , 0, ,] },
  { drum: [1, 0, .4, 0, .7, 0, .4, .4, 1, 0, .4, 0, .7, .5, .5, .5], clap: 1, scale: [146.83, 174.61, 196, 220, 261.63, 293.66, 349.23, 392], tune: [0, 0, 2, , 3, 3, 2, , 4, , 3, 2, 3, , , , 5, 5, 6, , 5, 4, 3, , 4, 3, 2, 1, 0, , 0, ,] },
];
let song = SONGS[0];
export function music(on, tempo, which) {
  if (tempo) bpm = tempo; if (which !== undefined) song = SONGS[which % SONGS.length];
  clearInterval(timer); timer = 0; if (!on || !ac) return;
  next = ac.currentTime + .1;
  timer = setInterval(() => {
    if (ac.state !== 'running') return;
    if (next < ac.currentTime - .3) next = ac.currentTime + .05;
    while (next < ac.currentTime + .2) {
      const d = song.drum[step % 16]; if (d) taiko(next, d * .7, bgm, d > .5 ? 82 : 130);
      const n = song.tune[step % 32], bar = (step >> 5) % 4; if (n != null && bar !== 3) { pluck(next, song.scale[n], .5); if (bar === 2) pluck(next + .012, song.scale[n] * 2, .22); }
      if (song.clap && (step % 32 === 28 || step % 32 === 30)) clack(next, .5, bgm);
      step++; next += 15 / bpm;
    }
  }, 60);
}
