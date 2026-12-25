// Larder's drawings. Everything is a small SVG in the theme's own inks, like
// the rest of Parlour, then printed once onto a canvas at the size it's needed
// so a crowded wave costs one drawImage each. Bugs face right and have two
// frames of legs or wings.
import { animalParts } from '../../core/cardbacks.js';

const I = 'var(--cb-ink, var(--ink))', P = 'var(--cb-light, var(--paper))';
const f = (c, w = 2.6) => `style="fill:${c};stroke:${I};stroke-width:${w};stroke-linejoin:round;stroke-linecap:round"`;
const l = (c = I, w = 2.6) => `style="fill:none;stroke:${c};stroke-width:${w};stroke-linecap:round;stroke-linejoin:round"`;
const flat = (c, o = 1) => `style="fill:${c};opacity:${o}"`;
const eye = (x, y, r = 3.4) => `<circle cx="${x}" cy="${y}" r="${r}" ${f(P, 1.6)}/><circle cx="${x + r * .3}" cy="${y}" r="${r * .5}" ${flat(I)}/>`;
const legs = (list, n, len = 9) => `<path d="${list.map(([x, y], i) => { const s = (i % 2 ? 1 : -1) * (n ? 3 : -3); return `M${x} ${y}q${s - 1} ${len * .5} ${s} ${len}`; }).join('')}" ${l()}/>`;

