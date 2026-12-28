// Card backs: the print on the back of every playing card (Spider,
// Klondike, FreeCell, Pyramid, Peaks). Classic is the original tomato
// back; the rest are little animal portraits. Bunny, Fox and Dragon are free, the
// others unlock with a badge (see core/achievements.js). The `cardBack`
// setting holds a back id, or 'theme' to use the one the theme suggests.
// Each animal is drawn twice, like a riso print: a flat ghost copy in a
// second ink nudged off-register, then the outlined animal on top. Colours
// are theme tokens, so every back reprints itself in the current theme.
import { setting, onSetting, currentTheme, borrowedTheme, THEMES, themeLock } from './settings.js';
import { store } from './store.js';

// --cb-ink / --cb-light stay dark-on-light in every theme (see solitaire.css)
const I = 'var(--cb-ink, var(--ink))', P = 'var(--cb-light, var(--paper))';
export const eye = (x, y, r = 2.4) => `<circle cx="${x}" cy="${y}" r="${r}" style="fill:${I}"/><circle cx="${x + r * .35}" cy="${y - r * .35}" r="${r * .32}" style="fill:${P}"/>`;
export const cheeks = (y, dx = 11, ink = 'var(--tomato)') => `<circle cx="${30 - dx}" cy="${y}" r="3.2" style="fill:${ink};opacity:.75"/><circle cx="${30 + dx}" cy="${y}" r="3.2" style="fill:${ink};opacity:.75"/>`;
export const smile = (y, w = 3) => `<path d="M${30 - w} ${y}q${w / 2} ${w * .8} ${w} 0q${w / 2} ${w * .8} ${w} 0" style="fill:none;stroke:${I};stroke-width:1.8;stroke-linecap:round"/>`;

