// Fireworks for New Year: flat printed rockets that climb, burst into petals
// of ink and drop away. They go up on wins in the New Year theme, on New
// Year's Eve and New Year's Day in any theme, and at midnight in between
// (watchMidnight). DOM and CSS only, on a layer that never takes a tap.
// The bangs are in core/audio.js, timed from the same SHELLS.
import { currentTheme, isNewYear } from './settings.js';

// at: seconds until it bursts; x, y: where, in % of the screen; r: size. They
// keep to the top and bottom so the win card in the middle stays readable
export const SHELLS = [
  { at: 0.5, x: 26, y: 20, r: 1.15, kind: 'petals', inks: ['tomato', 'mustard'] },
  { at: 0.95, x: 76, y: 15, r: 1, kind: 'ring', inks: ['teal', 'mustard'] },
  { at: 1.4, x: 52, y: 80, r: 1.3, kind: 'petals', inks: ['mustard', 'tomato'] },
  { at: 1.95, x: 16, y: 72, r: 0.85, kind: 'ring', inks: ['lilac', 'tomato'] },
  { at: 2.25, x: 84, y: 74, r: 0.95, kind: 'petals', inks: ['teal', 'lilac'] },
  { at: 2.8, x: 50, y: 17, r: 1.4, kind: 'petals', inks: ['tomato', 'mustard'] },
];
const RISE = 0.42, LAST = 1.3; // seconds climbing, and from burst to gone

const round = (n, draw) => Array.from({ length: n }, (_, i) => `<g transform="rotate(${(i * 360 / n).toFixed(1)})">${draw(i)}</g>`).join('');
const KINDS = {
  petals: ([a, b]) => round(12, i => i % 2
    ? `<path d="M0-16Q3-28 0-36-3-28 0-16z" fill="var(--${b})"/>`
    : `<path d="M0-14Q5.5-32 0-46-5.5-32 0-14z" fill="var(--${a})"/>`),
  ring: ([a, b]) => round(12, () => `<circle cy="-41" r="4.2" fill="var(--${a})"/>`) + round(6, () => `<path d="M0-12v-14" stroke="var(--${b})" stroke-width="5" stroke-linecap="round"/>`),
};

export const fireworksOn = () => currentTheme().id === 'newyear' || isNewYear();

export function fireworks() {
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return;
  const layer = document.createElement('div');
  layer.className = 'fireworks';
  layer.setAttribute('aria-hidden', 'true');
  layer.innerHTML = SHELLS.map(s => {
    const x = s.x + (Math.random() * 8 - 4);
    return `<i class="fw-rocket" style="left:${x.toFixed(1)}%;top:${s.y}%;--ink-a:var(--${s.inks[0]});animation-duration:${RISE}s;animation-delay:${(s.at - RISE).toFixed(2)}s"></i>` +
      `<svg class="fw-shell" viewBox="-50 -50 100 100" style="left:${x.toFixed(1)}%;top:${s.y}%;--r:${s.r};--turn:${Math.round(Math.random() * 30)}deg;animation-duration:${LAST}s;animation-delay:${s.at}s">${KINDS[s.kind](s.inks)}</svg>`;
  }).join('');
  document.body.append(layer);
  setTimeout(() => layer.remove(), (SHELLS.at(-1).at + LAST + 0.2) * 1000);
}

// Calls `ring` once if the app is open and on screen as New Year's Eve turns
// into New Year's Day. A phone that was asleep at midnight just misses it.
export function watchMidnight(ring, now = new Date()) {
  const midnight = new Date(now.getFullYear() + 1, 0, 1);
  const wait = midnight - now;
  if (wait > 20 * 864e5) return; // too far off for a timer; the app will be reopened by then
  setTimeout(() => {
    if (!document.hidden && Date.now() - midnight < 60000) ring();
  }, wait);
}
