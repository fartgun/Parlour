// Match effects shared by Mahjong and Tile Smash: two tiles slap together and
// shatter, and a combo counter with escalating (spoken) words.
import { h } from '../../core/ui.js';
import { sfx, haptic, say } from '../../core/audio.js';

// words that land as a run of matches grows; `at` is matches in the run
export const TIERS = [
  { at: 2, word: 'Good', ink: 'var(--teal)' },
  { at: 4, word: 'Great', ink: 'var(--mustard)' },
  { at: 6, word: 'Excellent', ink: 'var(--mustard)' },
  { at: 9, word: 'Amazing', ink: 'var(--tomato)' },
  { at: 12, word: 'Fantastic', ink: 'var(--tomato)' },
  { at: 16, word: 'Incredible', ink: 'var(--lilac)' },
  { at: 20, word: 'Unstoppable', ink: 'var(--lilac)' },
  { at: 25, word: 'Legendary', ink: 'var(--tomato)' },
];
// past the last word the run keeps going: a new word every 5 matches
const BEYOND = ['Mythic', 'Godlike', 'Unreal', 'Phenomenal', 'Transcendent'];
const BEYOND_INKS = ['var(--lilac)', 'var(--teal)', 'var(--tomato)', 'var(--mustard)'];
const LAST = TIERS[TIERS.length - 1].at;
export function tierInfo(t) {
  if (t < TIERS.length) return TIERS[t];
  const k = t - TIERS.length;
  return { at: LAST + 5 * (k + 1), word: BEYOND[k % BEYOND.length], ink: BEYOND_INKS[k % BEYOND_INKS.length] };
}
export function tierOf(run) {
  if (run > LAST) return TIERS.length - 1 + Math.floor((run - LAST) / 5);
  let t = -1; TIERS.forEach((x, i) => { if (run >= x.at) t = i; }); return t;
}
export const inkOf = (run) => tierOf(run) < 0 ? 'var(--mustard)' : tierInfo(tierOf(run)).ink;
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const STAR = '<svg viewBox="-50 -50 100 100"><polygon points="' + Array.from({ length: 20 }, (_, i) => {
  const r = i % 2 ? 22 : 46, a = (i / 20) * Math.PI * 2;
  return `${(Math.cos(a) * r).toFixed(1)},${(Math.sin(a) * r).toFixed(1)}`;
}).join(' ') + '"/></svg>';

// The two tiles fly at each other, slap together edge to edge, squash and
// shatter. Copies do the flying, so the callers hide or drop the real tiles
// at once. Both tiles must be positioned inside `layer`. `run` is the combo
// count this match makes. Returns ms until impact.
export function smashPair(layer, ea, eb, run = 1) {
  if (calm.matches) return 0;
  const n = run - 1;
  const tw = ea.offsetWidth, th = ea.offsetHeight;
  const c = [ea, eb].map(e => ({ x: e.offsetLeft + tw / 2, y: e.offsetTop + th / 2 }));
  const mx = (c[0].x + c[1].x) / 2, my = (c[0].y + c[1].y) / 2;
  let ux = c[0].x - c[1].x, uy = c[0].y - c[1].y;
  const len = Math.hypot(ux, uy) || 1; ux /= len; uy /= len;
  const half = (Math.abs(ux) * tw + Math.abs(uy) * th) / 2 * 0.96; // meet edge to edge
  const fly = Math.round(Math.min(210, 110 + len * 0.3));
  const total = fly + 230, hit = fly / total;
  const at = (f) => hit + (1 - hit) * f;
  [ea, eb].forEach((e, k) => {
    const s = k ? -1 : 1, tilt = s * (5 + Math.min(n, 5) * 2);
    const dx = mx + ux * half * s - c[k].x, dy = my + uy * half * s - c[k].y;
    const ghost = e.cloneNode(true);
    ghost.className = 'mj-tile mj-fly';
    ghost.removeAttribute('data-i'); ghost.setAttribute('aria-hidden', 'true'); ghost.tabIndex = -1;
    ghost.style.animationDelay = ''; ghost.style.zIndex = 100001 + k;
    ghost.style.left = e.offsetLeft + 'px'; ghost.style.top = e.offsetTop + 'px';
    ghost.style.width = tw + 'px'; ghost.style.height = th + 'px';
    layer.append(ghost);
    const T = (x, y, rest = '') => `translate(${x}px, ${y}px) ${rest}`;
    ghost.animate([
      { transform: T(0, -4), easing: 'cubic-bezier(.55, 0, .9, .5)' }, // speeds up into the hit
      { transform: T(dx, dy, `rotate(${-tilt / 3}deg)`), offset: hit },
      { transform: T(dx - ux * s * 3, dy - uy * s * 3, 'scale(1.1, .86)'), offset: at(.14) },
      { transform: T(dx, dy, 'scale(1.06)'), offset: at(.36), opacity: 1 },
      { transform: T(dx + ux * s * tw * .5, dy + uy * s * th * .4 - 10, `scale(.35) rotate(${tilt * 2}deg)`), opacity: 0 },
    ], { duration: total, fill: 'forwards' }).finished.then(() => ghost.remove(), () => ghost.remove());
  });
  setTimeout(() => shatter(layer, mx, my, run, tw), fly);
  return fly;
}

