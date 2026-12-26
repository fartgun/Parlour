// Inkpress sound kit: every sound is synthesised live with Web Audio,
// so there are no audio files and each play is slightly different (pitch
// and timing jitter), which keeps repeated actions from sounding robotic.

import { setting, setSetting, onSetting, currentTheme, isChristmas, isNewYear } from './settings.js';
import { SHELLS } from './fireworks.js';

let ctx = null;
let master = null;
let enabled = setting('sound');
let volume = setting('volume');
// full slider = the kit's original loudness; squared so the low end of the
// slider is usable rather than jumping from silent to loud
const gainFor = (v) => 0.875 * v * v;

function ac() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = gainFor(volume);
    // gentle glue so stacked sounds don't clip
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    master.connect(comp).connect(ctx.destination);
  }
  if (ctx.state !== 'running') ctx.resume();
  used = performance.now();
  resting ??= setTimeout(rest, REST);
  return ctx;
}
// Switch the audio hardware off when nothing has played for a while, and when
// the app is in the background: left on, it drains a phone's battery even in
// silence. The next sound switches it on again.
const REST = 20000;
let used = 0, resting = null;
function rest() {
  resting = null;
  if (!document.hidden && (timer || nat || performance.now() - used < REST)) { resting = setTimeout(rest, REST); return; }
  if (ctx.state === 'running') ctx.suspend();
}

const jitter = (v, amt = 0.06) => v * (1 + (Math.random() * 2 - 1) * amt);

let noiseBuf = null;
function noise() {
  const c = ac();
  if (!noiseBuf) {
    noiseBuf = c.createBuffer(1, c.sampleRate * 1.5, c.sampleRate);
    const d = noiseBuf.getChannelData(0);
    for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  }
  const s = c.createBufferSource();
  s.buffer = noiseBuf;
  return s;
}

function env(g, t, a, peak, dur) {
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(peak, t + a);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
}

// short filtered noise burst: the basis of papery / clicky sounds
function burst({ t = 0, freq = 2000, q = 1, type = 'bandpass', dur = 0.06, peak = 0.5, sweepTo, a = 0.002 }) {
  const c = ac(); const now = c.currentTime + t;
  const n = noise(); const f = c.createBiquadFilter(); const g = c.createGain();
  f.type = type; f.frequency.setValueAtTime(jitter(freq), now); f.Q.value = q;
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, now + dur);
  env(g, now, a, peak, dur);
  n.connect(f).connect(g).connect(master);
  n.start(now, Math.random()); n.stop(now + dur + 0.05);
}

function tone({ t = 0, freq = 440, type = 'sine', dur = 0.15, peak = 0.3, slideTo, a = 0.004 }) {
  const c = ac(); const now = c.currentTime + t;
  const o = c.createOscillator(); const g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, now);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
  env(g, now, a, peak, dur);
  o.connect(g).connect(master);
  o.start(now); o.stop(now + dur + 0.05);
}

// A bright, pentatonic scale so rising combos always sound musical
const PENTA = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];
const note = (semi, base = 523.25) => base * Math.pow(2, semi / 12);