// Two frames each, in a 60 by 60 box with the feet near 52
const BUG = {
  ant: (n) => legs([[24, 41], [31, 42], [37, 41]], n, 10) + `<path d="M45 26q2-9 8-10M42 26q-1-9 4-13" ${l(I, 2.2)}/><ellipse cx="15" cy="36" rx="12" ry="9.5" ${f('var(--tomato)')}/><ellipse cx="30" cy="38" rx="6" ry="5.5" ${f('var(--tomato)')}/><circle cx="44" cy="34" r="10" ${f('var(--tomato)')}/><path d="M9 32q5-4 11-1" ${l(P, 2)}/>${eye(47, 32)}<path d="M46 39q3 2 5 0" ${l(I, 1.8)}/>`,
  cricket: (n) => `<path d="${n ? 'M20 38 10 24 5 50M26 40 22 52M38 40 41 52' : 'M20 38 16 18 6 44M26 40 20 51M38 40 44 50'}" ${l(I, 3)}/><path d="M48 24q6-14-6-19M44 24q0-12-10-15" ${l(I, 2)}/><path d="M6 34Q16 24 36 26q8 2 6 12-6 8-22 6Q10 42 6 34z" ${f('var(--moss)')}/><path d="M10 33q12-5 24-2" ${l(I, 1.8)}/><circle cx="46" cy="32" r="9" ${f('var(--moss)')}/>${eye(49, 30)}<path d="M47 37q3 2 5-1" ${l(I, 1.8)}/>`,
  beetle: (n) => legs([[17, 44], [27, 45], [37, 44]], n, 8) + `<circle cx="48" cy="36" r="8.5" ${f('var(--ink-soft)')}/><path d="M50 28q1-7 7-8" ${l(I, 2.2)}/><path d="M5 43Q5 15 26 15T46 43q-20 5-41 0z" ${f('var(--sky)')}/><path d="M27 16q-3 14-1 29" ${l(I, 2.2)}/><path d="M11 32q2-8 8-11" ${l(P, 2.4)}/>${eye(51, 35, 3)}`,
  moth: (n) => (n ? `<path d="M28 32Q6 2 4 20q0 12 24 14zM30 32Q34 0 44 8q6 10-12 26z" ${f(P)}/><circle cx="13" cy="20" r="3.4" ${flat('var(--rose)')}/><circle cx="40" cy="15" r="2.6" ${flat('var(--rose)')}/>` : `<path d="M28 34Q2 26 5 42q4 10 24-4zM31 33Q42 14 50 22q2 10-18 14z" ${f(P)}/><circle cx="13" cy="38" r="3" ${flat('var(--rose)')}/><circle cx="43" cy="25" r="2.4" ${flat('var(--rose)')}/>`) + `<ellipse cx="29" cy="37" rx="13" ry="6.5" transform="rotate(-8 29 37)" ${f('var(--lilac)')}/><circle cx="43" cy="34" r="7.5" ${f('var(--lilac)')}/><path d="M45 27q1-8 8-10M42 27q-2-7 2-11" ${l(I, 2)}/>${eye(46, 33, 2.8)}`,
  snail: (n) => `<path d="M4 52q${n ? 2 : 6}-9 16-9h20q2-14 10-14 8 2 6 12-2 11-14 11z" ${f(P)}/><path d="M48 30l-1-12M54 31l4-11" ${l(I, 2.4)}/><circle cx="47" cy="17" r="2.6" ${flat(I)}/><circle cx="58" cy="19" r="2.6" ${flat(I)}/><circle cx="24" cy="30" r="17" ${f('var(--mustard)')}/><path d="M24 30q5-4 1-8-8-3-10 7 0 12 12 11 11-2 9-15" ${l(I, 2.4)}/><path d="M48 41q3 2 5 0" ${l(I, 1.8)}/>`,
  slug: (n) => `<path d="M${n ? 3 : 7} 52q3-10 14-11 12-4 24-2 1-10 9-10 8 2 6 12-2 11-14 11z" ${f(P)}/><path d="M48 30l-3-11M54 31l3-12" ${l(I, 2.4)}/><circle cx="45" cy="18" r="2.6" ${flat(I)}/><circle cx="57" cy="18" r="2.6" ${flat(I)}/><path d="M16 45q8-2 16 0" ${l('var(--rose)', 2.4)}/><circle cx="50" cy="42" r="2.4" ${flat(I)}/>`,
  stick: (n) => `<path d="${n ? 'M16 34 8 52M28 32l-2 20M38 30l8 21' : 'M16 34l-2 18M28 32l6 20M38 30l2 22'}" ${l(I, 2.6)}/><path d="M50 25q4-8 9-8M49 24q0-8 5-12" ${l(I, 2)}/><path d="M3 36 46 23q9-1 9 4t-7 6L5 42q-4-2-2-6z" ${f('var(--brown)')}/><path d="M14 35l1 4M25 32l1 4M35 29l1 4" ${l(I, 2)}/><path d="M20 33q-4-9 3-13 4 6 0 12z" ${f('var(--moss)', 2)}/>${eye(49, 27, 2.6)}`,
  ladybird: (n) => legs([[18, 44], [28, 45], [38, 44]], n, 8) + `<circle cx="47" cy="37" r="8.5" ${f(I)}/><path d="M49 29q1-7 6-8M45 29q-1-6 2-10" ${l(I, 2)}/><path d="M5 44Q5 16 26 16T45 44q-20 4-40 0z" ${f('var(--rose)')}/><path d="M26 16v29" ${l(I, 2.2)}/><path d="M12 34h8M16 30v8M31 33h8M35 29v8" ${l(P, 3)}/>${eye(50, 36, 3)}`,
  caterpillar: (n) => [[10, 0], [21, 1], [32, 0]].map(([x, o]) => { const up = (o ? n : !n) ? 4 : 0; return `<path d="M${x} ${46 - up}v6" ${l(I, 2.4)}/><circle cx="${x}" cy="${40 - up}" r="10" ${f(o ? 'var(--mustard)' : 'var(--moss)')}/>`; }).join('') + `<path d="M46 24q0-9 6-10M42 24q-3-8 1-11" ${l(I, 2.2)}/><circle cx="45" cy="35" r="12" ${f('var(--moss)')}/>${eye(49, 32, 3.4)}<circle cx="42" cy="40" r="2.4" ${flat('var(--rose)')}/><path d="M48 40q3 2 5-1" ${l(I, 1.8)}/>`,
  cocoon: () => `<path d="M30 6q18 10 16 28-3 18-16 20-13-2-16-20Q12 16 30 6z" ${f(P)}/><path d="M18 18q12 8 25 2M14 29q15 9 32 2M16 40q14 8 27 1" ${l(I, 2)}/><path d="M24 33q3 3 5 0M34 33q3 3 5 0" ${l(I, 2)}/>`,
  stag: (n) => legs([[14, 46], [24, 47], [34, 46]], n, 7) + `<path d="M47 30Q50 10 61 9q-1 6-6 8 4 0 5 3-6 1-7 9zM44 32Q42 14 50 8q3 6-1 10" ${f('var(--mustard)')}/><circle cx="46" cy="37" r="9.5" ${f('var(--ink-soft)')}/><path d="M2 46Q1 13 23 13T43 46q-20 5-41 0z" ${f('var(--teal)')}/><path d="M24 14q-3 16-1 34" ${l(I, 2.2)}/><path d="M8 33q2-9 9-13" ${l(P, 2.6)}/><path d="M13 38l5 4M31 24l5 3M31 35l6 2" ${l('var(--mustard)', 2.6)}/>${eye(49, 36, 3.4)}<path d="M46 31l7 2" ${l(I, 2.2)}/>`,
  queen: (n) => legs([[23, 43], [30, 44], [37, 43]], n, 9) + `<ellipse cx="14" cy="34" rx="13" ry="14" ${f('var(--tomato)')}/><path d="M5 27q8 5 18 0M3 37q10 6 22 1" ${l(I, 2)}/><ellipse cx="31" cy="38" rx="6.5" ry="6" ${f('var(--tomato)')}/><circle cx="45" cy="35" r="11" ${f('var(--tomato)')}/><path d="M36 26 35 12l6 6 4-9 4 9 6-6-1 14q-9-4-18 0z" ${f('var(--mustard)')}/>${eye(49, 34, 3.4)}<circle cx="42" cy="40" r="2.4" ${flat('var(--rose)')}/><path d="M47 41q3 2 5-1" ${l(I, 1.8)}/>`,
  moonmoth: (n) => (n ? `<path d="M30 34Q-2-6 2 18q2 16 26 20zM32 34Q36-6 52 4q8 12-18 34z" ${f('var(--lilac)')}/><path d="M12 14a6 6 0 1 0 6 8 5 5 0 0 1-6-8zM44 9a5 5 0 1 0 5 7 4 4 0 0 1-5-7z" ${flat('var(--mustard)')}/>` : `<path d="M30 34Q-4 20 1 42q6 16 30-4zM33 34Q48 6 57 18q2 14-24 20z" ${f('var(--lilac)')}/><path d="M12 32a6 6 0 1 0 6 8 5 5 0 0 1-6-8zM48 18a5 5 0 1 0 5 6 4 4 0 0 1-5-6z" ${flat('var(--mustard)')}/>`) + `<ellipse cx="30" cy="39" rx="14" ry="7.5" transform="rotate(-8 30 39)" ${f(P)}/><path d="M22 34l3 11M30 32l3 12" ${l(I, 1.8)}/><circle cx="45" cy="35" r="9" ${f(P)}/><path d="M47 27q0-10 9-13M43 27q-4-9 1-14M52 18l4 2M42 18l-4 1" ${l(I, 2)}/>${eye(48, 34, 3.4)}`,
};

