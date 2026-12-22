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

const S = {
  swish: v => { const t = ac.currentTime; hiss(t, 'bandpass', 700, 3600, 1.4, .28 * v, .05, .13); },
  cut: () => { const t = ac.currentTime; hiss(t, 'highpass', 5200, 1800, .8, .5, .002, .16); hiss(t + .02, 'bandpass', 1500, 260, 1, .7, .004, .22); tone(t, 'triangle', 190, 48, .7, .003, .2); },
  clang: () => { const t = ac.currentTime; for (const [f, v, d] of [[1870, .2, .7], [2790, .16, .5], [4130, .12, .4], [5480, .08, .3], [940, .1, .25]]) tone(t, 'sine', f, f * .995, v, .001, d); hiss(t, 'highpass', 6000, 4000, .7, .35, .001, .05); },
  draw: () => { const t = ac.currentTime; hiss(t, 'bandpass', 2200, 7600, 5, .4, .12, .22); tone(t + .28, 'sine', 3300, 3290, .1, .002, .8); tone(t + .28, 'sine', 4980, 4970, .06, .002, .6); },
  warn: () => { const t = ac.currentTime; tone(t, 'sine', 2600, 2620, .1, .002, .28); },
  hurt: () => { const t = ac.currentTime; taiko(t, 1, sfx, 70); hiss(t, 'lowpass', 1800, 200, 1, .6, .002, .25); },
  drum: () => { const t = ac.currentTime; taiko(t, .9); taiko(t + .16, .6); taiko(t + .32, 1.1, sfx, 80); },
  throw: () => { const t = ac.currentTime; for (let i = 0; i < 4; i++) hiss(t + i * .07, 'bandpass', 3000, 4200, 6, .2, .01, .04); },
  over: () => { const t = ac.currentTime; taiko(t, 1.1, sfx, 70); taiko(t + .7, .8, sfx, 62); taiko(t + 1.5, .6, sfx, 55); },
};
export function play(n, v = 1) { if (ac && ac.state === 'running' && !muted) S[n](v); }

function pluck(t, f, v) {
  let b = pluckBuf[f];
  if (!b) {
    const sr = ac.sampleRate, n = sr * 1.6 | 0, N = Math.round(sr / f); b = pluckBuf[f] = ac.createBuffer(1, n, sr);
    const d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = i < N ? Math.random() * 2 - 1 : (d[i - N] + d[Math.max(0, i - N - 1)]) * .498;
  }
  const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; g.gain.value = v; s.connect(g); g.connect(bgm); s.start(t);
}
const DRUM = [1, 0, 0, .3, 0, 0, .6, 0, .9, 0, .3, .3, 0, .5, 0, 0], SCALE = [146.83, 155.56, 196, 220, 261.63, 293.66, 311.13, 392];
const TUNE = [0, , , 2, , 3, , , 4, , 3, , 1, , , , 5, , 6, , 5, , 3, , 4, , , 2, , 1, 0, ,];
export function music(on, tempo) {
  if (tempo) bpm = tempo;
  clearInterval(timer); timer = 0; if (!on || !ac) return;
  next = ac.currentTime + .1;
  timer = setInterval(() => {
    if (ac.state !== 'running') return;
    if (next < ac.currentTime - .3) next = ac.currentTime + .05;
    while (next < ac.currentTime + .2) {
      const d = DRUM[step % 16]; if (d) taiko(next, d * .7, bgm, d > .5 ? 82 : 130);
      const n = TUNE[step % 32]; if (n != null && (step >> 5) % 4 !== 3) pluck(next, SCALE[n], .5);
      step++; next += 15 / bpm;
    }
  }, 60);
}