const SQUIRREL = {
  sil: '<path d="M12 30 12.5 7 26 22zM42 30 41.5 7 28 22z"/><ellipse cx="27" cy="35" rx="16" ry="15"/>',
  art: () => `<path d="M12.4 11 11.5 3l5.5 8.6zM41.6 11 42.5 3l-5.5 8.6z" style="fill:${I};stroke:${I};stroke-width:1.6;stroke-linejoin:round"/>${eye(21, 33)}${eye(33, 33)}${cheeks(39.5, 9.5)}<ellipse cx="27" cy="42" rx="7.5" ry="5.5" style="fill:${P};stroke:${I};stroke-width:1.8"/><ellipse cx="27" cy="40" rx="2.4" ry="1.7" style="fill:${I}"/><path d="M25.5 44.5h3v2.6h-3z" style="fill:${P};stroke:${I};stroke-width:1"/>`,
};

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
  octopus: {
    body: 'var(--tomato)', ghost: 'var(--mustard)',
    sil: '<path d="M14 30Q13 44 6 49q8 3 12-6 1 9 6 11 4-3 2-11 3 11 8 11 3-3 0-11 4 10 8 11 4-3 0-11 5 9 12 6-7-5-8-19A17 16 0 1 0 14 30z"/>',
    art: () => `<circle cx="22" cy="14" r="2.4" style="fill:${P};opacity:.55"/><circle cx="38" cy="16" r="1.6" style="fill:${P};opacity:.55"/>${eye(23.5, 26, 2.8)}${eye(36.5, 26, 2.8)}${cheeks(31.5, 12)}${smile(31.5, 3)}<circle cx="11" cy="46" r="1.1" style="fill:${P}"/><circle cx="23" cy="48" r="1.1" style="fill:${P}"/><circle cx="31" cy="49" r="1.1" style="fill:${P}"/><circle cx="39" cy="48" r="1.1" style="fill:${P}"/><circle cx="49" cy="46" r="1.1" style="fill:${P}"/>`,
  },
  unicorn: {
    body: P, ghost: 'var(--tomato)',
    sil: '<path d="M18 20 15 7l9 8zM42 20l3-13-9 8z"/><path d="M30 14q15 0 15 16 0 10-5 16-4 8-10 8t-10-8q-5-6-5-16 0-16 15-16z"/>',
    art: () => `<path d="M27 16 30 1l3 15z" style="fill:var(--mustard);stroke:${I};stroke-width:1.8;stroke-linejoin:round"/><path d="M28 11.5l4-1.5M28.6 7.5l2.8-1" style="stroke:${I};stroke-width:1.2;stroke-linecap:round"/><circle cx="21" cy="17" r="4" style="fill:var(--lilac);stroke:${I};stroke-width:1.6"/><circle cx="17.5" cy="22" r="3.2" style="fill:var(--tomato);stroke:${I};stroke-width:1.6"/><circle cx="24.5" cy="14.5" r="2.6" style="fill:var(--tomato);stroke:${I};stroke-width:1.6"/>${eye(23.5, 30)}${eye(36.5, 30)}${cheeks(37, 12)}<ellipse cx="30" cy="45" rx="9" ry="7" style="fill:var(--lilac);stroke:${I};stroke-width:2"/><ellipse cx="27" cy="43.5" rx="1.1" ry="1.6" style="fill:${I}"/><ellipse cx="33" cy="43.5" rx="1.1" ry="1.6" style="fill:${I}"/>${smile(47.5, 2.4)}`,
  },
  spacecat: {
    body: P, ghost: 'var(--tomato)',
    sil: '<circle cx="30" cy="32" r="22"/>',
    art: () => `<path d="M43 14l4-8" style="stroke:${I};stroke-width:2;stroke-linecap:round"/><circle cx="47.5" cy="5.5" r="2.8" style="fill:var(--tomato);stroke:${I};stroke-width:1.5"/><circle cx="30" cy="33" r="16" style="fill:var(--teal-deep);stroke:${I};stroke-width:2"/><path d="M21 33 21 23l7 6zM39 33l0-10-7 6z" style="fill:var(--mustard);stroke:${I};stroke-width:1.5;stroke-linejoin:round"/><ellipse cx="30" cy="37" rx="11" ry="9" style="fill:var(--mustard);stroke:${I};stroke-width:1.5"/>${eye(26, 36, 1.9)}${eye(34, 36, 1.9)}<path d="M29 39h2l-1 1.2z" style="fill:var(--tomato);stroke:${I};stroke-width:.8;stroke-linejoin:round"/>${smile(41, 1.8)}<path d="M18.5 27q3-7 10-9" style="fill:none;stroke:${P};stroke-width:2.4;stroke-linecap:round;opacity:.85"/><circle cx="10.5" cy="34" r="2" style="fill:var(--teal);stroke:${I};stroke-width:1.2"/><circle cx="49.5" cy="34" r="2" style="fill:var(--teal);stroke:${I};stroke-width:1.2"/>`,
  },
  penguin: {
    body: I, ghost: 'var(--teal)',
    sil: '<ellipse cx="30" cy="35" rx="19" ry="19"/>',
    art: () => `<path d="M30 24q6-6 11 0 5 8 1 18-4 9-12 9t-12-9q-4-10 1-18 5-6 11 0z" style="fill:${P}"/>${eye(24.5, 33)}${eye(35.5, 33)}${cheeks(39, 11)}<path d="M27 37.5h6L30 42z" style="fill:var(--mustard);stroke:${I};stroke-width:1.4;stroke-linejoin:round"/><path d="M12 25Q30 4 48 25q-18-4-36 0z" style="fill:var(--tomato);stroke:${I};stroke-width:2;stroke-linejoin:round"/><path d="M12.5 24.5q17.5-4 35 0" style="fill:none;stroke:${P};stroke-width:2.2;stroke-dasharray:2.4 2"/><circle cx="30" cy="9" r="4.2" style="fill:${P};stroke:${I};stroke-width:1.8"/>`,
  },
  robin: {
    body: 'var(--ink-soft)', ghost: 'var(--mustard)',
    sil: '<path d="M30 14q19 0 21 20 5 5 4 14-5-1-8-3-6 10-17 10T13 45q-3 2-8 3-1-9 4-14 2-20 21-20z"/>',
    art: () => `<path d="M30 53q-11 0-14-10 14 6 28 0-3 10-14 10z" style="fill:${P}"/><path d="M30 22q6-5 11 0 6 7 4 15-3 9-15 9t-15-9q-2-8 4-15 5-5 11 0z" style="fill:var(--tomato);stroke:${I};stroke-width:1.8;stroke-linejoin:round"/>${eye(22, 30, 2.8)}${eye(38, 30, 2.8)}<path d="M26 33.5h8L30 40z" style="fill:var(--mustard);stroke:${I};stroke-width:1.6;stroke-linejoin:round"/><path d="M28 14Q24 5 13 7q2 3 0 5 4 0 5 3 5 2 10-1zM32 14Q36 5 47 7q-2 3 0 5-4 0-5 3-5 2-10-1z" style="fill:var(--moss);stroke:${I};stroke-width:1.8;stroke-linejoin:round"/><circle cx="27" cy="13.5" r="3" style="fill:var(--tomato);stroke:${I};stroke-width:1.5"/><circle cx="33" cy="13.5" r="3" style="fill:var(--tomato);stroke:${I};stroke-width:1.5"/><circle cx="30" cy="9.5" r="3" style="fill:var(--tomato);stroke:${I};stroke-width:1.5"/>`,
  },
  raccoon: { // up past midnight, in a paper party hat
    body: 'var(--lilac)', ghost: 'var(--mustard)',
    sil: '<path d="M10 20Q9 11 13 9q7 1 11 7 6-2 12 0 4-6 11-7 4 2 3 11 6 10 4 18-6 5-9 9-6 8-15 8t-15-8q-3-4-9-9-2-8 4-18z"/>',
    art: () => `<path d="M14 19q-1-4 0-6 4 1 6 4zM46 19q1-4 0-6-4 1-6 4z" style="fill:${P};opacity:.85"/><path d="M8 36q7-9 15-8 5 1 7 5 2-4 7-5 8-1 15 8-5 4-9 5-6 1-9-3l-4-3-4 3q-3 4-9 3-4-1-9-5z" style="fill:${I}"/><circle cx="21.5" cy="33.5" r="4.6" style="fill:${P}"/><circle cx="38.5" cy="33.5" r="4.6" style="fill:${P}"/>${eye(22, 34, 2.7)}${eye(38, 34, 2.7)}<ellipse cx="30" cy="46" rx="8" ry="6" style="fill:${P};stroke:${I};stroke-width:1.8"/><ellipse cx="30" cy="43.4" rx="3" ry="2.2" style="fill:${I}"/>${smile(47.5, 2.4)}<path d="M22 19.5 29 3l9 15.5q-8-3-16 1z" style="fill:var(--tomato);stroke:${I};stroke-width:2;stroke-linejoin:round"/><path d="M26.2 9.7l5.4 6.8M24.2 14.4l3 3.6" style="stroke:var(--mustard);stroke-width:2;stroke-linecap:round"/><circle cx="29" cy="4.2" r="3" style="fill:var(--mustard);stroke:${I};stroke-width:1.6"/>`,
  },
  redpanda: {
    body: 'var(--tomato)', ghost: 'var(--mustard)',
    sil: '<path d="M10 9q-3 13 6 16l6-9q-5-8-12-7zM50 9q3 13-6 16l-6-9q5-8 12-7z"/><ellipse cx="30" cy="35" rx="21" ry="17"/>',
    art: () => `<path d="M13 13q-1 7 3 9l3-5q-3-4-6-4zM47 13q1 7-3 9l-3-5q3-4 6-4z" style="fill:${P};opacity:.9"/><ellipse cx="21" cy="27" rx="4.2" ry="2.4" style="fill:${P}"/><ellipse cx="39" cy="27" rx="4.2" ry="2.4" style="fill:${P}"/><path d="M14 38q-3 6 3 10 6 0 9-4zM46 38q3 6-3 10-6 0-9-4z" style="fill:${P}"/>${eye(22.5, 33)}${eye(37.5, 33)}<path d="M21 36q0 4-3 6M39 36q0 4 3 6" style="fill:none;stroke:${I};stroke-width:1.6;stroke-linecap:round;opacity:.5"/><ellipse cx="30" cy="43" rx="7.5" ry="5.5" style="fill:${P};stroke:${I};stroke-width:1.8"/><ellipse cx="30" cy="41" rx="2.6" ry="1.9" style="fill:${I}"/>${smile(44.5, 2.2)}`,
  },
  squirrel: {
    body: 'var(--tomato)', ghost: 'var(--mustard)',
    sil: '<path d="M40 55q18-3 15-24-2-17-14-20 8 10 3 21-4 9-4 23z"/>' + SQUIRREL.sil,
    art: () => `<path d="M46 47q6-7 4-17-1-7-5-11" style="fill:none;stroke:${P};stroke-width:2;stroke-linecap:round;opacity:.6"/>${SQUIRREL.art()}`,
    face: SQUIRREL, // the forest gives it a tail of its own, on a body
  },
  bat: {
    body: 'var(--lilac)', ghost: 'var(--tomato)',
    sil: '<path d="M30 27 4 17q5 7 2 13 7-2 8 4 5-4 8 2zM30 27l26-10q-5 7-2 13-7-2-8 4-5-4-8 2z"/><path d="M21 22 19 8l9 8zM39 22l2-14-9 8z"/><circle cx="30" cy="31" r="12"/>',
    art: () => `<path d="M21.5 18.5 20.5 12l4 4zM38.5 18.5l1-6.5-4 4z" style="fill:var(--tomato);opacity:.75"/>${eye(25.5, 30)}${eye(34.5, 30)}${cheeks(35, 8.5)}${smile(35.5, 2.4)}<path d="M26.8 37.2l1 2.4 1-2.4M31.2 37.2l1 2.4 1-2.4" style="fill:${P};stroke:${I};stroke-width:1;stroke-linejoin:round"/>`,
  },
  lovebirds: {
    body: 'var(--moss)', ghost: 'var(--tomato)',
    sil: '<circle cx="19" cy="36" r="13"/><circle cx="41" cy="36" r="13"/>',
    art: () => `<circle cx="41" cy="36" r="13" style="fill:var(--lilac);stroke:${I};stroke-width:2.4"/><path d="M15 24q1-6 6-6-2 3-1 6M41 24q1-6 6-6-2 3-1 6" style="fill:none;stroke:${I};stroke-width:1.8;stroke-linecap:round"/>${eye(16, 34)}${eye(44, 34)}<path d="M23 34.5 30 38.5 23 42.5zM37 34.5 30 38.5 37 42.5z" style="fill:var(--mustard);stroke:${I};stroke-width:1.4;stroke-linejoin:round"/><circle cx="12" cy="40.5" r="3" style="fill:var(--tomato);opacity:.7"/><circle cx="48" cy="40.5" r="3" style="fill:var(--tomato);opacity:.7"/><path d="M30 21C30 21 23 16.5 23 12.3 23 10 24.8 8.5 26.8 8.5 28.4 8.5 29.5 9.5 30 10.5 30.5 9.5 31.6 8.5 33.2 8.5 35.2 8.5 37 10 37 12.3 37 16.5 30 21 30 21z" style="fill:var(--tomato);stroke:${I};stroke-width:1.8;stroke-linejoin:round"/>`,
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
  // the animals of the newer themes: free with their theme, seasonal or
  // earned the same way as it (see THEMES in core/settings.js). `keep` is a
  // badge that lets you use the back all year.
  { id: 'octopus', name: 'Octopus', ink: 'var(--teal)', theme: 'ocean' },
  { id: 'unicorn', name: 'Unicorn', ink: 'var(--lilac)', theme: 'candy' },
  { id: 'spacecat', name: 'Space cat', ink: 'var(--teal-deep)', theme: 'space' },
  { id: 'penguin', name: 'Penguin', ink: 'var(--lilac)', theme: 'snow' },
  { id: 'robin', name: 'Robin', ink: 'var(--teal)', theme: 'christmas', keep: 'christmas-day' },
  { id: 'raccoon', name: 'Raccoon', ink: 'var(--teal-deep)', theme: 'newyear', keep: 'new-years-day' },
  { id: 'redpanda', name: 'Red panda', ink: 'var(--teal)', theme: 'blossom' },
  { id: 'squirrel', name: 'Squirrel', ink: 'var(--mustard)', theme: 'autumn' },
  { id: 'bat', name: 'Bat', ink: 'var(--mustard)', theme: 'halloween' },
  { id: 'lovebirds', name: 'Lovebirds', ink: 'var(--lilac)', theme: 'valentine' },
];
const byId = Object.fromEntries(BACKS.map(b => [b.id, b]));

