// Drawings for the forest (src/forest-screen.js): one wide SVG scene, printed
// in the theme's own inks. Everything is placed from fixed seeds, so a plant
// is always in the same spot, on every device. Pure strings, no DOM.
import { animalParts } from './cardbacks.js';
import { PLANTS, stageOf } from './forest.js';

export const W = 1200, H = 470;
// dark lines and pale fills in every theme, like the animals (cardbacks.js)
const I = 'var(--cb-ink, var(--ink))', P = 'var(--cb-light, var(--paper))';
const LINE = `stroke:${I};stroke-width:2.4;stroke-linejoin:round;stroke-linecap:round`;
const fill = (c, extra = '') => `style="fill:${c};${LINE};${extra}"`;
const flat = (c, extra = '') => `style="fill:${c};${extra}"`;
const line = (c, w = 2.4) => `style="fill:none;stroke:${c};stroke-width:${w};stroke-linecap:round;stroke-linejoin:round"`;

// ---- where things grow ---------------------------------------------------------
function rng(seed) {
  return () => { seed = (seed + 0x6D2B79F5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const POND = { x: 850, y: 362, rx: 104, ry: 30 };
const inPond = (x, y, m) => ((x - POND.x) / (POND.rx + m)) ** 2 + ((y - POND.y) / (POND.ry + m * .55)) ** 2 < 1;

// Homes for the animals: [x, y of the feet, size]. Plants keep clear of them.
export const HOMES = {
  bunny: [560, 412, .8], robin: [668, 352, .55], hedgehog: [470, 436, .72], squirrel: [402, 372, .72],
  frog: [806, 398, .66], fox: [700, 432, .92], owl: [310, 316, .7], deer: [1000, 384, 1.05],
  cat: [250, 428, .8], raccoon: [150, 380, .8], bear: [90, 440, 1.1], redpanda: [1060, 442, .85],
  unicorn: [1140, 380, 1.05], dragon: [608, 316, 1],
};
const nearHome = (x, y, pad) => Object.values(HOMES).some(([hx, hy, s]) => Math.abs(x - hx) < 27 * s + pad && y > hy - 92 * s && y < hy + 46 * s + 12);

// Rows of `n` spots between y0 and y1, no two too close, nearest the middle
// first so a young forest is a full little clearing, not a thin line.
function spots(seed, n, gap, y0, y1, pad, homes = true) {
  const r = rng(seed), out = [];
  for (let tries = 0; out.length < n && tries < 9000; tries++) {
    const loose = tries > 5000 ? .6 : 1;
    const x = 26 + r() * (W - 52), y = y0 + r() * (y1 - y0);
    if (inPond(x, y, pad + 8) || (homes && nearHome(x, y, pad))) continue;
    if (out.some(o => Math.hypot(o.x - x, (o.y - y) * 2) < gap * loose)) continue;
    out.push({ x: Math.round(x), y: Math.round(y), v: r(), f: r() < .5 ? -1 : 1 });
  }
  return out.sort((a, b) => Math.abs(a.x - 600) + a.v * 160 - Math.abs(b.x - 600) - b.v * 160);
}
const PLOTS = {
  tree: spots(7, 40, 46, 238, 300, 0, false).filter(t => Math.abs(t.x - HOMES.dragon[0]) > 78 || t.y < 262).slice(0, 34),
  flower: spots(21, 34, 34, 330, 458, 4),
  mushroom: spots(33, 16, 60, 322, 456, 8),
  fern: spots(48, 14, 70, 316, 456, 12),
  bush: spots(59, 12, 86, 312, 440, 18),
  reed: [.04, .12, .2, .32, .44, .56, .68, .8, .92].map((t, i) => {
    const a = Math.PI * (1.02 + t * .96);
    return { x: Math.round(POND.x + (POND.rx + 2) * Math.cos(a)), y: Math.round(POND.y + (POND.ry + 1) * Math.sin(a)), v: (i * .37) % 1, f: i % 2 ? 1 : -1 };
  }).sort((a, b) => a.v - b.v),
  bee: spots(90, 30, 60, 96, 300, 0, false),
};

// ---- plants --------------------------------------------------------------------
// Each is drawn standing on 0,0 at full size.
const SEASON = (m = new Date().getMonth()) => (m === 11 || m <= 1 ? 'winter' : m <= 4 ? 'spring' : m >= 8 && m <= 10 ? 'autumn' : 'summer');
const sprout = `<path d="M0 0V-11" ${line(I, 2.6)}/><path d="M0-10Q-11-10-11-19-1-19 0-10z M0-10Q10-11 11-21 1-20 0-10z" ${fill('var(--moss)', 'stroke-width:2')}/>`;

const trees = [
  (ink, s) => `<path d="M-5 0v-22h10V0z" ${fill('var(--brown)')}/><path d="M-33-18 0-62 33-18z" ${fill(ink)}/><path d="M-27-42 0-84 27-42z" ${fill(ink)}/><path d="M-19-68 0-108 19-68z" ${fill(ink)}/>` +
    (s === 'winter' ? `<path d="M-10-87 0-108 10-87Q5-82 1-87-4-81-10-87zM-14-62-19-55Q-13-50-8-56-3-49 3-55 9-50 15-55L12-61z" ${flat(P)}/><path d="M0-108-19-68M0-108 19-68" ${line(I)}/>` : `<path d="M-9-79h9M2-52h12M-16-28h12" ${line(I, 1.8)} opacity=".55"/>`),
  (ink, s) => `<path d="M-5 0Q-3-22-4-42H4Q3-22 5 0z" ${fill('var(--brown)')}/><path d="M0-32Q-32-28-33-54-37-76-17-83-8-102 9-94 29-93 31-74 41-52 25-39 14-29 0-32z" ${fill(ink)}/>` +
    (s === 'winter' ? `<path d="M-27-74Q-23-82-17-83-8-102 9-94 25-93 29-80 20-86 12-80 3-86-5-79-16-83-27-74z" ${flat(P)}/>` : `<path d="M-18-58q5 6 11 1M2-72q6 6 12 0M4-46q5 5 11 0" ${line(I, 1.8)} opacity=".55"/>`),
  (ink, s) => `<path d="M-4 0-3-60H3L4 0z" ${fill(P)}/><path d="M-3-14h4M0-25h3M-3-37h4" ${line(I, 2)}/><path d="M0-34Q-23-38-21-68-18-98 0-108 18-98 21-68 23-38 0-34z" ${fill(ink)}/>` +
    (s === 'winter' ? `<path d="M-16-88Q-10-102 0-108 10-102 16-88 9-94 4-87-3-94-8-87-12-91-16-88z" ${flat(P)}/>` : `<path d="M0-44V-84M0-58l9-9M0-68l-9-9" ${line(I, 1.8)} opacity=".55"/>`),
];
function tree(p) {
  const s = SEASON(), kind = p.v < .42 ? 0 : p.v < .74 ? 1 : 2, i = Math.floor(p.v * 97) % 3;
  const inks = { winter: ['var(--teal)', 'var(--moss)', 'var(--teal)'], summer: ['var(--teal)', 'var(--moss)', 'var(--moss)'], spring: ['var(--moss)', 'var(--rose)', 'var(--moss)'], autumn: ['var(--mustard)', 'var(--tomato)', 'var(--mustard)'] }[s];
  return trees[kind](kind === 0 ? (i ? 'var(--teal)' : 'var(--moss)') : inks[i], s);
}
const DRAW = {
  tree,
  flower(p) {
    const ink = ['var(--tomato)', 'var(--lilac)', 'var(--mustard)', 'var(--rose)'][Math.floor(p.v * 4)], k = Math.floor(p.v * 53) % 3;
    const stem = `<path d="M0 0Q2-12 0-24" ${line(I, 2.4)}/><path d="M1-6Q11-6 13-15 3-15 1-6z" ${fill('var(--moss)', 'stroke-width:1.8')}/>`;
    if (k === 0) return stem + [0, 72, 144, 216, 288].map(a => `<ellipse cx="0" cy="-35" rx="5" ry="6.5" transform="rotate(${a} 0 -28)" ${fill(ink, 'stroke-width:1.8')}/>`).join('') + `<circle cy="-28" r="4" ${fill(ink === 'var(--mustard)' ? 'var(--tomato)' : 'var(--mustard)', 'stroke-width:1.8')}/>`;
    if (k === 1) return stem + `<path d="M-9-36-5-32 0-39 5-32 9-36Q11-21 0-21-11-21-9-36z" ${fill(ink, 'stroke-width:2')}/>`;
    return `<path d="M0 0Q-1-20 8-31" ${line(I, 2.4)}/>` + [[-7, -14], [-4, -24], [6, -32]].map(([x, y]) => `<path d="M${x - 5} ${y + 7}q0-10 5-10t5 10q-2.5-3-5 0-2.5-3-5 0z" ${fill(ink, 'stroke-width:1.8')}/>`).join('');
  },
  mushroom(p) {
    const ink = p.v < .55 ? 'var(--tomato)' : p.v < .8 ? 'var(--mustard)' : 'var(--lilac)';
    return `<path d="M-5 0Q-3-9-5-16H5Q3-9 5 0z" ${fill(P)}/><path d="M-16-14Q-15-33 0-33T16-14Q0-9-16-14z" ${fill(ink)}/><circle cx="-6" cy="-21" r="2.6" ${flat(P)}/><circle cx="3" cy="-27" r="2.2" ${flat(P)}/><circle cx="8" cy="-18" r="2" ${flat(P)}/>` +
      (p.v > .4 ? `<path d="M13 0q1-5 0-8h5q-1 4 0 8z" ${fill(P, 'stroke-width:2')}/><path d="M8-7q0-10 7.5-10t7.5 10q-7.5 3-15 0z" ${fill(ink, 'stroke-width:2')}/>` : '');
  },
  fern: () => [-62, -32, 0, 32, 62].map((a, i) => `<g transform="rotate(${a}) scale(${[.8, .95, 1.1, .95, .8][i]})"><path d="M0 0Q-9-18 0-36 9-18 0 0z" ${fill(i % 2 ? 'var(--teal)' : 'var(--moss)', 'stroke-width:2')}/><path d="M0-6V-27" ${line(I, 1.4)}/></g>`).join(''),
  bush(p) {
    const ink = p.v < .5 ? 'var(--tomato)' : 'var(--lilac)';
    return `<path d="M-27 0Q-37-15-23-23-19-38-3-34 13-42 21-27 36-22 28 0z" ${fill('var(--moss)')}/>` + [[-17, -12], [-7, -24], [4, -11], [13, -23], [20, -9]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.9" ${fill(ink, 'stroke-width:1.8')}/>`).join('');
  },
  reed: () => `<path d="M-8 0Q-9-20-13-34M0 0V-46M8 0Q8-18 13-30" ${line(I, 2.4)}/><path d="M-3 0Q-6-14-3-26M4 0Q9-12 6-22" ${line('var(--moss)', 3)}/>` +
    [[-13, -38, -8], [0, -52, 0], [13, -34, 10]].map(([x, y, a]) => `<rect x="${x - 3.2}" y="${y - 7}" width="6.4" height="16" rx="3.2" transform="rotate(${a} ${x} ${y})" ${fill('var(--brown)', 'stroke-width:2')}/>`).join(''),
};

function plant(id, p, stage, fresh) {
  // trees further back are smaller; every plant varies a little
  const full = id === 'tree' ? (.7 + (p.y - 238) / 62 * .42) * (.92 + p.v * .16) : .9 + p.v * .2;
  const small = stage === 1 && id !== 'mushroom' && id !== 'reed';
  const s = stage === 3 ? full : stage === 2 ? full * .66 : small ? 1 : full * .42;
  return `<g transform="translate(${p.x} ${p.y})"><g class="fst-grow${fresh ? ' is-new' : ''}"><g transform="scale(${(s * p.f).toFixed(3)} ${s.toFixed(3)})">${small ? sprout : DRAW[id](p)}</g></g></g>`;
}

const beeArt = `<path d="M-1-5Q-10-15-11-7-9-2-3-4M1-5Q10-15 11-7 9-2 3-4" ${fill(P, 'stroke-width:1.6')}/><ellipse rx="8" ry="5.5" ${fill('var(--mustard)', 'stroke-width:2')}/><path d="M-2-5V5M2.5-5V5" ${line(I, 2)}/><circle cx="-5.2" cy="-1" r="1" ${flat(I)}/>`;

// ---- animals -------------------------------------------------------------------
// The card-back portraits, sat on a body. The head fills 0..60, feet at 86.
const TAILS = {
  bunny: `<circle cx="45" cy="77" r="6" ${fill(P)}/>`,
  fox: `<path d="M38 83Q66 84 64 62 62 50 54 46 54 62 38 70z" ${fill('var(--tomato)')}/><path d="M64 62Q62 50 54 46 54 54 51 59 57 63 64 62z" ${flat(P)}/><path d="M64 62Q62 50 54 46 54 54 51 59" ${line(I)}/>`,
  cat: `<path d="M40 81Q58 82 55 66 53 58 59 55" ${line(I, 7.5)}/><path d="M40 81Q58 82 55 66 53 58 59 55" ${line(P, 3.4)}/>`,
  raccoon: `<path d="M38 82Q62 84 60 62 58 52 51 52 52 66 38 70z" ${fill('var(--lilac)')}/><path d="M58 57l-7 3M60 66l-9 0M55 76l-7-6" ${line(I, 4)}/>`,
  redpanda: `<path d="M38 82Q64 85 63 62 61 51 53 50 54 66 38 70z" ${fill('var(--tomato)')}/><path d="M61 57l-7 2M62 67l-9-1M56 77l-7-6" ${line('var(--mustard)', 3.4)}/>`,
  squirrel: `<path d="M36 85C54 90 64 79 62 65 61 58 62 55 65 52 65 39 51 35 46 45 42 54 49 60 47 66 45 71 41 70 37 70z" ${fill('var(--tomato)')}/><path d="M44 80Q56 79 55 66 53 57 54 50 56 46 59 47" ${line(P, 2.6)} opacity=".6"/>`,
  deer: `<path d="M40 78Q45 64 54 63 55 74 42 82z" ${fill('var(--tomato)')}/><path d="M44 79Q48 72 54 63 55 74 44 79z" ${flat(P)}/><path d="M40 78Q45 64 54 63 55 74 42 82z" ${line(I)}/>`,
  bear: `<circle cx="45" cy="77" r="4.5" ${fill('var(--mustard)')}/>`,
  unicorn: `<path d="M38 72Q48 56 57 64 63 71 58 84 54 80 51 84 47 88 38 84z" ${fill('var(--lilac)')}/><path d="M43 76Q50 66 55 72" ${line('var(--tomato)', 2.6)}/>`,
};
function body(id, ink) {
  if (id === 'owl' || id === 'robin') return `<path d="M24 84v5M36 84v5M20 89h7M33 89h7" ${line('var(--mustard)', 3)}/><path d="M30 46Q48 48 46 68 44 86 30 86T14 68Q12 48 30 46z" ${fill(ink)}/><ellipse cx="30" cy="71" rx="9" ry="11" ${flat(id === 'owl' ? 'var(--mustard)' : P)}/><path d="M15 58Q8 70 15 80 20 72 19 60zM45 58Q52 70 45 80 40 72 41 60z" ${fill(ink)}/>`;
  if (id === 'frog') return `<path d="M17 63Q3 65 4 79 5 86 13 86H22zM43 63Q57 65 56 79 55 86 47 86H38z" ${fill(ink)}/><path d="M17 46Q11 60 13 74 15 85 30 85T47 74Q49 60 43 46z" ${fill(ink)}/><ellipse cx="30" cy="69" rx="9.5" ry="11" ${flat(P)}/><path d="M19 63Q17 74 20 83M41 63Q43 74 40 83" ${line(I, 2)}/><path d="M12 87q0-5 6-5t8 5zM34 87q2-5 8-5t6 5z" ${fill(ink, 'stroke-width:2')}/>`;
  const paws = ['fox', 'raccoon', 'redpanda'].includes(id) ? I : id === 'hedgehog' ? P : ink;
  // a deer or a unicorn has a long face, so it needs a neck to carry it
  const trunk = id === 'deer' || id === 'unicorn' ? 'M22 40Q23 54 17 65 11 86 21 86H39Q49 86 43 65 37 54 38 40z' : 'M18 48Q9 86 21 86H39Q51 86 42 48z';
  return `${TAILS[id] || ''}<path d="${trunk}" ${fill(id === 'hedgehog' ? 'var(--ink-soft)' : ink)}/><ellipse cx="30" cy="70" rx="8.5" ry="11" ${flat(P)}/><ellipse cx="21" cy="85" rx="6.5" ry="4" ${fill(paws, 'stroke-width:2')}/><ellipse cx="39" cy="85" rx="6.5" ry="4" ${fill(paws, 'stroke-width:2')}/>`;
}
const head = (id) => {
  const { body: ink, face } = animalParts(id), a = face || animalParts(id), svg = `<g style="fill:${ink};${LINE}">${a.sil}</g>${a.art()}`;
  return face ? `<g transform="translate(3 0)">${svg}</g>` : svg; // a face without its tail sits left of the middle
};

const NEST = `<path d="M-34-12Q-32 5 0 5T34-12Q20-3 0-3T-34-12z" ${fill('var(--brown)')}/><path d="M-28-7l14 8M-12-2l12 5M8-2l14-1M20-3l9-5" ${line(I, 1.8)}/>`;
const shell = `<path d="M-23-16-15-24-8-15 0-24 8-15 15-24 23-16Q22 3 0 3T-23-16z" ${fill('var(--mustard)')}/><circle cx="-9" cy="-6" r="3" ${flat('var(--tomato)')}/><circle cx="8" cy="-4" r="3.5" ${flat('var(--tomato)')}/>`;
function dragon(stage) {
  if (stage === 1) return `${NEST.replace('M-34-12', 'M-34-12')}<path d="M0-56Q21-40 21-20 20 0 0 0T-21-20Q-21-40 0-56z" ${fill('var(--mustard)')}/><circle cx="-7" cy="-31" r="4" ${flat('var(--tomato)')}/><circle cx="8" cy="-21" r="5" ${flat('var(--tomato)')}/><circle cx="-8" cy="-12" r="3" ${flat('var(--tomato)')}/><circle cx="6" cy="-41" r="2.6" ${flat('var(--tomato)')}/><path d="M-34-12Q-20-2 0-2T34-12Q32 6 0 6T-34-12z" ${fill('var(--brown)')}/><path d="M-24-3l13 4M-4 1l12 1M14 0l12-6" ${line(I, 1.8)}/>`;
  if (stage === 2) return `<g transform="translate(-24 -61) scale(.8)">${head('dragon')}</g>${shell}`;
  const wing = `<path d="M-14-50Q-34-92-74-88-62-76-66-62-52-66-48-52-36-56-30-42-22-44-12-34z" ${fill('var(--mustard)')}/><path d="M-16-48Q-34-78-74-88M-18-46Q-34-62-66-62M-18-43Q-30-52-48-52" ${line(I, 1.8)}/>`;
  const w = stage === 4 ? 1.05 : .66;
  return `<g class="fst-wing"><g transform="translate(-2 -4) scale(${w})">${wing}</g></g><g transform="scale(-1 1)"><g class="fst-wing"><g transform="translate(-2 -4) scale(${w})">${wing}</g></g></g>
    <path d="M12-4Q52 6 58-20q-7 4-9 0 4-10 14-14 8 8 6 18-3 2-6 0Q62 16 8 4z" ${fill('var(--teal)')}/>
    <path d="M-13-46Q-27 0-15 2H15Q27 0 13-46z" ${fill('var(--teal)')}/><path d="M-8-40Q-14-2-7 0H7Q14-2 8-40z" ${flat('var(--mustard)')}/><path d="M-9-26H9M-10-17H10M-10-8H10" ${line(I, 1.6)}/>
    <ellipse cx="-13" cy="1" rx="9" ry="5" ${fill('var(--teal)')}/><ellipse cx="13" cy="1" rx="9" ry="5" ${fill('var(--teal)')}/>
    <g transform="translate(-30 -92)">${head('dragon')}</g>`;
}
// The same pens, for the season animals (season-art.js).
export const pens = { I, P, LINE, fill, flat, line, body, head, dragon, trees };
const DRAGON_SIZE = [0, .85, 1, 1, 1.45];

// `label` is what a screen reader hears; the screen handles the tap.
function animal(a, fresh, label) {
  const [x, y, s] = HOMES[a.id];
  const art = a.id === 'dragon' ? `<g transform="scale(${DRAGON_SIZE[a.stage]})">${dragon(a.stage)}</g>`
    : `<g transform="scale(${s}) translate(-30 -87)">${body(a.id, animalParts(a.id).body)}${head(a.id)}</g>`;
  const r = a.id === 'dragon' ? 34 * DRAGON_SIZE[a.stage] : 24 * s;
  return `<g class="fst-animal" role="button" tabindex="0" data-id="${a.id}" aria-label="${label}" transform="translate(${x} ${y})">
    <ellipse cy="2" rx="${r.toFixed(1)}" ry="${(r * .2).toFixed(1)}" ${flat(I, 'opacity:.22')}/><rect x="${-r - 6}" y="${-r * 3}" width="${r * 2 + 12}" height="${r * 3 + 8}" fill="none" pointer-events="all"/>
    <g class="fst-grow${fresh ? ' is-new' : ''}"><g class="fst-hop">${art}</g></g></g>`;
}
// One animal on its own, for the list under the scene.
export function portrait(a) {
  if (a.id !== 'dragon') return `<svg viewBox="-6 -4 74 96" aria-hidden="true">${body(a.id, animalParts(a.id).body)}${head(a.id)}</svg>`;
  const box = ['', '-42 -62 84 74', '-34 -64 70 74', '-58 -100 130 114', '-86 -104 172 118'][a.stage];
  return `<svg viewBox="${box}" aria-hidden="true">${dragon(a.stage)}</svg>`;
}

// ---- the scene -----------------------------------------------------------------
export const mix = (c, n) => `color-mix(in srgb, ${c} ${n}%, var(--paper))`;
function land() {
  const r = rng(4);
  let tufts = '';
  for (let i = 0; i < 60; i++) {
    const x = Math.round(r() * W), y = Math.round(312 + r() * 150);
    if (!inPond(x, y, 10)) tufts += `M${x} ${y}l-4-8M${x} ${y}v-10M${x} ${y}l4-8`;
  }
  return `<defs><pattern id="fst-dots" width="9" height="9" patternUnits="userSpaceOnUse" patternTransform="rotate(30)"><circle cx="4.5" cy="4.5" r="1.7" ${flat('var(--moss)', 'opacity:.5')}/></pattern></defs>
    <circle cx="905" cy="82" r="38" ${flat('var(--tomato)', 'opacity:.55')}/><circle cx="900" cy="78" r="38" ${fill('var(--mustard)')}/>
    <path d="M0 232Q110 150 240 206 330 110 470 190 560 132 640 186 760 96 900 190 1010 130 1200 214V${H}H0z" ${flat(mix('var(--moss)', 18))}/>
    <path d="M0 232Q110 150 240 206 330 110 470 190 560 132 640 186 760 96 900 190 1010 130 1200 214V${H}H0z" fill="url(#fst-dots)"/>
    <path d="M-5 258Q180 206 380 240T760 232 1205 250V${H + 5}H-5z" ${fill(mix('var(--moss)', 42))}/>
    <path d="M-5 318Q220 286 470 306T900 300 1205 312V${H + 5}H-5z" ${fill(mix('var(--moss)', 64))}/>
    <ellipse cx="${POND.x}" cy="${POND.y}" rx="${POND.rx}" ry="${POND.ry}" ${fill(mix('var(--sky)', 60))}/><path d="M788 356h34M838 372h46M880 352h28" style="fill:none;stroke:${P};stroke-width:2.4;stroke-linecap:round;opacity:.7"/>
    <path d="${tufts}" style="fill:none;stroke:${I};stroke-width:1.8;stroke-linecap:round;opacity:.28"/>`;
}

// g: growth(); was: what was seen last time; homes: animals to show, one per
// id (the dragon at its latest stage) as [{ animal, fresh, label }].
export function scene(g, was, homes) {
  const items = [];
  for (const { id, plots } of PLANTS) {
    if (id === 'bee') continue;
    PLOTS[id].forEach((p, k) => {
      const stage = stageOf(k, plots, g.wins[id]);
      if (stage) items.push([p.y, plant(id, p, stage, stage !== stageOf(k, plots, was[id] || 0))]);
    });
  }
  for (const h of homes) items.push([HOMES[h.animal.id][1], animal(h.animal, h.fresh, h.label)]);
  items.sort((a, b) => a[0] - b[0]);
  const { plots } = PLANTS.find(p => p.id === 'bee');
  const flies = PLOTS.bee.filter((p, k) => stageOf(k, plots, g.wins.bee)).map(p =>
    `<g transform="translate(${p.x} ${p.y})"><g class="fst-bee" style="--d:${(2.4 + p.v * 2.6).toFixed(1)}s;--dl:${(-p.v * 5).toFixed(1)}s">${beeArt}</g></g>`).join('');
  return `<svg class="fst-scene" viewBox="0 26 ${W} ${H - 26}" role="group" aria-label="Your forest">${land()}${items.map(i => i[1]).join('')}${flies}</svg>`;
}
// where the newest thing is, so the screen can open on it
export const homeX = (id) => HOMES[id][0] / W;
export function newestPlantX(g, was) {
  for (const { id, plots } of PLANTS) {
    const k = PLOTS[id].findLastIndex((p, i) => stageOf(i, plots, g.wins[id]) && !stageOf(i, plots, was[id] || 0));
    if (k >= 0) return PLOTS[id][k].x / W;
  }
  return null;
}
export const plotCount = (id) => PLOTS[id].length;
// A small drawing of each plant for the key.
export const plantIcon = (id) => id === 'bee'
  ? `<svg viewBox="-14 -15 28 24" aria-hidden="true">${beeArt}</svg>`
  : `<svg viewBox="${{ tree: '-38 -112 76 116', flower: '-18 -44 36 48', mushroom: '-20 -38 40 42', fern: '-36 -44 72 50', bush: '-38 -42 76 46', reed: '-22 -64 44 68' }[id]}" aria-hidden="true">${DRAW[id]({ v: id === 'flower' ? .02 : .1 })}</svg>`;