// The chime that climbs with a combo. It never tops out: it climbs the
// pentatonic scale, and each time it runs out of scale it steps up a key and
// starts again with a richer voicing, so a long run keeps rising.
function chime(combo) {
    const lap = Math.floor(combo / 10), step = combo % 10;
    const key = (lap * 5) % 12;                 // up a fourth each lap, wrapping
    const st = PENTA[step] + key - (key > 6 ? 12 : 0);
    accent(combo);
    tone({ t: 0.05, freq: note(st, 392), type: 'triangle', dur: 0.3, peak: 0.2 });
    tone({ t: 0.05, freq: note(st + 7, 392), type: 'sine', dur: 0.24, peak: 0.08 });
    if (combo >= 1) tone({ t: 0.11, freq: note(st + 12, 392), type: 'triangle', dur: 0.26, peak: 0.12 });
    if (lap >= 1) tone({ t: 0.08, freq: note(st + 4, 392), type: 'sine', dur: 0.28, peak: 0.07 }); // a third: brighter
    if (lap >= 2) { // a little run of sparkles, a different pattern each match
      const pat = [[0, 2, 4], [4, 2, 5], [1, 3, 5], [5, 4, 2]][combo % 4];
      pat.forEach((d, i) => tone({ t: 0.16 + i * 0.045, freq: note(st + PENTA[d] + 12, 392), type: 'sine', dur: 0.1, peak: 0.06 }));
    }
}
// ---- Theme sound packs ----------------------------------------------------
// Each theme can add its own small touch on top of the house sounds: an
// accent on every satisfying moment (a card home, a match, a run) and a
// flourish after the win fanfare. Paper and Night keep the plain kit.
// Settings > Sound > Theme sounds turns them off.
function wobble({ t = 0, freq = 440, slideTo, dur = 0.4, peak = 0.06, rate = 6, depth = 12, type = 'sine' }) {
  const c = ac(); const now = c.currentTime + t;
  const o = c.createOscillator(), g = c.createGain(), lfo = c.createOscillator(), lg = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, now);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, now + dur);
  lfo.frequency.value = rate; lg.gain.value = depth;
  lfo.connect(lg).connect(o.frequency);
  env(g, now, 0.04, peak, dur);
  o.connect(g).connect(master);
  o.start(now); lfo.start(now); o.stop(now + dur + 0.05); lfo.stop(now + dur + 0.05);
}
const chirp = (t, f = 2600) => { tone({ t, freq: jitter(f, .08), slideTo: f * 1.5, dur: 0.05, peak: 0.07 }); tone({ t: t + 0.06, freq: jitter(f * 1.2, .08), slideTo: f * 1.7, dur: 0.045, peak: 0.05 }); };
const bubble = (t, f = 320) => tone({ t, freq: jitter(f, .2), slideTo: f * 2.6, dur: 0.07, peak: 0.12 });
const jingle = (t, n = 3) => { for (let i = 0; i < n; i++) burst({ t: t + i * 0.035 + Math.random() * 0.015, freq: 6500 + Math.random() * 2500, q: 14, dur: 0.07, peak: 0.12 }); };
const box = (t, semi, p = 0.07) => { tone({ t, freq: note(semi, 1046.5), dur: 0.35, peak: p }); tone({ t, freq: note(semi + 12, 1046.5), dur: 0.12, peak: p * 0.3 }); };
const pluck = (t, semi, p = 0.12) => { tone({ t, freq: note(semi, 392), type: 'triangle', dur: 0.28, peak: p, a: 0.002 }); tone({ t, freq: note(semi + 12, 392), dur: 0.1, peak: p * 0.4 }); };
// sleigh bells: one shake of a strap of little brass bells, a rattle of
// high, slightly clashing tones over a bright hiss
const SLEIGH = [3520, 4190, 4870, 5610, 6440];
const sleigh = (t, p = 1) => {
  for (let i = 0; i < 4; i++) {
    const at = t + i * 0.022 + Math.random() * 0.008;
    tone({ t: at, freq: jitter(SLEIGH[Math.floor(Math.random() * SLEIGH.length)], .03), dur: 0.16, peak: 0.035 * p, a: 0.002 });
    burst({ t: at, freq: 7200 + Math.random() * 1800, q: 9, dur: 0.06, peak: 0.12 * p });
  }
};
// a firework: a thin whistle up, a thud, and a crackle as it comes down.
// `at` is when it bursts
const firework = (at, big = 1) => {
  tone({ t: Math.max(0, at - 0.34), freq: jitter(900), dur: 0.32, peak: 0.025, slideTo: 2300, a: 0.06 });
  burst({ t: at, freq: 700, type: 'lowpass', q: 0.6, dur: 0.38, peak: 0.42 * big, sweepTo: 90 });
  tone({ t: at, freq: jitter(105), dur: 0.22, peak: 0.26 * big, slideTo: 42 });
  for (let i = 0; i < 6; i++) burst({ t: at + 0.14 + i * 0.05 + Math.random() * 0.04, freq: 4200 + Math.random() * 3200, q: 7, dur: 0.025, peak: 0.1 * big });
};
const show = () => SHELLS.forEach(s => firework(s.at, s.r > 1 ? 1 : 0.7));
const sweet = { // music box twinkles: Sweetpea and Candy
  accent(s) { box(0.06, PENTA[(s + 4) % PENTA.length]); },
  win() { [0, 4, 7, 12, 16, 19, 24].forEach((st, i) => box(0.55 + i * 0.09, st, 0.06)); },
};
const PACKS = {
  sweetpea: sweet, candy: sweet, valentine: sweet,
  forest: { // birdsong
    accent() { if (Math.random() < 0.7) chirp(0.06, 2400 + Math.random() * 900); },
    win() { for (let i = 0; i < 6; i++) chirp(0.5 + i * 0.13 + Math.random() * 0.05, 2200 + Math.random() * 1400); },
  },
  dragon: { // a puff of fire, and a roar to finish
    accent() { burst({ t: 0.04, freq: 500, type: 'lowpass', q: 0.8, dur: 0.16, peak: 0.22, sweepTo: 2200 }); },
    win() {
      burst({ t: 0.5, freq: 300, type: 'lowpass', q: 1.2, dur: 1.1, peak: 0.55, sweepTo: 1400, a: 0.12 });
      wobble({ t: 0.5, freq: 110, slideTo: 70, dur: 1, peak: 0.12, rate: 23, depth: 18, type: 'sawtooth' });
    },
  },
  ocean: { // bubbles, and a wave rolling in
    accent() { bubble(0.05); if (Math.random() < 0.5) bubble(0.11, 420); },
    win() {
      burst({ t: 0.45, freq: 700, type: 'lowpass', q: 0.5, dur: 1.6, peak: 0.3, sweepTo: 250, a: 0.6 });
      for (let i = 0; i < 7; i++) bubble(0.5 + i * 0.09 + Math.random() * 0.04, 280 + i * 40);
    },
  },
  space: { // laser blips and a warp sweep
    accent(s) { tone({ t: 0.04, freq: 1800 + s * 60, type: 'square', dur: 0.08, peak: 0.035, slideTo: 500 }); },
    win() {
      tone({ t: 0.5, freq: 180, dur: 0.7, peak: 0.1, slideTo: 2400 });
      for (let i = 0; i < 6; i++) tone({ t: 0.7 + i * 0.07, freq: note(PENTA[i + 3], 1046.5), type: 'square', dur: 0.05, peak: 0.03 });
    },
  },
  snow: { // sleigh bells
    accent() { jingle(0.05, 3); },
    win() { for (let i = 0; i < 4; i++) jingle(0.5 + i * 0.16, 4); },
  },
  christmas: { // a shake of sleigh bells, and the Jingle Bells chorus to finish
    accent() { sleigh(0.05); },
    win() {
      const u = 0.15; // one quaver
      [[0, 4], [1, 4], [2, 4], [4, 4], [5, 4], [6, 4], [8, 4], [9, 7], [10, 0], [11.5, 2], [12, 4]]
        .forEach(([at, semi]) => box(0.6 + at * u, semi, 0.075));
      for (let i = 0; i <= 12; i += 2) sleigh(0.6 + i * u, i % 4 ? 0.6 : 0.9);
    },
  },
  newyear: { // a sparkler's fizz, then Auld Lang Syne under the fireworks
    accent() { for (let i = 0; i < 4; i++) burst({ t: 0.04 + i * 0.03 + Math.random() * 0.02, freq: 5200 + Math.random() * 3000, q: 8, dur: 0.025, peak: 0.09 }); },
    win() {
      const u = 0.125; // one quaver
      [[0, -5], [2, 0], [5, 0], [6, 0], [8, 4], [10, 2], [13, 0], [14, 2], [16, 4], [18, 0], [21, 0], [22, 4], [24, 7], [26, 9]]
        .forEach(([at, semi]) => box(0.6 + at * u, semi, 0.075));
      show();
    },
  },
  blossom: { // a koto pluck
    accent(s) { pluck(0.05, PENTA[(s + 2) % PENTA.length]); },
    win() { [24, 21, 19, 16, 14, 12].forEach((st, i) => pluck(0.55 + i * 0.1, st, 0.1)); },
  },
  autumn: { // dry leaves and a woody knock
    accent() { burst({ t: 0.04, freq: 4200, type: 'highpass', q: 0.7, dur: 0.12, peak: 0.08 }); tone({ t: 0.04, freq: jitter(520), type: 'triangle', dur: 0.06, peak: 0.08 }); },
    win() {
      for (let i = 0; i < 8; i++) burst({ t: 0.5 + i * 0.06 + Math.random() * 0.04, freq: 3600 + Math.random() * 2000, type: 'highpass', q: 0.7, dur: 0.1, peak: 0.07 });
      [0, 4, 7, 12].forEach((st, i) => tone({ t: 0.55 + i * 0.1, freq: note(st, 261.6), type: 'triangle', dur: 0.12, peak: 0.12 }));
    },
  },
  halloween: { // a ghostly oooo
    accent() { wobble({ t: 0.05, freq: jitter(620), slideTo: 440, dur: 0.3, peak: 0.045 }); },
    win() {
      wobble({ t: 0.5, freq: 520, slideTo: 330, dur: 0.9, peak: 0.07, rate: 5, depth: 20 });
      [0, 3, 7].forEach((st) => tone({ t: 0.55, freq: note(st - 12, 440), type: 'triangle', dur: 0.9, peak: 0.06, a: 0.08 }));
    },
  },
};
const pack = () => (setting('themeSounds') ? PACKS[currentTheme().id] : null);
const accent = (step = 0) => pack()?.accent?.(step);

