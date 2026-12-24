// Moving touches: a few small printed shapes drifting behind the hub, one
// kind per theme (snow falling in Snow, leaves in Autumn, bubbles rising in
// Ocean, stars twinkling in Space...). Flat shapes in the theme's own inks,
// pure CSS animation, behind everything and never in the way of a tap.
// Off with Settings > Theme > Moving touches, and for anyone whose device
// asks for reduced motion.
import { setting, currentTheme } from './settings.js';

const S = (d, extra = '') => `<svg viewBox="-10 -10 20 20" aria-hidden="true"${extra}>${d}</svg>`;
const SHAPES = {
  flake: S('<path d="M0-8V8M-7-4 7 4M-7 4 7-4" style="stroke:currentColor;stroke-width:2.2;stroke-linecap:round;fill:none"/>'),
  leaf: S('<path d="M-7 7Q-8-6 7-7 8 6-7 7z" style="fill:currentColor"/><path d="M-7 7 4-4" style="stroke:var(--ink);stroke-width:1.2;opacity:.35"/>'),
  petal: S('<path d="M0 8Q-8 0-3-7 0-4 0-4 0-4 3-7 8 0 0 8z" style="fill:currentColor"/>'),
  sprinkle: S('<rect x="-7" y="-2.2" width="14" height="4.4" rx="2.2" style="fill:currentColor"/>'),
  bubble: S('<circle r="6.5" style="fill:none;stroke:currentColor;stroke-width:2"/><path d="M-3.5-1.5q.5-2.5 3-3" style="fill:none;stroke:currentColor;stroke-width:1.6;stroke-linecap:round"/>'),
  ember: S('<circle r="3.2" style="fill:currentColor"/>'),
  heart: S('<path d="M0 7C0 7-7 2.5-7-2-7-4.4-5.2-6-3.2-6-1.6-6-.5-5-0-4 .5-5 1.6-6 3.2-6 5.2-6 7-4.4 7-2 7 2.5 0 7 0 7z" style="fill:currentColor"/>'),
  star: S('<path d="M0-8Q1-1 8 0 1 1 0 8-1 1-8 0-1-1 0-8z" style="fill:currentColor"/>'),
  firefly: S('<circle r="2.6" style="fill:currentColor"/>'),
  // a little firework, already burst
  spark: S('<path d="M0-9v4M0 5v4M-9 0h4M5 0h4M-6.4-6.4l2.8 2.8M3.6 3.6l2.8 2.8M-6.4 6.4l2.8-2.8M3.6-3.6l2.8-2.8" style="stroke:currentColor;stroke-width:2.2;stroke-linecap:round;fill:none"/>'),
  ghost: S('<path d="M-6 7V-1a6 6 0 0 1 12 0v8l-2-2-2 2-2-2-2 2-2-2z" style="fill:currentColor"/><circle cx="-2" cy="-1" r="1" style="fill:var(--paper)"/><circle cx="2" cy="-1" r="1" style="fill:var(--paper)"/>'),
};

// how: fall (top to bottom, swaying), rise (bottom to top), twinkle (in place)
const KINDS = {
  snow:      { shape: 'flake', how: 'fall', inks: ['var(--lilac)', 'var(--ink-soft)'], n: 16 },
  christmas: { shape: 'flake', how: 'fall', inks: ['var(--tomato)', 'var(--moss)', 'var(--mustard)'], n: 14 },
  newyear:   { shape: 'spark', how: 'twinkle', inks: ['var(--mustard)', 'var(--tomato)', 'var(--teal)', 'var(--lilac)'], n: 15 },
  autumn:    { shape: 'leaf', how: 'fall', inks: ['var(--tomato)', 'var(--mustard)', 'var(--moss)'], n: 12 },
  blossom:   { shape: 'petal', how: 'fall', inks: ['var(--lilac)', 'var(--tomato)'], n: 14 },
  candy:     { shape: 'sprinkle', how: 'fall', inks: ['var(--tomato)', 'var(--lilac)', 'var(--mustard)', 'var(--teal)'], n: 14 },
  ocean:     { shape: 'bubble', how: 'rise', inks: ['var(--teal)', 'var(--ink-soft)'], n: 12 },
  dragon:    { shape: 'ember', how: 'rise', inks: ['var(--tomato)', 'var(--mustard)'], n: 14 },
  valentine: { shape: 'heart', how: 'rise', inks: ['var(--tomato)', 'var(--lilac)'], n: 12 },
  halloween: { shape: 'ghost', how: 'rise', inks: ['var(--ink-soft)'], n: 7 },
  space:     { shape: 'star', how: 'twinkle', inks: ['var(--mustard)', 'var(--ink)', 'var(--teal)'], n: 16 },
  forest:    { shape: 'firefly', how: 'twinkle', inks: ['var(--mustard)'], n: 14 },
  sweetpea:  { shape: 'star', how: 'twinkle', inks: ['var(--tomato)', 'var(--lilac)'], n: 10 },
  gold:      { shape: 'star', how: 'twinkle', inks: ['var(--mustard)'], n: 10 },
  sunset:    { shape: 'ember', how: 'rise', inks: ['var(--mustard)', 'var(--tomato)'], n: 10 },
};

