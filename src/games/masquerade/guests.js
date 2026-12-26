// The guests at the ball: an animal's portrait with a mask, something on its
// head and something round its neck. Colours are theme tokens.
import { animalSVG } from '../../core/cardbacks.js';

// where each animal's eyes are, the top of its head, and how wide its face is
const FACE = {
  cat: { l: 22, r: 38, y: 33, top: 18 }, bunny: { l: 23.5, r: 36.5, y: 37, top: 25 }, bear: { l: 22.5, r: 37.5, y: 31, top: 17 },
  fox: { l: 22, r: 38, y: 30, top: 21 }, owl: { l: 22.5, r: 37.5, y: 31.5, top: 17 }, frog: { l: 19.5, r: 40.5, y: 22.5, top: 16 },
};
const I = 'var(--cb-ink, var(--ink))', line = `stroke:${I};stroke-width:2.2;stroke-linejoin:round;stroke-linecap:round`;
const hole = (x, y, r) => `M${x - r} ${y}a${r} ${r} 0 1 0 ${2 * r} 0a${r} ${r} 0 1 0 ${-2 * r} 0z`;

// each colour of mask has its own cut as well: red swept up to points, green
// round, yellow square with a feather
function mask(kind, f) {
  const { l, r, y } = f, m = (l + r) / 2, a = l - 9, b = r + 9, R = Math.min(9, (r - l) / 2);
  const cut = {
    tomato: `M${a - 4} ${y - 11}Q${l} ${y - 6} ${m} ${y - 5}Q${r} ${y - 6} ${b + 4} ${y - 11}Q${b + 3} ${y + 8} ${r - 1} ${y + 8}Q${m + 3} ${y + 7} ${m} ${y + 2}Q${m - 3} ${y + 7} ${l + 1} ${y + 8}Q${a - 3} ${y + 8} ${a - 4} ${y - 11}z`,
    teal: hole(l, y, R) + hole(r, y, R),
    mustard: `M${a} ${y - 7}h${b - a}v12q0 2-2 2h${-(b - m - 5)}l-3-5-3 5h${-(m - a - 5)}q-2 0-2-2z`,
  }[kind];
  const plume = kind === 'mustard' ? `<path d="M${b - 1} ${y - 6}q0-13 9-16 3 9-5 17z" style="fill:var(--mustard);${line}"/>` : '';
  const bridge = kind === 'teal' && r - l > 18 ? `<path d="M${l + R} ${y}h${r - l - 2 * R}" style="${line};stroke-width:4"/>` : '';
  return plume + bridge + `<path fill-rule="evenodd" d="${cut}${hole(l, y, 4.6)}${hole(r, y, 4.6)}" style="fill:var(--${kind});${line}"/>`;
}
const HAT = {
  top: (t) => `<path d="M22 ${t - 1}V${t - 18}q8-3 16 0V${t - 1}z" style="fill:${I};${line}"/><path d="M22 ${t - 7}h16v4H22z" style="fill:var(--tomato)"/><path d="M16 ${t}h28" style="fill:none;stroke:${I};stroke-width:4.5;stroke-linecap:round"/>`,
  crown: (t) => `<path d="M19 ${t + 1}l-2-14 7 6 6-9 6 9 7-6-2 14z" style="fill:var(--mustard);${line}"/><circle cx="30" cy="${t - 4}" r="2.2" style="fill:var(--tomato)"/>`,
  party: (t) => `<path d="M21 ${t + 1}l9-21 9 21q-9 3-18 0z" style="fill:var(--lilac);${line}"/><path d="M25 ${t - 6}l10 3M27.5 ${t - 12}l5 2" style="stroke:${I};stroke-width:2"/><circle cx="30" cy="${t - 20}" r="3.6" style="fill:var(--tomato);${line}"/>`,
  flower: (t) => `<g transform="translate(41 ${t - 1})"><path d="M-6 5q-9 4-12 1 5-6 11-4z" style="fill:var(--moss);${line}"/>${[0, 72, 144, 216, 288].map(a => `<circle cx="0" cy="-5.5" r="4.2" transform="rotate(${a})" style="fill:var(--cb-light, var(--paper));${line};stroke-width:1.8"/>`).join('')}<circle r="3.2" style="fill:var(--mustard);${line};stroke-width:1.6"/></g>`,
};
const NECK = {
  bow: `<path d="M30 60 17 53v14zM30 60l13-7v14z" style="fill:var(--tomato);${line}"/><circle cx="30" cy="60" r="3.5" style="fill:var(--tomato);${line}"/>`,
  scarf: `<path d="M35 60l3 14 7-2-3-13z" style="fill:var(--sky);${line}"/><path d="M14 54q16 9 32 0l1 7q-17 9-34 0z" style="fill:var(--sky);${line}"/>`,
  pearls: [[14, 55], [18.5, 59.5], [24, 62.5], [30, 63.5], [36, 62.5], [41.5, 59.5], [46, 55]].map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3" style="fill:var(--cb-light, var(--paper));${line};stroke-width:1.8"/>`).join(''),
};

export function guestSVG(g, cls = '') {
  const f = FACE[g.animal];
  return `<svg class="mq-svg ${cls}" viewBox="-2 -10 64 84" aria-hidden="true">
    <path d="M7 76q0-21 23-21t23 21z" style="fill:color-mix(in srgb, var(--cb-light, var(--paper)) 84%, ${I});${line}"/>
    <svg x="0" y="0" width="60" height="60">${animalSVG(g.animal)}</svg>
    ${NECK[g.neck] || ''}${g.mask === 'none' ? '' : mask(g.mask, f)}${HAT[g.hat] ? HAT[g.hat](f.top) : ''}</svg>`;
}
// the back of a card that's been turned over
export const backMask = '<svg class="mq-back" viewBox="0 0 60 40" aria-hidden="true"><path fill-rule="evenodd" d="M3 6q13 5 27 5T57 6q2 24-15 26-8 0-12-9-4 9-12 9Q1 30 3 6zm10 13a6 5 0 1 0 12 0 6 5 0 1 0-12 0zm22 0a6 5 0 1 0 12 0 6 5 0 1 0-12 0z"/></svg>';
