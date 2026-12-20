// Card backs: the print on the back of every playing card (Spider,
// Klondike, FreeCell, Pyramid, Peaks). Classic is the original tomato
// back; the rest are little animal portraits. Bunny, Fox and Dragon are free, the
// others unlock with a badge (see core/achievements.js). The `cardBack`
// setting holds a back id, or 'theme' to use the one the theme suggests.
// Each animal is drawn twice, like a riso print: a flat ghost copy in a
// second ink nudged off-register, then the outlined animal on top. Colours
// are theme tokens, so every back reprints itself in the current theme.
import { setting, onSetting, currentTheme } from './settings.js';
import { store } from './store.js';

// --cb-ink / --cb-light stay dark-on-light in every theme (see solitaire.css)
const I = 'var(--cb-ink, var(--ink))', P = 'var(--cb-light, var(--paper))';
const eye = (x, y, r = 2.4) => `<circle cx="${x}" cy="${y}" r="${r}" style="fill:${I}"/><circle cx="${x + r * .35}" cy="${y - r * .35}" r="${r * .32}" style="fill:${P}"/>`;
const cheeks = (y, dx = 11, ink = 'var(--tomato)') => `<circle cx="${30 - dx}" cy="${y}" r="3.2" style="fill:${ink};opacity:.75"/><circle cx="${30 + dx}" cy="${y}" r="3.2" style="fill:${ink};opacity:.75"/>`;
const smile = (y, w = 3) => `<path d="M${30 - w} ${y}q${w / 2} ${w * .8} ${w} 0q${w / 2} ${w * .8} ${w} 0" style="fill:none;stroke:${I};stroke-width:1.8;stroke-linecap:round"/>`;

