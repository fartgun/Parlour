// Inkpress sound kit: every sound is synthesised live with Web Audio,
// so there are no audio files and each play is slightly different (pitch
// and timing jitter), which keeps repeated actions from sounding robotic.

let ctx = null;
let master = null;
let enabled = JSON.parse(localStorage.getItem('pp.sound') ?? 'true');

function ac() {
  if (!ctx) {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = 0.7;
    // gentle glue so stacked sounds don't clip
    const comp = ctx.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 4;
    master.connect(comp).connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
  return ctx;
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
function burst({ t = 0, freq = 2000, q = 1, type = 'bandpass', dur = 0.06, peak = 0.5, sweepTo }) {
  const c = ac(); const now = c.currentTime + t;
  const n = noise(); const f = c.createBiquadFilter(); const g = c.createGain();
  f.type = type; f.frequency.setValueAtTime(jitter(freq), now); f.Q.value = q;
  if (sweepTo) f.frequency.exponentialRampToValueAtTime(sweepTo, now + dur);
  env(g, now, 0.002, peak, dur);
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
  },
  undo()  { burst({ freq: 1800, q: 1, dur: 0.1, peak: 0.25, sweepTo: 700 }); },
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
    const lap = Math.floor(combo / 10), step = combo % 10;
    const key = (lap * 5) % 12;                 // up a fourth each lap, wrapping
    const st = PENTA[step] + key - (key > 6 ? 12 : 0);
    tone({ t: 0.05, freq: note(st, 392), type: 'triangle', dur: 0.3, peak: 0.2 });
    tone({ t: 0.05, freq: note(st + 7, 392), type: 'sine', dur: 0.24, peak: 0.08 });
    if (combo >= 1) tone({ t: 0.11, freq: note(st + 12, 392), type: 'triangle', dur: 0.26, peak: 0.12 });
    if (lap >= 1) tone({ t: 0.08, freq: note(st + 4, 392), type: 'sine', dur: 0.28, peak: 0.07 }); // a third: brighter
    if (lap >= 2) { // a little run of sparkles, a different pattern each match
      const pat = [[0, 2, 4], [4, 2, 5], [1, 3, 5], [5, 4, 2]][combo % 4];
      pat.forEach((d, i) => tone({ t: 0.16 + i * 0.045, freq: note(st + PENTA[d] + 12, 392), type: 'sine', dur: 0.1, peak: 0.06 }));
    }
    // shards skittering away
    for (let i = 0; i < 4 + Math.min(c, 4); i++)
      burst({ t: 0.05 + i * 0.03 + Math.random() * 0.03, freq: 3800 + Math.random() * 2600, q: 8, dur: 0.025, peak: 0.12 });
  },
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
  tiles() { for (let i = 0; i < 18; i++) burst({ t: i * 0.03 + Math.random() * 0.02, freq: 1500 + Math.random() * 900, q: 5, dur: 0.035, peak: 0.25 }); },
  // win: a rising pentatonic run then a sparkle
  win() {
    [0, 2, 4, 5, 7, 9].forEach((st, i) => tone({ t: i * 0.08, freq: note(PENTA[st]), type: 'triangle', dur: 0.3, peak: 0.2 }));
    for (let i = 0; i < 10; i++) tone({ t: 0.5 + i * 0.05, freq: note(PENTA[5 + (i % 6)], 1046.5), dur: 0.12, peak: 0.06 });
  },
};

export const sfx = new Proxy(kit, {
  get(target, k) {
    const fn = target[k];
    return (...a) => { if (!enabled || !fn) return; try { fn(...a); } catch { /* audio not ready */ } };
  },
});

export function haptic(ms = 8) {
  if (enabled && navigator.vibrate) navigator.vibrate(ms);
}

// Spoken words for combo callouts, using the device's own speech voice
// (works offline, no audio files). Follows the sound toggle.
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
  if (!enabled || !window.speechSynthesis) return;
  try {
    speechSynthesis.cancel();
    const u = new SpeechSynthesisUtterance(text);
    const v = pickVoice(); if (v) { u.voice = v; u.lang = v.lang; }
    u.pitch = Math.min(pitch, 2); u.rate = Math.min(rate, 1.6); u.volume = 1;
    speechSynthesis.speak(u);
  } catch { /* no speech on this device */ }
}

export function soundOn() { return enabled; }
export function setSound(on) {
  enabled = on;
  localStorage.setItem('pp.sound', JSON.stringify(on));
  if (on) ac();
}

// unlock audio on first gesture (mobile browsers require this)
window.addEventListener('pointerdown', () => { if (enabled) ac(); }, { once: true });