// the pair shatters into paper shards that spray out, then fall away
export function shatter(layer, x, y, run = 1, tw = 50) {
  const n = run - 1, ink = inkOf(run);
  const star = h('div', { class: 'mj-star', html: STAR });
  star.style.cssText = `left:${x}px;top:${y}px;--c:${ink};--s:${1 + Math.min(n, 6) * .1};--tw:${tw}px`;
  star.addEventListener('animationend', () => star.remove());
  layer.append(star);
  const count = 22 + Math.min(n, 10) * 2;
  for (let k = 0; k < count; k++) {
    const kind = k % 5; // mostly paper shards, some ink and combo-ink slivers
    const chip = h('i', { class: 'mj-chip' + (kind >= 3 ? ' tri' : '') });
    const size = 4 + Math.random() * (kind >= 3 ? 9 : 7);
    chip.style.cssText = `left:${x}px;top:${y}px;width:${size}px;height:${size * (kind === 2 ? .45 : 1)}px;` +
      `background:${kind === 3 ? ink : kind === 4 ? 'var(--ink)' : 'var(--paper)'}`;
    layer.append(chip);
    const ang = Math.random() * Math.PI * 2, dist = 50 + Math.random() * 90 + Math.min(n, 10) * 5;
    const ox = Math.cos(ang) * dist, oy = Math.sin(ang) * dist * .8 - 20;
    const spin = (Math.random() * 2 - 1) * 540;
    chip.animate([
      { transform: 'translate(-50%, -50%) rotate(0)', easing: 'cubic-bezier(.1, .8, .3, 1)' },
      { transform: `translate(calc(-50% + ${ox}px), calc(-50% + ${oy}px)) rotate(${spin * .6}deg)`, offset: .45, easing: 'cubic-bezier(.5, 0, .9, .6)' },
      { transform: `translate(calc(-50% + ${ox * 1.15}px), calc(-50% + ${oy + 70 + Math.random() * 60}px)) rotate(${spin}deg) scale(.6)`, opacity: 0 },
    ], { duration: 650 + Math.random() * 300, fill: 'forwards' })
      .finished.then(() => chip.remove(), () => chip.remove());
  }
}

// A combo counter pinned to the top of `host`: it pumps on every match in a
// run, and each time the run reaches a new tier the next word slaps on
// beneath it and is spoken aloud. It fades between matches; the count lives
// on until the player breaks the run.
export function comboBanner(host) {
  const num = h('b', {}), word = h('span', { class: 'mj-combo-word' });
  const el = h('div', { class: 'mj-combo', 'aria-live': 'polite' },
    h('span', { class: 'mj-combo-count' }, h('small', { class: 'mono' }, 'combo'), num), word);
  host.append(el);
  let timer = null;
  const restart = (node, cls) => { node.classList.remove(cls); void node.offsetWidth; node.classList.add(cls); };
  const show = (run, milestone) => {
    const t = tierOf(run);
    num.textContent = run;
    el.style.setProperty('--c', inkOf(run));
    el.classList.toggle('big', t >= 3);
    if (t >= 0) word.textContent = tierInfo(t).word + (t >= 5 ? '!' : '');
    word.hidden = t < 0;
    el.classList.remove('out'); el.classList.add('on');
    restart(el, 'pump');
    if (milestone) restart(word, 'slap');
    clearTimeout(timer);
    timer = setTimeout(() => el.classList.add('out'), 1600);
  };
  return {
    // call at the moment of impact: sound, buzz, counter and voice together.
    // `sound` swaps the hit sound; `buzz: false` saves the buzz for new words,
    // for games where a hit is an ordinary tap.
    hit(run, { sound = sfx.match, buzz = true } = {}) {
      const t = tierOf(run), milestone = t >= 0 && tierInfo(t).at === run;
      sound(run - 1);
      if (milestone) { sfx.combo(t); say(tierInfo(t).word, { pitch: 0.9 + Math.min(t, 9) * 0.08, rate: 1 + Math.min(t, 9) * 0.03 }); }
      if (milestone) haptic(45); else if (buzz) haptic(Math.min(14 + run * 4, 36));
      if (run >= 2) show(run, milestone);
    },
    hide() { clearTimeout(timer); el.classList.remove('on', 'out', 'pump'); },
  };
}