const kit = {
  // cards
  pick()  { burst({ freq: 3200, q: 0.8, dur: 0.045, peak: 0.25 }); },
  place() { burst({ freq: 1400, q: 0.7, dur: 0.07, peak: 0.55 }); tone({ freq: jitter(140), type: 'sine', dur: 0.06, peak: 0.35, slideTo: 80 }); },
  flip()  { burst({ freq: 2400, q: 1.2, dur: 0.09, peak: 0.35, sweepTo: 5200 }); },
  deal(i = 0) { burst({ t: i * 0.035, freq: 2600, q: 0.9, dur: 0.04, peak: 0.22 }); },
  shuffle() { for (let i = 0; i < 14; i++) burst({ t: i * 0.028 + Math.random() * 0.01, freq: 2800, q: 0.6, dur: 0.035, peak: 0.2 }); },
  nope()  { tone({ freq: 220, type: 'triangle', dur: 0.09, peak: 0.25, slideTo: 150 }); tone({ t: 0.07, freq: 180, type: 'triangle', dur: 0.1, peak: 0.2, slideTo: 120 }); },
  // to foundation: a chime that climbs with the card's rank
  score(step = 0) {
    const s = PENTA[Math.min(step, PENTA.length - 1)];
    tone({ freq: note(s), type: 'triangle', dur: 0.22, peak: 0.22 });
    tone({ freq: note(s + 12), type: 'sine', dur: 0.12, peak: 0.08 });
    burst({ freq: 1600, q: 0.8, dur: 0.05, peak: 0.3 });
    accent(step);
  },
  undo()  { burst({ freq: 1800, q: 1, dur: 0.1, peak: 0.25, sweepTo: 700 }); },
  // the undo swish played forwards: a sweep up instead of down
  redo()  { burst({ freq: 800, q: 1, dur: 0.1, peak: 0.25, sweepTo: 1900 }); },
  // one of the birds in Dawn Chorus: each has its own pitch and its own turn of phrase
  chirp(k = 0, ms = 300) {
    const f = note(PENTA[k], 784), d = Math.max(0.12, Math.min(ms / 1000, 0.42));
    tone({ freq: f, type: 'triangle', dur: d, peak: 0.26, slideTo: f * [1, 1.06, 1, 0.94, 1, 1.03][k % 6] });
    tone({ freq: f * 2, dur: d * 0.7, peak: 0.09 });
    [[], [0.5], [0.33, 0.66], [0.6], [0.25, 0.5, 0.75], [0.4]][k % 6].forEach((t) => tone({ t: t * d, freq: f * 1.5, dur: 0.06, peak: 0.1, slideTo: f * 2 }));
  },
  // a hint: two soft rising pings, like a nudge
  hint()  { tone({ freq: note(PENTA[4]), type: 'sine', dur: 0.12, peak: 0.12 }); tone({ t: 0.07, freq: note(PENTA[7]), type: 'sine', dur: 0.16, peak: 0.1 }); },
  // ui
  tap()   { burst({ freq: 4200, q: 2, dur: 0.02, peak: 0.25 }); tone({ freq: 900, dur: 0.03, peak: 0.08 }); },
  open()  { tone({ freq: 392, type: 'triangle', dur: 0.1, peak: 0.18, slideTo: 588 }); },
  // minesweeper
  dig(n = 0) { burst({ freq: 900 + n * 120, q: 3, dur: 0.05, peak: 0.45 }); tone({ freq: jitter(260 + n * 40), type: 'square', dur: 0.03, peak: 0.04 }); },
  cascade(count) {
    const k = Math.min(count, 16);
    for (let i = 0; i < k; i++) burst({ t: i * 0.018, freq: 700 + i * 90, q: 4, dur: 0.04, peak: 0.25 });
  },
  flag()  { tone({ freq: 660, type: 'square', dur: 0.05, peak: 0.08 }); tone({ t: 0.04, freq: 990, type: 'square', dur: 0.06, peak: 0.08 }); burst({ freq: 3000, dur: 0.03, peak: 0.2 }); },
  unflag(){ tone({ freq: 880, type: 'square', dur: 0.05, peak: 0.07, slideTo: 440 }); },
  boom() {
    burst({ freq: 900, type: 'lowpass', q: 0.5, dur: 1.1, peak: 0.9, sweepTo: 60 });
    tone({ freq: 110, type: 'sine', dur: 0.6, peak: 0.6, slideTo: 30 });
  },
  // sudoku
  pencil() { burst({ freq: 5200, q: 1.5, dur: 0.05, peak: 0.12, sweepTo: 3800 }); },
  ink()    { tone({ freq: jitter(520, 0.03), type: 'triangle', dur: 0.09, peak: 0.16 }); burst({ freq: 2200, q: 2, dur: 0.03, peak: 0.25 }); },
  // mahjong: tiles are heavier and woodier than cards
  clack()  { burst({ freq: 1900, q: 6, dur: 0.04, peak: 0.6 }); tone({ freq: jitter(900, 0.08), type: 'triangle', dur: 0.04, peak: 0.12, slideTo: 600 }); },
  // two tiles slapping together: a woody double clack over a low knock,
  // then a chime that climbs the pentatonic scale as the combo grows
  //
  // The chime never tops out: it climbs the pentatonic scale, and each time
  // it runs out of scale it steps up a key and starts the climb again with a
  // richer voicing, so a long run keeps rising instead of repeating.
  match(combo = 0) {
    const c = Math.min(combo, 8);
    burst({ freq: 1500, q: 5, dur: 0.05, peak: 0.75 });
    burst({ t: 0.012, freq: 2300, q: 5, dur: 0.04, peak: 0.55 });
    burst({ freq: 420, type: 'lowpass', q: 0.7, dur: 0.09, peak: 0.5 + c * 0.04 });
    tone({ freq: jitter(190 - c * 6), type: 'sine', dur: 0.12, peak: 0.45, slideTo: 70 });
    chime(combo);
    // shards skittering away
    for (let i = 0; i < 4 + Math.min(c, 4); i++)
      burst({ t: 0.05 + i * 0.03 + Math.random() * 0.03, freq: 3800 + Math.random() * 2600, q: 8, dur: 0.025, peak: 0.12 });
  },
  // Peaks: a card slapped onto the pile, with the combo chime on top
  run(combo = 0) {
    burst({ freq: 1500, q: 0.7, dur: 0.07, peak: 0.6 });
    tone({ freq: jitter(150), type: 'sine', dur: 0.06, peak: 0.35, slideTo: 85 });
    chime(combo);
  },
  // a peak's last card goes: a low thump under a bright two-note call
  peak() {
    burst({ freq: 300, type: 'lowpass', q: 0.6, dur: 0.22, peak: 0.8, sweepTo: 80 });
    tone({ freq: 98, type: 'sine', dur: 0.3, peak: 0.5, slideTo: 55 });
    tone({ t: 0.06, freq: note(19), type: 'triangle', dur: 0.2, peak: 0.16 });
    tone({ t: 0.14, freq: note(24), type: 'triangle', dur: 0.32, peak: 0.16 });
  },
  // Ink Belt: a pot stamps a square (soft and quick, there are lots of
  // these), and a pot that comes round empty pops with the combo chime
  stamp(step = 0) {
    burst({ freq: 2600 + Math.min(step, 12) * 90, q: 3, dur: 0.03, peak: 0.28 });
    tone({ freq: jitter(note(PENTA[step % 5], 392), 0.02), type: 'triangle', dur: 0.05, peak: 0.07 });
  },
  potDone(combo = 0) {
    burst({ freq: 900, q: 1.2, dur: 0.06, peak: 0.5, sweepTo: 2600 });
    tone({ freq: jitter(320), type: 'sine', dur: 0.08, peak: 0.3, slideTo: 640 });
    chime(combo);
  },
  // Ink Jars: ink glugging from one jar into another. The bubbles climb in
  // pitch as the target fills, like a bottle filling up.
  pour(n = 1, from = 0) {
    const steps = 5 + n * 4;
    const dur = 0.17 + n * 0.10; // matches pourMs in jars.js
    for (let k = 0; k < steps; k++) {
      const fill = from + (k / steps) * n;
      burst({ t: k * dur / steps + Math.random() * 0.02, freq: 380 + fill * 190 + Math.random() * 90, q: 9, dur: 0.05, peak: 0.22 });
    }
    tone({ freq: jitter(150), type: 'sine', dur: 0.09, peak: 0.25, slideTo: 230 });
    tone({ t: dur * 0.6, freq: jitter(220 + from * 40), type: 'sine', dur: 0.08, peak: 0.16, slideTo: 330 + from * 40 });
  },
  park() { burst({ freq: 700, q: 2, dur: 0.07, peak: 0.4 }); tone({ freq: 196, type: 'triangle', dur: 0.1, peak: 0.18, slideTo: 150 }); },
  // a cork pulled out of a jar, and an acorn knocked loose
  cork() {
    burst({ freq: 700, q: 3, dur: 0.05, peak: 0.35 });
    tone({ t: 0.05, freq: jitter(260), type: 'sine', dur: 0.09, peak: 0.45, slideTo: 760 });
    burst({ t: 0.05, freq: 1300, q: 2, dur: 0.05, peak: 0.45 });
  },
  acorn() { [0, 0.1, 0.17].forEach((t, i) => { burst({ t, freq: 1500 - i * 250, q: 6, dur: 0.04, peak: 0.45 - i * 0.1 }); tone({ t, freq: jitter(620 - i * 90), type: 'triangle', dur: 0.04, peak: 0.12 }); }); },
  // a combo reaches a new word: a quick rising fanfare, a step higher each tier
  combo(tier = 0) {
    const base = [0, 2, 4, 7, 9, 12, 14][tier % 7] + (tier >= 7 ? 5 : 0) - (tier >= 14 ? 12 : 0);
    [0, 2, 4].forEach((st, i) => {
      tone({ t: 0.08 + i * 0.06, freq: note(base + PENTA[st]), type: 'square', dur: 0.12, peak: 0.05 });
      tone({ t: 0.08 + i * 0.06, freq: note(base + PENTA[st]), type: 'triangle', dur: 0.2, peak: 0.14 });
    });
    tone({ t: 0.26, freq: note(base + 12), type: 'triangle', dur: 0.35, peak: 0.16 });
    if (tier >= 7) tone({ t: 0.26, freq: note(base + 16), type: 'sine', dur: 0.4, peak: 0.08 });
  },
  // Ember: a small dragon breathes out, and an orb bursts (each one in a
  // group a step higher)
  puff() {
    burst({ freq: 420, type: 'lowpass', q: 0.9, dur: 0.2, peak: 0.55, sweepTo: 2000, a: 0.02 });
    tone({ freq: jitter(150), type: 'triangle', dur: 0.14, peak: 0.16, slideTo: 330 });
  },
  burst(step = 0) {
    burst({ freq: 1500 + Math.min(step, 14) * 130, q: 2.2, dur: 0.045, peak: 0.4 });
    tone({ freq: jitter(note(PENTA[Math.min(step, 10)], 392), 0.01), dur: 0.09, peak: 0.13, slideTo: note(PENTA[Math.min(step, 10)] + 5, 392) });
  },
  // an animal set free: two quick happy chirps
  freed(k = 0) {
    [0, 5].forEach((d, i) => tone({ t: i * 0.08, freq: note(PENTA[Math.min(k, 6)] + d, 784), type: 'triangle', dur: 0.1, peak: 0.16, slideTo: note(PENTA[Math.min(k, 6)] + d + 4, 784) }));
  },
  // Larder: animals at work. All short and quiet, since a wave sets off lots.
  cone() { burst({ freq: 2400, q: 1.4, dur: 0.035, peak: 0.16, sweepTo: 3600 }); },
  lob() { tone({ freq: jitter(240), type: 'triangle', dur: 0.12, peak: 0.12, slideTo: 420 }); },
  splat() { burst({ freq: 520, type: 'lowpass', q: 1.4, dur: 0.12, peak: 0.42, sweepTo: 160 }); tone({ freq: jitter(190), dur: 0.1, peak: 0.16, slideTo: 90 }); },
  quills() { for (let i = 0; i < 3; i++) burst({ t: i * 0.012, freq: 3400 + i * 500, q: 5, dur: 0.03, peak: 0.16 }); },
  lick() { tone({ freq: jitter(380), dur: 0.07, peak: 0.13, slideTo: 820 }); burst({ t: 0.05, freq: 1300, q: 2, dur: 0.03, peak: 0.24 }); },
  gulp() { tone({ freq: jitter(420), dur: 0.08, peak: 0.16, slideTo: 900 }); tone({ t: 0.1, freq: jitter(260), dur: 0.12, peak: 0.34, slideTo: 95 }); },
  swoop() { burst({ freq: 700, q: 0.9, dur: 0.16, peak: 0.24, sweepTo: 2600, a: 0.05 }); burst({ t: 0.14, freq: 1500, q: 2, dur: 0.05, peak: 0.5 }); tone({ t: 0.14, freq: jitter(150), dur: 0.08, peak: 0.3, slideTo: 70 }); },
  flame() { burst({ freq: 480, type: 'lowpass', q: 0.8, dur: 0.26, peak: 0.24, sweepTo: 1500, a: 0.04 }); },
  tink() { tone({ freq: jitter(2100, .1), type: 'triangle', dur: 0.05, peak: 0.07 }); },
  shellcrack() { burst({ freq: 1800, q: 5, dur: 0.05, peak: 0.6 }); burst({ t: 0.03, freq: 2900, q: 6, dur: 0.04, peak: 0.4 }); tone({ freq: jitter(420), type: 'triangle', dur: 0.06, peak: 0.16, slideTo: 210 }); },
  munch() { for (let i = 0; i < 3; i++) burst({ t: i * 0.07, freq: 1100 - i * 160, q: 3, dur: 0.05, peak: 0.5 }); tone({ freq: 233, type: 'triangle', dur: 0.22, peak: 0.2, slideTo: 140 }); },
  stomp() { burst({ freq: 260, type: 'lowpass', q: 0.7, dur: 0.24, peak: 0.85, sweepTo: 60 }); tone({ freq: 82, dur: 0.28, peak: 0.5, slideTo: 38 }); },
  // somebody sits down: a note of their own each
  sprout(k = 0) { tone({ t: 0.04, freq: note(PENTA[k % 8], 392), type: 'triangle', dur: 0.16, peak: 0.18 }); },
  // an animal grows a step: a run up, longer each step
  grow(lv = 2) { for (let i = 0; i <= lv; i++) tone({ t: i * 0.06, freq: note(PENTA[lv - 2 + i], 523.25), type: 'triangle', dur: 0.16, peak: 0.17 }); burst({ freq: 1500, q: 0.8, dur: 0.05, peak: 0.3 }); accent(lv); },
  // a wave sets out: two blasts on a wooden horn, lower for a boss
  horn(boss = false) { const base = boss ? 147 : 220; [[0, 0], [0.16, 7]].forEach(([t, s]) => { tone({ t, freq: note(s, base), type: 'triangle', dur: 0.22, peak: 0.26, a: 0.02 }); tone({ t, freq: note(s + 12, base), dur: 0.2, peak: 0.08, a: 0.02 }); }); },
  cleared(n = 1) { [0, 2, 4].forEach((st, i) => tone({ t: i * 0.09, freq: note(PENTA[(n + st) % 8]), type: 'triangle', dur: 0.24, peak: 0.18 })); accent(n); },
  // the Christmas present: paper tearing, the lid popping, bells
  unwrap() {
    for (let i = 0; i < 5; i++) burst({ t: i * 0.045 + Math.random() * 0.02, freq: 2600 + i * 500, type: 'highpass', q: 0.7, dur: 0.07, peak: 0.22 });
    tone({ t: 0.24, freq: 180, dur: 0.12, peak: 0.4, slideTo: 420 });
    [0, 4, 7, 12].forEach((st, i) => box(0.32 + i * 0.08, st, 0.09));
    for (let i = 0; i < 3; i++) sleigh(0.32 + i * 0.18, 0.8);
  },
  // midnight on New Year's Eve: twelve strokes would take too long, so three,
  // then the fireworks
  midnight() { [0, 0.2, 0.4].forEach(t => { tone({ t, freq: 523.25, dur: 0.9, peak: 0.14 }); tone({ t, freq: 1318.5, dur: 0.5, peak: 0.05 }); }); PACKS.newyear.win(); },
  tiles() { for (let i = 0; i < 18; i++) burst({ t: i * 0.03 + Math.random() * 0.02, freq: 1500 + Math.random() * 900, q: 5, dur: 0.035, peak: 0.25 }); },
  // win: a rising pentatonic run then a sparkle
  win() {
    [0, 2, 4, 5, 7, 9].forEach((st, i) => tone({ t: i * 0.08, freq: note(PENTA[st]), type: 'triangle', dur: 0.3, peak: 0.2 }));
    const p = pack();
    if (setting('themeSounds') && isChristmas() && p !== PACKS.christmas) for (let i = 0; i < 6; i++) sleigh(0.55 + i * 0.2, 0.9);
    if (setting('themeSounds') && isNewYear() && p !== PACKS.newyear) show();
    if (p?.win) p.win();
    else for (let i = 0; i < 10; i++) tone({ t: 0.5 + i * 0.05, freq: note(PENTA[5 + (i % 6)], 1046.5), dur: 0.12, peak: 0.06 });
  },
};