const THING = {
  cone: `<path d="M30 6q17 10 15 30-5 18-15 18T15 36Q13 16 30 6z" ${f('var(--brown)', 4)}/><path d="M18 24q12 9 24 0M16 37q14 9 28 0" ${l('var(--mustard)', 3.4)}/>`,
  nut: `<path d="M10 28q0-20 20-20t20 20q-20 8-40 0z" ${f('var(--brown)', 4)}/><path d="M13 29q2 22 17 26 15-4 17-26-17 7-34 0z" ${f('var(--mustard)', 4)}/><path d="M30 8V3" ${l(I, 4)}/>`,
  pot: `<path d="M12 18h36q8 34-6 38H18Q4 52 12 18z" ${f('var(--mustard)', 3.4)}/><rect x="10" y="8" width="40" height="11" rx="4" ${f('var(--brown)', 3.4)}/><path d="M18 20q0 14 5 14t5-10 6 0 5 4 4-8" ${l(P, 3)}/>`,
  burr: `<path d="${Array.from({ length: 10 }, (_, i) => { const a = i / 10 * 6.283; return `M${30 + 10 * Math.cos(a)} ${34 + 9 * Math.sin(a)}L${30 + 24 * Math.cos(a)} ${34 + 20 * Math.sin(a)}`; }).join('')}" ${l(I, 4)}/><circle cx="30" cy="34" r="13" ${f('var(--rose)', 3.4)}/><path d="M24 31l5 4M32 28l5 5M27 40l7-1" ${l(I, 2.4)}/>`,
  acorn: `<path d="M12 27q0-18 18-18t18 18q-18 8-36 0z" ${f('var(--brown)', 3.6)}/><path d="M15 29q1 19 15 25 14-6 15-25-15 6-30 0z" ${f('var(--mustard)', 3.6)}/><path d="M30 9q0-5 4-6" ${l(I, 4)}/><path d="M21 35q1 7 5 10" ${l(P, 3)}/>`,
  berry: `<circle cx="22" cy="38" r="13" ${f('var(--lilac)', 3.6)}/><circle cx="40" cy="40" r="12" ${f('var(--tomato)', 3.6)}/><path d="M24 25Q28 10 42 8M38 28q-2-10 4-20" ${l(I, 3.4)}/><path d="M42 8q10-6 15 3-8 6-15-3z" ${f('var(--moss)', 3)}/><path d="M15 36q1-5 6-6" ${l(P, 3)}/>`,
  zz: `<path d="M12 14h18L12 34h18M36 32h12L36 46h12" ${l(I, 9)}/><path d="M12 14h18L12 34h18M36 32h12L36 46h12" ${l(P, 4.4)}/>`,
  stone: `<path d="M6 46Q4 28 18 22q8-12 20-6 16 2 16 18 4 8-2 13-24 5-46-1z" ${f('color-mix-stone')}/><path d="M16 32q3-6 8-7M34 26q6 0 8 6" ${l(I, 2)}/>`,
  stump: `<path d="M9 26q-1 18-6 24 27 8 54 0-5-6-6-24z" ${f('var(--brown)')}/><ellipse cx="30" cy="25" rx="21" ry="10" ${f(P)}/><ellipse cx="30" cy="25" rx="12" ry="5.4" ${l(I, 1.8)}/><ellipse cx="30" cy="25" rx="4" ry="1.8" ${l(I, 1.8)}/><path d="M16 38v9M31 40v9M44 38v8" ${l(I, 2)}/>`,
  lily: `<path d="M30 34 52 24Q60 40 46 48T14 49Q0 40 10 27T44 18z" ${f('var(--moss)')}/><path d="M30 34 14 30M30 34 20 45M30 34l16 8" ${l(I, 1.6)}/>`,
  larder: `<path d="M10 100Q22 80 18 54 14 30 30 16 60 2 90 16q16 14 12 38-4 26 8 46-50 12-100 0z" ${f('var(--brown)', 3)}/><path d="M26 34q4-10 14-14M92 40q-2-10-8-14M22 84q6-10 5-20M98 86q-6-10-5-20" ${l(I, 2.2)}/><path d="M36 94Q32 46 60 44T84 94q-24 6-48 0z" ${f(I, 3)}/><path d="M22 12Q30-8 46 4 60-10 74 4q18-10 22 8 4 14-14 12-22 8-46 0-18 2-14-12z" ${f('var(--moss)', 3)}/><path d="M36 10q5 5 10 0M62 8q5 5 10 0" ${l(I, 2)}/>`,
  tuft: `<path d="M20 50Q18 36 10 30M29 50Q28 32 30 22M38 50q2-14 11-19" ${l(I, 3)}/>`,
  bloom: `<path d="M30 54V38" ${l(I, 3)}/>${[0, 72, 144, 216, 288].map(a => `<ellipse cx="30" cy="22" rx="6" ry="8" transform="rotate(${a} 30 32)" ${f('var(--rose)', 2.4)}/>`).join('')}<circle cx="30" cy="32" r="5" ${f('var(--mustard)', 2.4)}/>`,
  shroom: `<path d="M24 52q2-10 0-18h12q-2 8 0 18z" ${f(P)}/><path d="M10 36q1-22 20-22t20 22q-20 6-40 0z" ${f('var(--tomato)')}/><circle cx="22" cy="28" r="3.4" ${flat(P)}/><circle cx="34" cy="22" r="3" ${flat(P)}/><circle cx="41" cy="31" r="2.6" ${flat(P)}/>`,
};