const reduced = () => window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
export const hasAmbient = (id) => !!KINDS[id];

// A string of printed fairy lights along the top of the hub at Christmas, and
// of paper stars at New Year. It scrolls away with the page. They take turns
// to dim, unless moving touches are off, when they stay lit.
const HANGING = {
  christmas: 'M0 16Q-5.5 11-3.6 5.5 0 3 3.6 5.5 5.5 11 0 16z',
  newyear: 'M0 3.4l2.1 4.3 4.7.6-3.5 3.2.9 4.7L0 13.9l-4.2 2.3.9-4.7-3.5-3.2 4.7-.6z',
};
export function fairyLights() {
  const hanging = HANGING[currentTheme().id];
  if (!hanging) return null;
  const el = document.createElement('div');
  el.className = 'lights' + (setting('ambient') ? '' : ' is-still');
  el.setAttribute('aria-hidden', 'true');
  const W = 132, inks = ['tomato', 'mustard', 'teal', 'lilac'];
  // one swag of wire, with four bulbs hanging square to it
  const swag = `<path d="M0 3Q${W / 2} 27 ${W} 3"/>` + [.14, .38, .62, .86].map((t, i) => {
    const x = t * W, y = 3 + 48 * t * (1 - t);
    return `<g transform="translate(${x.toFixed(1)} ${y.toFixed(1)}) rotate(${((t - .5) * -26).toFixed(1)})"><rect x="-2.6" y="-1" width="5.2" height="5"/><path class="bulb" style="fill:var(--${inks[i]});--i:${i}" d="${hanging}"/></g>`;
  }).join('');
  const n = Math.ceil(Math.max(window.innerWidth, window.screen?.width || 0) / W);
  el.innerHTML = `<svg viewBox="0 0 ${W} 34" width="${W}" height="34">${swag}</svg>`.repeat(n);
  return el;
}

// A layer for the hub. Empty (and cheap) when off or the theme has none.
export function ambient() {
  const el = document.createElement('div');
  el.className = 'ambient';
  el.setAttribute('aria-hidden', 'true');
  const k = KINDS[currentTheme().id];
  if (!k || !setting('ambient') || reduced()) return el;
  // spread evenly across the width, with a little randomness, so it never clumps
  let html = '';
  for (let i = 0; i < k.n; i++) {
    const x = ((i + .2 + Math.random() * .6) / k.n * 100).toFixed(1);
    const y = (Math.random() * 100).toFixed(1);
    const size = (10 + Math.random() * 9).toFixed(1);
    const dur = (k.how === 'twinkle' ? 2.6 + Math.random() * 2.4 : 14 + Math.random() * 12).toFixed(1);
    const delay = (-Math.random() * dur).toFixed(1);
    const ink = k.inks[i % k.inks.length];
    html += `<i class="amb amb--${k.how}" style="--x:${x}%;--y:${y}%;--s:${size}px;--d:${dur}s;--dl:${delay}s;--r:${Math.round(Math.random() * 360)}deg;color:${ink}">${SHAPES[k.shape]}</i>`;
  }
  el.innerHTML = html;
  return el;
}