export const sfx = new Proxy(kit, {
  get(target, k) {
    const fn = target[k];
    return (...a) => { if (!enabled || !volume || !fn) return; try { fn(...a); } catch { /* audio not ready */ } };
  },
});

// Vibration is for moments that feel good (a match, a combo, a finished
// run, a win, a mistake), not every tap. Buzzes shorter than 10ms are the
// "every tap" kind, so they're dropped, and buzzes closer together than
// 70ms are merged into one so a burst of events doesn't rattle the phone.
// Games should pass 10ms or more for anything worth feeling.
let buzzOn = setting('vibration');
let lastBuzz = 0;
export function haptic(ms = 12) {
  if (!buzzOn || !navigator.vibrate) return;
  if (typeof ms === 'number' && ms < 10) return;
  const now = performance.now();
  if (now - lastBuzz < 70) return;
  lastBuzz = now;
  try { navigator.vibrate(ms); } catch { /* not allowed yet */ }
}
export const canVibrate = () => typeof navigator.vibrate === 'function';

// Spoken words for combo callouts, using the device's own speech voice
// (works offline, no audio files). Follows the sound switch and volume.
let voice;
function pickVoice() {
  if (voice !== undefined) return voice;
  const all = speechSynthesis.getVoices();
  if (!all.length) return null; // still loading; try again next time
  const en = all.filter(v => /^en/i.test(v.lang));
  voice = en.find(v => v.localService) || en[0] || all[0];
  return voice;
}
export function say(text, { pitch = 1, rate = 1 } = {}) {
  if (!enabled || !volume || !window.speechSynthesis) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const v = pickVoice(); if (v) { u.voice = v; u.lang = v.lang; }
    u.pitch = Math.min(pitch, 2); u.rate = Math.min(rate, 1.6); u.volume = Math.min(1, volume * 1.15);
    speechSynthesis.speak(u);
  } catch { /* no speech on this device */ }
}