// sil: the silhouette (printed in `body` ink, outlined, and again as the ghost)
// art: the details on top. Everything sits in a 60x60 box.
const ANIMALS = {
  bunny: {
    body: P, ghost: 'var(--tomato)',
    sil: '<ellipse cx="22" cy="17" rx="5.5" ry="14" transform="rotate(-10 22 17)"/><ellipse cx="38" cy="17" rx="5.5" ry="14" transform="rotate(10 38 17)"/><ellipse cx="30" cy="39" rx="17" ry="15"/>',
    art: () => `<ellipse cx="22" cy="17" rx="2.2" ry="9" transform="rotate(-10 22 17)" style="fill:var(--tomato);opacity:.7"/><ellipse cx="38" cy="17" rx="2.2" ry="9" transform="rotate(10 38 17)" style="fill:var(--tomato);opacity:.7"/>${eye(23.5, 37)}${eye(36.5, 37)}${cheeks(43.5, 11.5)}<path d="M28 41.5h4l-2 2.2z" style="fill:${I};stroke:${I};stroke-width:1;stroke-linejoin:round"/>${smile(44.5, 2.6)}`,
  },
  fox: {
    body: 'var(--tomato)', ghost: 'var(--mustard)',
    sil: '<path d="M9 8 25 20h10L51 8l-2 20Q48 44 30 55 12 44 11 28z"/>',
    art: () => `<path d="M12.5 13.5 20 19.5 14 25zM47.5 13.5 40 19.5 46 25z" style="fill:${I};opacity:.85"/><path d="M11.5 32Q22 33 30 55 38 33 48.5 32 46 45 30 55 14 45 11.5 32z" style="fill:${P};stroke:${I};stroke-width:2;stroke-linejoin:round"/>${eye(22, 30)}${eye(38, 30)}<ellipse cx="30" cy="49.5" rx="3.2" ry="2.4" style="fill:${I}"/>`,
  },
  cat: {
    body: P, ghost: 'var(--mustard)',
    sil: '<path d="M11 24 12 7l12 9q6-2 12 0l12-9 1 17q4 9 0 17-6 13-19 13T11 41q-4-8 0-17z"/>',
    art: () => `<path d="M14.5 12.5 15 20l5-2.5zM45.5 12.5 45 20l-5-2.5z" style="fill:var(--tomato);opacity:.7"/><path d="M30 16v6M25 17l1.5 5M35 17l-1.5 5" style="stroke:var(--mustard);stroke-width:2.4;stroke-linecap:round"/>${eye(22, 33, 2.6)}${eye(38, 33, 2.6)}${cheeks(40.5, 12)}<path d="M28 38.5h4l-2 2.2z" style="fill:var(--tomato);stroke:${I};stroke-width:1;stroke-linejoin:round"/>${smile(41.5, 2.6)}<path d="M8 37l9 1.5M8 43l9-1.5M52 37l-9 1.5M52 43l-9-1.5" style="stroke:${I};stroke-width:1.5;stroke-linecap:round"/>`,
  },
  owl: {
    body: 'var(--lilac)', ghost: 'var(--mustard)',
    sil: '<path d="M13 9l9 8q8-3 16 0l9-8q5 14 2 29-4 17-19 17T11 38Q8 23 13 9z"/>',
    art: () => `<circle cx="22" cy="31" r="8.5" style="fill:${P};stroke:${I};stroke-width:2"/><circle cx="38" cy="31" r="8.5" style="fill:${P};stroke:${I};stroke-width:2"/>${eye(22.5, 31.5, 3.6)}${eye(37.5, 31.5, 3.6)}<path d="M26.5 39h7L30 45z" style="fill:var(--mustard);stroke:${I};stroke-width:1.6;stroke-linejoin:round"/><path d="M22 48q2 2 4 0M28 50q2 2 4 0M34 48q2 2 4 0" style="fill:none;stroke:${I};stroke-width:1.5;stroke-linecap:round;opacity:.6"/>`,
  },
  hedgehog: {
    body: 'var(--ink-soft)', ghost: 'var(--mustard)',
    sil: (() => {
      const pts = [];
      for (let i = 0; i <= 18; i++) {
        const t = Math.PI * (1.02 + i / 18 * .96), r = i % 2 ? 19 : 26;
        pts.push(`${(30 + r * Math.cos(t)).toFixed(1)},${(36 + r * Math.sin(t) * 1.05).toFixed(1)}`);
      }
      return `<polygon points="${pts.join(' ')} 50,44 30,54 10,44"/>`;
    })(),
    art: () => `<ellipse cx="30" cy="42" rx="15" ry="12" style="fill:${P};stroke:${I};stroke-width:2"/>${eye(24, 40)}${eye(36, 40)}${cheeks(45.5, 10.5)}<ellipse cx="30" cy="46" rx="3" ry="2.3" style="fill:${I}"/>`,
  },
  frog: {
    body: 'var(--moss)', ghost: 'var(--teal)',
    sil: '<circle cx="19" cy="22" r="9"/><circle cx="41" cy="22" r="9"/><ellipse cx="30" cy="38" rx="23" ry="15"/>',
    art: () => `<circle cx="19" cy="22" r="5.6" style="fill:${P};stroke:${I};stroke-width:1.6"/><circle cx="41" cy="22" r="5.6" style="fill:${P};stroke:${I};stroke-width:1.6"/>${eye(19.5, 22.5, 2.8)}${eye(40.5, 22.5, 2.8)}${cheeks(41, 15)}<path d="M20 40q10 9 20 0" style="fill:none;stroke:${I};stroke-width:2;stroke-linecap:round"/><circle cx="27" cy="34" r=".9" style="fill:${I}"/><circle cx="33" cy="34" r=".9" style="fill:${I}"/>`,
  },
  bear: {
    body: 'var(--mustard)', ghost: 'var(--tomato)',
    sil: '<circle cx="15" cy="17" r="8"/><circle cx="45" cy="17" r="8"/><circle cx="30" cy="35" r="19"/>',
    art: () => `<circle cx="15" cy="17" r="3.6" style="fill:var(--tomato);opacity:.7"/><circle cx="45" cy="17" r="3.6" style="fill:var(--tomato);opacity:.7"/>${eye(22.5, 31)}${eye(37.5, 31)}<ellipse cx="30" cy="42" rx="9" ry="7" style="fill:${P};stroke:${I};stroke-width:2"/><ellipse cx="30" cy="39.5" rx="3.4" ry="2.4" style="fill:${I}"/><path d="M30 42v2.5" style="stroke:${I};stroke-width:1.6;stroke-linecap:round"/>${smile(44.5, 2.4)}${cheeks(38, 15)}`,
  },
  dragon: {
    body: 'var(--teal)', ghost: 'var(--mustard)',
    sil: '<path d="M19 22Q15 12 7 8q12 1 16 11zM41 22q4-10 12-14-12 1-16 11zM13 31 3 25l4 12zM47 31l10-6-4 12zM25 17l5-8 5 8z"/><path d="M30 15q16 0 18 15 1 10-4 14-4 10-14 10T16 44q-5-4-4-14 2-15 18-15z"/>',
    art: () => `<path d="M19 22Q15 12 7 8q12 1 16 11zM41 22q4-10 12-14-12 1-16 11z" style="fill:var(--mustard);stroke:${I};stroke-width:2;stroke-linejoin:round"/><path d="M27 23l3-4 3 4M27 28l3-3.5 3 3.5" style="fill:none;stroke:var(--mustard);stroke-width:2;stroke-linecap:round;stroke-linejoin:round"/>${eye(22.5, 32, 2.8)}${eye(37.5, 32, 2.8)}${cheeks(39, 14)}<ellipse cx="30" cy="45.5" rx="9" ry="6.5" style="fill:${P};stroke:${I};stroke-width:2"/><ellipse cx="27" cy="43.5" rx="1.2" ry="1.7" style="fill:${I}"/><ellipse cx="33" cy="43.5" rx="1.2" ry="1.7" style="fill:${I}"/><path d="M26 48.3q4 2.8 8 0" style="fill:none;stroke:${I};stroke-width:1.8;stroke-linecap:round"/><path d="M41.5 49.5q6-.5 8.5-6 2 5-1.5 8.5 3-.3 4.5-2.5.5 6-6.5 6.5-4 .3-5-6.5z" style="fill:var(--tomato);stroke:${I};stroke-width:1.6;stroke-linejoin:round"/><path d="M44 51.5q2.5-.5 3.5-2.5" style="fill:none;stroke:var(--mustard);stroke-width:1.6;stroke-linecap:round"/>`,
  },
  deer: {
    body: 'var(--tomato)', ghost: 'var(--mustard)',
    sil: '<ellipse cx="12" cy="27" rx="8" ry="4.5" transform="rotate(20 12 27)"/><ellipse cx="48" cy="27" rx="8" ry="4.5" transform="rotate(-20 48 27)"/><path d="M30 18q13 0 13 14 0 11-7 18-3 4-6 4t-6-4q-7-7-7-18 0-14 13-14z"/>',
    art: () => `<path d="M22 19 18 9M19.5 13.5 13 11M18 9l1-5M38 19l4-10M40.5 13.5 47 11M42 9l-1-5" style="fill:none;stroke:${I};stroke-width:2.6;stroke-linecap:round"/><circle cx="30" cy="23" r="1.6" style="fill:${P}"/><circle cx="26" cy="25.5" r="1.2" style="fill:${P}"/><circle cx="34" cy="25.5" r="1.2" style="fill:${P}"/>${eye(24.5, 33)}${eye(35.5, 33)}<ellipse cx="30" cy="47" rx="6.5" ry="5.5" style="fill:${P};stroke:${I};stroke-width:1.8"/><ellipse cx="30" cy="45.5" rx="3" ry="2.2" style="fill:${I}"/>`,
  },
};