// An animal at a step: 1 and 2 are plain, 3 wears a scarf in its path's ink,
// 4 a crown of leaves as well.
function animal(k, lv, br) {
  const a = animalParts(k), scarf = br === 'a' ? 'var(--mustard)' : 'var(--sky)';
  return `<g transform="translate(3 3)" style="fill:${a.ghost};opacity:.9">${a.sil}</g><g style="fill:${a.body};stroke:${I};stroke-width:3;stroke-linejoin:round">${a.sil}</g>${a.art()}` +
    (lv >= 3 ? `<path d="M11 50q19 9 38 0l3 7q-22 10-44 0z" ${f(scarf)}/><path d="M42 57l10 8-3-13z" ${f(scarf)}/>` : '') +
    (lv >= 4 ? `<path d="M15 9Q12-1 22 2q2-9 9-4 8-4 9 5 9-2 6 7-15 6-31-1z" ${f('var(--moss)')}/><circle cx="23" cy="6" r="3" ${f('var(--tomato)', 1.6)}/><circle cx="31" cy="4" r="3.4" ${f('var(--mustard)', 1.6)}/><circle cx="39" cy="6.5" r="3" ${f('var(--tomato)', 1.6)}/>` : '');
}
const svg = (inner, box = '0 0 60 60') => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${box}" aria-hidden="true">${inner}</svg>`;
export const bugSVG = (k) => svg(BUG[k](0));
export const thingSVG = (k) => svg(THING[k]);
export const animalArt = (k, lv = 1, br = null) => svg(animal(k, lv, br), '-1 -5 66 70');