export function soundOn() { return enabled; }
export function setSound(on) { setSetting('sound', on); }

// ---- Music ---------------------------------------------------------------
// A slow, generative parlour tune: a soft pad moves through four chords
// while a music-box melody wanders the pentatonic scale over it, so it never
// loops audibly. Everything is synthesised, quiet, and sits under the
// effects. Off by default; it pauses while the app is in the background.
const BEAT = 0.92;                       // seconds, about 65 bpm
const CHORDS = [0, -3, -7, -5];          // I  vi  IV  V, from C
const MEL = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21];
// Each theme gives the tune its own mood when theme sounds are on: tempo,
// chords, the scale the melody walks, the pad's voicing and filter, and the
// bell's overtones ([ratio, wave, level]) and ring time.
const PLAIN = { beat: BEAT, chords: CHORDS, mel: MEL, pad: [0, 7, 12, 16], lp: 700, base: 523.25,
  bell: [[1, 'sine', 1], [2.01, 'sine', 0.18], [3, 'triangle', 0.06]], ring: 2.2 };
const MINOR = [0, 3, 5, 7, 10, 12, 15, 17, 19, 22];
const MOODS = {
  sweetpea: { beat: 0.78, base: 1046.5, bell: [[1, 'sine', 1], [4, 'sine', 0.12], [3, 'sine', 0.05]], ring: 1.4 },
  candy:    { beat: 0.7, base: 1046.5, bell: [[1, 'sine', 1], [4, 'sine', 0.12], [3, 'sine', 0.05]], ring: 1.3 },
  forest:   { beat: 1.0, pad: [0, 7, 12], lp: 600, bell: [[1, 'sine', 1], [2, 'sine', 0.05]], ring: 1.6 },
  dragon:   { beat: 1.05, chords: [0, -2, -4, -2], mel: MINOR, pad: [0, 7, 12, 19], lp: 520, base: 392, bell: [[1, 'triangle', 1], [2, 'sine', 0.2]], ring: 2.4 },
  ocean:    { beat: 1.2, chords: [0, -5, -3, -7], lp: 480, bell: [[1, 'sine', 1], [1.5, 'sine', 0.08]], ring: 2.8 },
  space:    { beat: 1.1, chords: [0, -4, -2, -5], pad: [0, 7, 14, 19], lp: 1200, bell: [[1, 'triangle', 1], [2, 'square', 0.04]], ring: 2.6 },
  snow:     { beat: 0.85, base: 784, bell: [[1, 'sine', 1], [2.76, 'sine', 0.2], [5.4, 'sine', 0.08]], ring: 1.8 },
  christmas:{ beat: 0.8, base: 784, lp: 650, bell: [[1, 'sine', 1], [2.76, 'sine', 0.16], [4, 'sine', 0.08]], ring: 1.7 },
  newyear:  { beat: 0.82, pad: [0, 4, 7, 14], lp: 800, base: 784, bell: [[1, 'sine', 1], [2, 'sine', 0.14], [5.4, 'sine', 0.05]], ring: 2 },
  blossom:  { beat: 0.95, chords: [0, -4, -7, -2], mel: [0, 1, 5, 7, 8, 12, 13, 17, 19, 20], pad: [0, 7, 12], bell: [[1, 'triangle', 1], [2, 'sine', 0.1]], ring: 0.9 },
  autumn:   { beat: 1.0, lp: 600, bell: [[1, 'triangle', 1], [2, 'sine', 0.1]], ring: 1.6 },
  halloween:{ beat: 1.1, chords: [-3, -7, -5, -8], mel: MINOR.map(x => x - 3), pad: [0, 7, 12, 15], lp: 650, bell: [[1, 'triangle', 1], [2.4, 'sine', 0.12]], ring: 2.6 },
  valentine:{ beat: 1.0, pad: [0, 4, 7, 11], bell: [[1, 'sine', 1], [2, 'sine', 0.12]], ring: 2.4 },
  sunset:   { beat: 1.0, pad: [0, 4, 7, 14], lp: 650 },
  gold:     { beat: 0.95, pad: [0, 7, 11, 16], bell: [[1, 'sine', 1], [3, 'sine', 0.1], [5, 'sine', 0.04]] },
};
const mood = () => ({ ...PLAIN, ...(setting('themeSounds') ? MOODS[currentTheme().id] : null) });
let M = PLAIN;
let bus = null, timer = null, nextBeat = 0, beatNo = 0, melIdx = 4;