// The picker's order. `ink` is the card's background; `badge` unlocks it.
export const BACKS = [
  { id: 'classic', name: 'Classic', ink: 'var(--tomato)' },
  { id: 'bunny', name: 'Bunny', ink: 'var(--lilac)' },
  { id: 'fox', name: 'Fox', ink: 'var(--teal)' },
  { id: 'dragon', name: 'Dragon', ink: 'var(--tomato)' },
  { id: 'cat', name: 'Cat', ink: 'var(--tomato)', badge: 'first-win' },
  { id: 'owl', name: 'Owl', ink: 'var(--teal-deep)', badge: 'night-owl' },
  { id: 'hedgehog', name: 'Hedgehog', ink: 'var(--mustard)', badge: 'wins-10' },
  { id: 'frog', name: 'Frog', ink: 'var(--lilac)', badge: 'days-7' },
  { id: 'bear', name: 'Bear', ink: 'var(--teal)', badge: 'streak-5' },
  { id: 'deer', name: 'Deer', ink: 'var(--teal-deep)', badge: 'sampler' },
];
const byId = Object.fromEntries(BACKS.map(b => [b.id, b]));

// Read the badge list straight from the store (achievements.js imports this
// file for its unlock slip, so importing it back would be circular).
export const isUnlocked = (b) => !b.badge || !!store.get('ach', {})[b.badge];
export const backForBadge = (badgeId) => BACKS.find(b => b.badge === badgeId) || null;
export const themeBack = () => byId[currentTheme().back] || byId.classic;
export function currentBack() {
  const b = byId[setting('cardBack')];
  return b && isUnlocked(b) ? b : themeBack();
}

// The inside of a back: the classic pattern, or an animal printed twice.
export function backMark(b) {
  if (b.id === 'classic') return '<div class="back-mark"></div>';
  const a = ANIMALS[b.id];
  return `<div class="back-mark is-art"><svg viewBox="5 4 52 52" aria-hidden="true">
    <g transform="translate(2.6 2.6)" style="fill:${a.ghost};opacity:.9">${a.sil}</g>
    <g style="fill:${a.body};stroke:${I};stroke-width:2.4;stroke-linejoin:round">${a.sil}</g>
    ${a.art()}</svg></div>`;
}
// Just the animal, printed twice, with no card round it (core/critters.js).
export function animalSVG(id, cls = '') {
  const a = ANIMALS[id];
  if (!a) return '';
  return `<svg class="${cls}" viewBox="2 2 58 58" aria-hidden="true">
    <g transform="translate(2.6 2.6)" style="fill:${a.ghost};opacity:.9">${a.sil}</g>
    <g style="fill:${a.body};stroke:${I};stroke-width:2.4;stroke-linejoin:round">${a.sil}</g>
    ${a.art()}</svg>`;
}
export const backHTML = (b = currentBack()) => `<div class="face back cb-${b.id}" style="--cb:${b.ink}">${backMark(b)}</div>`;

// A small standalone card back, for the Settings picker and unlock slips.
export const backSwatch = (b) => `<span class="cb-swatch cb-${b.id}" style="--cb:${b.ink}">${backMark(b)}</span>`;

// Reprint every card on screen when the back or the theme changes.
onSetting((key) => {
  if (key !== 'cardBack' && key !== 'theme') return;
  const b = currentBack();
  document.querySelectorAll('.card .face.back').forEach(el => { el.outerHTML = backHTML(b); });
});