// ---- inks ----------------------------------------------------------------------
// A canvas can't read CSS variables, so the theme's inks are looked up here.
// Lines are always dark and fills pale, whatever the theme.
export function readInks() {
  const css = getComputedStyle(document.documentElement), get = (n) => css.getPropertyValue('--' + n).trim(), dark = document.documentElement.dataset.tone === 'dark';
  const inks = { dark };
  for (const n of ['paper', 'paper-2', 'paper-3', 'ink', 'ink-soft', 'tomato', 'teal', 'teal-deep', 'mustard', 'lilac', 'moss', 'rose', 'sky', 'brown']) inks[n] = get(n);
  inks['cb-ink'] = dark ? inks.paper : inks.ink; inks['cb-light'] = dark ? inks.ink : inks.paper;
  const line = inks['cb-ink'], pale = inks['cb-light'];
  inks.ground = dark ? mix(inks.moss, line, .72) : mix(inks.moss, pale, .5);
  inks.ground2 = dark ? mix(inks.moss, line, .84) : mix(inks.moss, pale, .62);
  inks.trail = dark ? mix(inks.brown, pale, .42) : mix(inks.brown, pale, .22);
  inks.trail2 = dark ? mix(inks.brown, pale, .56) : mix(inks.brown, pale, .38);
  inks.pond = mix(inks.sky, pale, dark ? .72 : .55);
  inks.stone = mix(inks['ink-soft'], pale, dark ? .6 : .35);
  return inks;
}
const rgb = (c) => { const m = /^#(..)(..)(..)/.exec(c.length === 4 ? '#' + [...c.slice(1)].map(x => x + x).join('') : c); return m ? m.slice(1).map(x => parseInt(x, 16)) : [128, 128, 128]; };
export function mix(a, b, t) { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v * t + y[i] * (1 - t)).toString(16).padStart(2, '0')).join(''); }
const inked = (s, inks) => s.replace(/color-mix-stone/g, inks.stone).replace(/var\(--([\w-]+)(?:, ?var\(--[\w-]+\))?\)/g, (_, n) => inks[n] || inks.ink);

// ---- printing --------------------------------------------------------------------
// press(inks, unit): get('ant0') gives a canvas `size` squares wide at `unit`
// real pixels a square, or null until it has been printed.
export function press(inks, unit, onReady) {
  const made = new Map();
  function print(key, art, wide, tall = wide) {
    const c = document.createElement('canvas');
    c.width = Math.max(1, Math.round(wide * unit)); c.height = Math.max(1, Math.round(tall * unit));
    c.wide = wide; c.tall = tall;
    made.set(key, null);
    const img = new Image();
    img.onload = () => { c.getContext('2d').drawImage(img, 0, 0, c.width, c.height); made.set(key, c); onReady(); };
    img.src = 'data:image/svg+xml,' + encodeURIComponent(inked(art, inks).replace('<svg ', `<svg width="${c.width}" height="${c.height}" `));
    return null;
  }
  const get = (key, make) => made.has(key) ? made.get(key) : make();
  return {
    bug: (k, frame, size) => get(`b${k}${frame}`, () => print(`b${k}${frame}`, svg(BUG[k](frame)), size)),
    thing: (k, size) => get(`t${k}`, () => print(`t${k}`, k === 'larder' ? svg(THING[k], '0 -8 120 116') : svg(THING[k]), size, k === 'larder' ? size * 116 / 120 : size)),
    animal: (k, lv, br) => { const v = lv < 3 ? 1 : lv; return get(`a${k}${v}${v > 1 ? br : ''}`, () => print(`a${k}${v}${v > 1 ? br : ''}`, animalArt(k, v, br), 1.12, 1.12 * 70 / 66)); },
    waiting: () => [...made.values()].some(v => !v),
  };
}