function musicBus() {
  const c = ac();
  if (!bus) {
    bus = c.createGain(); bus.gain.value = 0;
    // a short tape echo gives it room without a reverb file
    const dly = c.createDelay(2); dly.delayTime.value = BEAT * 0.75;
    const fb = c.createGain(); fb.gain.value = 0.28;
    const tone = c.createBiquadFilter(); tone.type = 'lowpass'; tone.frequency.value = 1800;
    bus.connect(master);
    bus.connect(dly); dly.connect(tone).connect(fb).connect(dly); tone.connect(master);
  }
  return bus;
}
function pad(t, root, dur) {
  const c = ac();
  const lp = c.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = M.lp;
  const g = c.createGain();
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(0.06, t + 1.6);
  g.gain.setValueAtTime(0.06, t + dur - 0.4);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur + 1.8);
  lp.connect(g).connect(bus);
  M.pad.forEach((st, i) => {
    const o = c.createOscillator();
    o.type = i ? 'sine' : 'triangle';
    o.frequency.value = note(root + st, 130.81);
    o.detune.value = (Math.random() * 2 - 1) * 6;
    o.connect(lp); o.start(t); o.stop(t + dur + 2);
  });
}
function bell(t, semi, peak) {
  const c = ac();
  const f = note(semi, M.base);
  M.bell.map(([m, type, lv]) => [m, type, peak * lv]).forEach(([m, type, p]) => {
    const o = c.createOscillator(), g = c.createGain();
    o.type = type; o.frequency.value = f * m;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(p, t + 0.008);
    g.gain.exponentialRampToValueAtTime(0.0001, t + (m === 1 ? M.ring : Math.min(0.9, M.ring)));
    o.connect(g).connect(bus); o.start(t); o.stop(t + M.ring + 0.2);
  });
}
function scheduleMusic() {
  const c = ac();
  while (nextBeat < c.currentTime + 1.2) {
    const bar = Math.floor(beatNo / 8), beat = beatNo % 8;
    if (beat === 0 && bar % 4 === 0) M = mood(); // a theme change lands at the next phrase
    const root = M.chords[bar % M.chords.length];
    if (beat === 0) pad(nextBeat, root, M.beat * 8);
    // the melody: a random walk, landing on a chord tone at the top of a bar
    const play = beat === 0 ? 0.9 : beat % 2 ? 0.28 : 0.55;
    if (Math.random() < play) {
      melIdx = Math.max(0, Math.min(M.mel.length - 1, melIdx + [-2, -1, -1, 1, 1, 2, 0][Math.floor(Math.random() * 7)]));
      let semi = M.mel[melIdx];
      if (beat === 0) semi = M.pad.filter(x => x < 17).concat([12]).map(x => x + ((root + 12) % 12)).reduce((a, b) => Math.abs(b - semi) < Math.abs(a - semi) ? b : a);
      const swing = beat % 2 ? 0.04 : 0;
      bell(nextBeat + swing + Math.random() * 0.015, semi, beat === 0 ? 0.07 : 0.05);
      if (beat === 6 && Math.random() < 0.3) bell(nextBeat + M.beat / 2, semi + 2, 0.035);
    }
    nextBeat += M.beat; beatNo++;
  }
}
let unlocked = false;
function wantMusic() { return enabled && setting('music') && unlocked && !document.hidden; }
function syncMusic() {
  if (wantMusic()) {
    if (timer) return;
    const c = ac(), b = musicBus();
    nextBeat = c.currentTime + 0.1; beatNo = 0; M = mood();
    b.gain.cancelScheduledValues(c.currentTime);
    b.gain.setValueAtTime(b.gain.value, c.currentTime);
    b.gain.linearRampToValueAtTime(1, c.currentTime + 2.5);
    scheduleMusic();
    timer = setInterval(scheduleMusic, 300);
  } else if (timer) {
    clearInterval(timer); timer = null;
    const c = ctx;
    bus.gain.cancelScheduledValues(c.currentTime);
    bus.gain.setValueAtTime(bus.gain.value, c.currentTime);
    bus.gain.linearRampToValueAtTime(0, c.currentTime + 0.8);
  }
}
export const musicPlaying = () => !!timer;

// ---- Nature sounds ---------------------------------------------------------
// A soft bed of rain, running water, waves, wind, a crackling fire or a
// night full of crickets, all made from filtered noise (no recordings).
// It sits quietly under the music and the effects and can play without the
// music. "Theme" picks the one that suits the theme; the player can also
// pick one. Pauses while the app is in the background, like the music.
export const NATURE = [
  { id: 'rain', name: 'Window rain' }, { id: 'rainfall', name: 'Rainfall' }, { id: 'stream', name: 'Stream' }, { id: 'waterfall', name: 'Waterfall' }, { id: 'fountain', name: 'Fountain' }, { id: 'waves', name: 'Waves' },
  { id: 'wind', name: 'Wind' }, { id: 'fire', name: 'Fire' }, { id: 'night', name: 'Night' },
];
const NATURE_FOR = {
  paper: 'rain', night: 'rainfall', sweetpea: 'stream', forest: 'stream', dragon: 'fire', ocean: 'waves',
  candy: 'stream', space: 'wind', snow: 'wind', christmas: 'fire', newyear: 'fire', blossom: 'stream', autumn: 'rain', halloween: 'night',
  valentine: 'fire', sunset: 'waves', gold: 'fire',
};
export const natureFor = (themeId) => NATURE.find(n => n.id === NATURE_FOR[themeId]) || NATURE[0];
const natureId = () => { const k = setting('natureKind'); return k === 'theme' ? NATURE_FOR[currentTheme().id] || 'rain' : k; };

