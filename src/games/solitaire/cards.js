// Inkpress playing cards. Custom suit shapes (not font glyphs) so the deck
// looks the same on every device, with a riso "ghost" print behind pips.

import { backHTML } from '../../core/cardbacks.js';

export const SUITS = ['spade', 'heart', 'diamond', 'club'];
export const RANKS = ['', 'A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K'];
export const suitOf = (id) => Math.floor(id / 13);
export const rankOf = (id) => (id % 13) + 1;
// Snap a position to the screen's pixel grid. Cards placed at fractional
// pixels get resampled by the browser and look soft next to their neighbours.
export const snap = (v) => { const r = window.devicePixelRatio || 1; return Math.round(v * r) / r; };
// Move a card to its spot. A card that is travelling sits above everything
// else until it lands, so it never slides underneath other columns. Landing
// is timed from the card's own transition rather than transitionend, which
// doesn't fire when a move is interrupted and would leave the card on top.
export function placeCard(el, x, y, z) {
  const t = `translate(${snap(x)}px, ${snap(y)}px)`;
  el.dataset.z = z;
  // compare with what we last set: the browser may reformat style.transform
  const moving = el.dataset.t !== t && !el.closest('.no-anim');
  el.dataset.t = t; el.style.transform = t;
  if (moving) {
    el.style.zIndex = 500 + z;
    const cs = getComputedStyle(el);
    const ms = (parseFloat(cs.transitionDuration) + parseFloat(cs.transitionDelay)) * 1000 || 0;
    clearTimeout(el._land);
    el._land = setTimeout(() => { el._land = null; el.style.zIndex = el.dataset.z; }, ms + 60);
  } else if (!el._land) el.style.zIndex = z;
}
export const isRed = (id) => { const s = suitOf(id); return s === 1 || s === 2; };

const SHAPES = {
  heart: '<path d="M12 21.2C12 21.2 2.6 14.8 2.6 8.4 2.6 5.2 5 2.8 8 2.8c1.8 0 3.2 1 4 2.3.8-1.3 2.2-2.3 4-2.3 3 0 5.4 2.4 5.4 5.6 0 6.4-9.4 12.8-9.4 12.8z"/>',
  diamond: '<path d="M12 1.8Q15.2 8.2 20.6 12 15.2 15.8 12 22.2 8.8 15.8 3.4 12 8.8 8.2 12 1.8z"/>',
  spade: '<path d="M12 1.8S2.8 8.6 2.8 13.6c0 2.9 2.2 4.6 4.6 4.6 1.7 0 3-.8 3.8-1.9L10 22h4l-1.2-5.7c.8 1.1 2.1 1.9 3.8 1.9 2.4 0 4.6-1.7 4.6-4.6C21.2 8.6 12 1.8 12 1.8z"/>',
  club: '<circle cx="12" cy="6.6" r="4.4"/><circle cx="6.6" cy="13.6" r="4.4"/><circle cx="17.4" cy="13.6" r="4.4"/><path d="M10 11h4v3h-4zM11 13.5 9.6 22h4.8L13 13.5z"/>',
};

export function suitSvg(name, cls = '') {
  return `<svg class="${cls}" viewBox="0 0 24 24" aria-hidden="true">${SHAPES[name]}</svg>`;
}

export function cardHTML(id) {
  const suit = SUITS[suitOf(id)], r = rankOf(id), rk = RANKS[r];
  let center;
  if (r === 1) {
    center = `<div class="c-ace">${suitSvg(suit, 'ghost')}${suitSvg(suit, 'main')}</div>`;
  } else if (r > 10) {
    center = `<div class="c-face"><span class="c-face-letter">${rk}</span>${suitSvg(suit, 'c-face-pip')}</div>`;
  } else {
    center = `<div class="c-num">${suitSvg(suit, 'ghost')}${suitSvg(suit, 'main')}</div>`;
  }
  return `<div class="card-inner">
    <div class="face front s-${suit}">
      <div class="idx"><span class="rk">${rk}</span>${suitSvg(suit, 'pip')}</div>
      ${center}
    </div>
    ${backHTML()}
  </div>`;
}