// Read the badge list straight from the store (achievements.js imports this
// file for its unlock slip, so importing it back would be circular).
// Why a back can't be used right now (null when it can): its badge isn't
// earned yet, or its theme is out of season or not earned yet.
export function backLock(b) {
  if (b.keep && store.get('ach', {})[b.keep]) return null;
  if (b.theme) return themeLock(THEMES.find(t => t.id === b.theme));
  return b.badge && !store.get('ach', {})[b.badge] ? { badge: b.badge } : null;
}
export const isUnlocked = (b) => !backLock(b);
// What a badge unlocks, for the unlock slip and the achievements screen.
export function giftsFor(badgeId) {
  return [
    ...THEMES.filter(t => t.badge === badgeId).map(t => `the ${t.name} theme`),
    ...BACKS.filter(b => b.badge === badgeId || (b.theme && THEMES.find(t => t.id === b.theme)?.badge === badgeId)).map(b => `the ${b.name} card back`),
    ...BACKS.filter(b => b.keep === badgeId).map(b => `the ${b.name} card back all year`),
  ];
}
export const giftLine = (badgeId) => {
  const g = giftsFor(badgeId);
  return g.length ? 'Unlocks ' + (g.length > 1 ? g.slice(0, -1).join(', ') + ' and ' + g.at(-1) : g[0]) : '';
};
export const themeBack = () => byId[currentTheme().back] || byId.classic;
export function currentBack() {
  if (borrowedTheme()) return themeBack();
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
// The raw drawing, for prints that need their own outline (core/stickers.js).
export const animalParts = (id) => ANIMALS[id];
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