let nat = null; // { id, out, stops: [], timer, next }
function loopNoise() { const s = noise(); s.loop = true; return s; }
// a continuous layer: looping noise through filters into a gain
function layer(out, filters, level) {
  const c = ac(), src = loopNoise(), g = c.createGain();
  g.gain.value = level;
  let node = src;
  const fs = filters.map(([type, freq, q = 0.7]) => { const f = c.createBiquadFilter(); f.type = type; f.frequency.value = freq; f.Q.value = q; node.connect(f); node = f; return f; });
  node.connect(g).connect(out);
  src.start(c.currentTime, Math.random());
  nat.stops.push(src);
  return { g, fs };
}
// slow wobble on a parameter
function lfo(param, rate, depth) {
  const c = ac(), o = c.createOscillator(), g = c.createGain();
  o.frequency.value = rate; g.gain.value = depth; o.connect(g).connect(param); o.start();
  nat.stops.push(o);
}
// one short sound on the nature bus (drops, crackles, crickets, birds)
// `pan` (-1..1) places it left or right, so drops and bubbles feel spread out
function panned(node, pan) {
  if (!pan || !ac().createStereoPanner) return node.connect(nat.out);
  const p = ac().createStereoPanner(); p.pan.value = pan;
  node.connect(p).connect(nat.out);
}
function blip({ t, freq, q = 1, type = 'bandpass', dur = 0.03, peak = 0.1, a = 0.002, pan = 0 }) {
  const c = ac(), n = noise(), f = c.createBiquadFilter(), g = c.createGain();
  f.type = type; f.frequency.value = freq; f.Q.value = q;
  env(g, t, a, peak, dur);
  n.connect(f).connect(g); panned(g, pan);
  n.start(t, Math.random()); n.stop(t + dur + 0.05);
}
function ping({ t, freq, slideTo, dur = 0.05, peak = 0.03, type = 'sine', a = 0.004, pan = 0 }) {
  const c = ac(), o = c.createOscillator(), g = c.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t + dur);
  env(g, t, a, peak, dur);
  o.connect(g); panned(g, pan); o.start(t); o.stop(t + dur + 0.05);
}
const rnd = (a, b) => a + Math.random() * (b - a);
// what each soundscape is made of: steady layers, plus events every so often
const SCAPES = {
  // rain tapping on a window: glassy taps of every size spread across the
  // pane, the odd drop gathering and running down, and the muffled rain
  // outside behind the glass
  rain: {
    level: 3.5, // mostly quiet taps, so it's lifted to sit with the others
    start(out) { layer(out, [['lowpass', 1400], ['highpass', 180]], 0.035); layer(out, [['lowpass', 260]], 0.03); },
    tick(t) {
      const n = Math.random() < 0.15 ? 9 : 4 + Math.floor(Math.random() * 4); // now and then a gust of drops
      for (let i = 0; i < n; i++) {
        const at = t + rnd(0, 0.25), f = rnd(1800, 5200), pan = rnd(-0.8, 0.8), big = Math.random() < 0.25;
        blip({ t: at, freq: f, q: 9, dur: big ? 0.03 : 0.012, peak: big ? rnd(0.08, 0.14) : rnd(0.02, 0.06), pan }); // the tap on the glass
        ping({ t: at, freq: f * rnd(0.45, 0.6), dur: big ? 0.05 : 0.02, peak: big ? 0.02 : 0.008, a: 0.001, pan }); // the pane ringing
      }
      if (Math.random() < 0.06) { // a drop running down the glass
        const at = t + rnd(0, 0.2), pan = rnd(-0.6, 0.6);
        for (let k = 0; k < 4; k++) ping({ t: at + k * rnd(0.07, 0.13), freq: rnd(900, 1400) - k * 90, slideTo: rnd(1500, 2200), dur: 0.035, peak: 0.012, pan });
      }
    },
  },
  // steady rainfall outside: a soft, even hush with a little patter
  rainfall: {
    start(out) {
      const a = layer(out, [['lowpass', 3200], ['lowpass', 3200], ['highpass', 300]], 0.16); lfo(a.g.gain, 0.05, 0.025);
      layer(out, [['lowpass', 400]], 0.05);
    },
    tick(t) { for (let i = 0; i < 6; i++) if (Math.random() < 0.6) blip({ t: t + rnd(0, 0.25), freq: rnd(1500, 4000), q: 2, dur: 0.008, peak: rnd(0.012, 0.03), pan: rnd(-0.9, 0.9) }); },
  },
  // running water: lots of tiny bubbles, each one a quick rising note (the
  // sound real bubbles make as they pop), over the rush of the current
  stream: {
    level: 1.1, // a gentle brook, sitting under the music
    start(out) {
      const a = layer(out, [['bandpass', 700, 0.5]], 0.09); lfo(a.fs[0].frequency, 0.11, 220); lfo(a.g.gain, 0.17, 0.03);
      const b = layer(out, [['lowpass', 220]], 0.06); lfo(b.g.gain, 0.06, 0.02); // the fall behind it
    },
    tick(t) {
      const n = 3 + Math.floor(Math.random() * 4);
      for (let i = 0; i < n; i++) {
        const f = rnd(300, 800), d = rnd(0.025, 0.06);
        ping({ t: t + rnd(0, 0.25), freq: f, slideTo: f * rnd(1.4, 2), dur: d, peak: rnd(0.006, 0.02), a: 0.006, pan: rnd(-0.6, 0.6) });
      }
      if (Math.random() < 0.06) { const f = rnd(180, 300); ping({ t: t + rnd(0, 0.2), freq: f, slideTo: f * 1.8, dur: 0.1, peak: 0.02, a: 0.01, pan: rnd(-0.4, 0.4) }); } // a soft glug
      if (currentTheme().id === 'forest' && Math.random() < 0.03) { const f = rnd(2200, 3400), t0 = t + rnd(0, 0.2); for (let i = 0; i < 3; i++) ping({ t: t0 + i * 0.09, freq: f, slideTo: f * 1.4, dur: 0.05, peak: 0.02 }); }
    },
  },
  // the sea: swells roll in and break, then the foam fizzes and hisses as
  // the water draws back over the sand
  // a waterfall: a full, steady rush of falling water, the deep roar where
  // it lands, and endless splashes spread all around
  waterfall: {
    level: 0.95,
    start(out) {
      const a = layer(out, [['lowpass', 2600], ['highpass', 250]], 0.12); lfo(a.g.gain, 0.9, 0.012); lfo(a.g.gain, 0.23, 0.015);
      layer(out, [['lowpass', 160]], 0.09); // where it lands
      layer(out, [['bandpass', 1400, 0.7]], 0.03);
    },
    tick(t) {
      for (let i = 0; i < 12; i++) blip({ t: t + rnd(0, 0.25), freq: rnd(700, 3000), q: rnd(1, 3), dur: rnd(0.01, 0.03), peak: rnd(0.01, 0.035), pan: rnd(-0.9, 0.9) });
    },
  },
  // a garden fountain: water splashing back into a basin, light and lively
  fountain: {
    level: 1.6,
    start(out) { layer(out, [['highpass', 900], ['lowpass', 5000]], 0.03); layer(out, [['lowpass', 300]], 0.02); },
    tick(t) {
      for (let i = 0; i < 9; i++) {
        const at = t + rnd(0, 0.25), pan = rnd(-0.6, 0.6);
        blip({ t: at, freq: rnd(1200, 4500), q: rnd(2, 5), dur: rnd(0.008, 0.025), peak: rnd(0.012, 0.05), pan });
        if (Math.random() < 0.25) { const f = rnd(600, 1300); ping({ t: at, freq: f, slideTo: f * rnd(1.5, 2.2), dur: rnd(0.02, 0.04), peak: rnd(0.005, 0.014), a: 0.003, pan }); }
      }
    },
  },
  waves: {
    start(out) {
      nat.wave = layer(out, [['lowpass', 900]], 0.02);
      nat.foam = layer(out, [['highpass', 2200], ['lowpass', 9000]], 0.002);
      layer(out, [['lowpass', 180]], 0.04);
    },
    tick(t) {
      if (nat.foamUntil && t < nat.foamUntil) { // fizz while the foam runs back
        const left = (nat.foamUntil - t) / nat.foamLen;
        for (let i = 0; i < 10; i++) if (Math.random() < 0.8) blip({ t: t + rnd(0, 0.25), freq: rnd(3000, 8000), q: 4, dur: 0.006, peak: rnd(0.005, 0.02) * left, pan: rnd(-0.9, 0.9) });
      }
      if (t < (nat.nextWave || 0)) return;
      const g = nat.wave.g.gain, f = nat.wave.fs[0].frequency, len = rnd(6, 10), crest = t + len * 0.38;
      g.setTargetAtTime(rnd(0.16, 0.24), t, len * 0.18); g.setTargetAtTime(0.02, t + len * 0.45, len * 0.2);
      f.setTargetAtTime(rnd(1300, 1800), t, len * 0.2); f.setTargetAtTime(600, t + len * 0.45, len * 0.25);
      const fg = nat.foam.g.gain; // the foam swells as the wave breaks and lingers after it
      fg.setTargetAtTime(rnd(0.05, 0.08), crest, 0.35); fg.setTargetAtTime(0.002, crest + len * 0.25, len * 0.18);
      nat.foamLen = len * 0.55; nat.foamUntil = crest + nat.foamLen;
      nat.nextWave = t + len;
    },
  },
  wind: {
    start(out) { const a = layer(out, [['bandpass', 500, 1.2]], 0.11); lfo(a.fs[0].frequency, 0.05, 220); lfo(a.g.gain, 0.09, 0.05); layer(out, [['lowpass', 200]], 0.04); },
    tick() {},
  },
  // a fire in the hearth. Fire is mostly crackle: lots of small, uneven
  // snaps of burning wood, in little bursts, over the low lapping of the
  // flames (short, quick puffs, not a steady whoosh, which sounds like wind),
  // with the odd proper pop and its sparks
  fire: {
    level: 6, // short sounds with gaps between, so it's lifted to match the others
    start(out) {
      layer(out, [['lowpass', 500], ['highpass', 60]], 0.03); // the glow underneath
      layer(out, [['highpass', 3500]], 0.0015); // hiss of the sap
      nat.nextPop = ac().currentTime + rnd(8, 16);
      nat.burst = 0;
    },
    tick(t) {
      // flames lapping: short, low puffs at uneven moments
      for (let i = 0; i < 2; i++) if (Math.random() < 0.6) blip({ t: t + rnd(0, 0.25), freq: rnd(160, 420), q: 0.8, type: 'lowpass', dur: rnd(0.08, 0.22), peak: rnd(0.05, 0.12), a: rnd(0.02, 0.05), pan: rnd(-0.3, 0.3) });
      // crackle comes in bursts: a few quiet moments, then a run of snaps
      if (nat.burst <= 0 && Math.random() < 0.3) nat.burst = 2 + Math.floor(Math.random() * 5);
      const snaps = nat.burst > 0 ? 6 + Math.floor(Math.random() * 6) : 2;
      nat.burst--;
      for (let i = 0; i < snaps; i++) {
        const loud = Math.pow(Math.random(), 3); // mostly tiny, a few bigger
        blip({ t: t + rnd(0, 0.25), freq: rnd(1200, 3800), q: rnd(0.8, 2), dur: rnd(0.002, 0.008), peak: 0.03 + loud * 0.22, pan: rnd(-0.5, 0.5) });
      }
      if (t >= nat.nextPop) { // a pop, spaced well apart
        const at = t + rnd(0, 0.2), pan = rnd(-0.3, 0.3);
        blip({ t: at, freq: rnd(700, 1100), q: 1.2, dur: 0.06, peak: 0.2, pan });
        ping({ t: at, freq: rnd(140, 190), slideTo: 60, dur: 0.1, peak: 0.07, pan });
        for (let k = 0; k < 5; k++) blip({ t: at + 0.04 + k * rnd(0.03, 0.08), freq: rnd(2000, 4500), q: 2, dur: 0.004, peak: rnd(0.05, 0.12), pan: pan + rnd(-0.2, 0.2) }); // sparks
        nat.nextPop = t + rnd(12, 28);
      }
    },
  },
  night: {
    start(out) { const a = layer(out, [['bandpass', 400, 1]], 0.05); lfo(a.g.gain, 0.06, 0.02); },
    tick(t) {
      if (t < (nat.nextChirp || 0)) return;
      const f = rnd(4200, 4800);
      for (let i = 0; i < 4; i++) ping({ t: t + i * 0.06, freq: f, dur: 0.035, peak: 0.012 });
      nat.nextChirp = t + rnd(0.7, 1.6);
    },
  },
};
function startNature(id) {
  const c = ac();
  const out = c.createGain();
  out.gain.setValueAtTime(0.0001, c.currentTime);
  out.gain.linearRampToValueAtTime(0.55 * (SCAPES[id].level || 1), c.currentTime + 2.5);
  out.connect(master);
  nat = { id, out, stops: [] };
  SCAPES[id].start(out);
  const tick = () => SCAPES[id].tick(c.currentTime + 0.1);
  tick(); nat.timer = setInterval(tick, 250);
}
function stopNature() {
  if (!nat) return;
  const { out, stops, timer } = nat, c = ctx;
  clearInterval(timer);
  out.gain.cancelScheduledValues(c.currentTime);
  out.gain.setValueAtTime(out.gain.value, c.currentTime);
  out.gain.linearRampToValueAtTime(0, c.currentTime + 1);
  setTimeout(() => { stops.forEach(s => { try { s.stop(); } catch { /* already stopped */ } }); out.disconnect(); }, 1200);
  nat = null;
}
function syncNature() {
  const want = enabled && setting('nature') && unlocked && !document.hidden ? natureId() : null;
  if (nat && nat.id === want) return;
  stopNature();
  if (want && SCAPES[want]) startNature(want);
}
export const naturePlaying = () => nat?.id || null;

onSetting((key, v) => {
  if (key === 'sound') { enabled = v; if (v && unlocked) ac(); else if (!v) window.speechSynthesis?.cancel(); }
  if (key === 'volume') { volume = v; if (master) master.gain.setTargetAtTime(gainFor(v), ctx.currentTime, 0.03); }
  if (key === 'vibration') buzzOn = v;
  if (key === 'sound' || key === 'music') syncMusic();
  if (key === 'sound' || key === 'nature' || key === 'natureKind' || key === 'theme') syncNature();
});
document.addEventListener('visibilitychange', () => {
  syncMusic(); syncNature();
  if (document.hidden && ctx) { clearTimeout(resting); resting = setTimeout(rest, 1500); } // once they've faded out
});

// unlock audio on first gesture (mobile browsers require this)
const unlock = () => {
  unlocked = true;
  if (enabled) ac();
  syncMusic(); syncNature();
  window.removeEventListener('pointerdown', unlock); window.removeEventListener('keydown', unlock);
};
window.addEventListener('pointerdown', unlock);
window.addEventListener('keydown', unlock);
