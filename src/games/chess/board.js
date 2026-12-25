// The chess board and its pieces, shared by Chess and Chess Puzzles.
import { h, modal } from '../../core/ui.js';
import { sfx } from '../../core/audio.js';
import { replay } from '../../core/shell.js';
import { slide } from '../../core/versus.js';

const BASE = '<path d="M11 35h23v5H11z"/>';
const ART = {
  P: '<path d="M22.5 9a6 6 0 0 1 4.500 10q5 3 5.500 16h-20q.5-13 5.500-16a6 6 0 0 1 4.500-10z"/>',
  R: '<path d="M12 8h5v4h3V8h5v4h3V8h5v9l-4 3v11l3 4H13l3-4V20l-4-3z"/><path class="is-line" d="M16 20h13"/>',
  N: '<path d="M14 35q-1-7 5-12-5 1-7 4l-4-5q3-9 12-13l1-4 4 4q12 5 8 26z"/><circle class="is-dot" cx="19" cy="16" r="1.700"/><path class="is-line" d="M27 13q4 6 3 14"/>',
  B: '<path d="M22.5 9q8 6 8 13 0 4-4 6l3 7h-14l3-7q-4-2-4-6 0-7 8-13z"/><circle cx="22.5" cy="7" r="2.600"/><path class="is-line" d="M22.5 15v8M19 19h7"/>',
  Q: '<path d="M13 35 8 14l8 8 2-13 4.500 11L27 9l2 13 8-8-5 21z"/><circle cx="8" cy="12" r="2.400"/><circle cx="18" cy="7.500" r="2.400"/><circle cx="27" cy="7.500" r="2.400"/><circle cx="37" cy="12" r="2.400"/><path class="is-line" d="M13 30h19"/>',
  K: '<path d="M14 35Q5 26 10 19q6-4 11 2v-7h-4v-4h4V6h3v4h4v4h-4v7q5-6 11-2 5 7-4 16z"/><path class="is-line" d="M14 30h17"/>',
};
for (const k in ART) ART[k] = ART[k].replace(/(\.\d)00/g, '$1');
export const NAMES = { P: 'pawn', R: 'rook', N: 'knight', B: 'bishop', Q: 'queen', K: 'king' };
export const pieceSVG = (c) => c === '.' ? '' : `<svg class="ch-man ch-man--${c === c.toUpperCase() ? 'w' : 'b'}" viewBox="0 0 45 45" aria-hidden="true">${ART[c.toUpperCase()]}${BASE}</svg>`;
export const squareName = (i) => 'abcdefgh'[i & 7] + (8 - (i >> 3));

// tap(square) is called for every square pressed
export function chessBoard(tap) {
  const cells = [], grid = h('div', { class: 'ch-grid' }), el = h('div', { class: 'vs-frame ch-frame' }, grid);
  for (let i = 0; i < 64; i++) cells.push(h('button', { class: 'vs-sq ch-sq' + (((i >> 3) + i) % 2 ? ' is-dark' : ''), 'data-i': i, onclick: () => tap(i) }));
  let flipped = null;
  const put = (i, c) => { cells[i].innerHTML = pieceSVG(c); };
  return {
    el, cells,
    fit(w, ht) { el.style.setProperty('--s', Math.floor(Math.min(w - 18, ht - 18, 600) / 8) + 'px'); },
    // `flip` puts Black at the bottom
    draw(b, flip, entrance) {
      if (flip !== flipped) { flipped = flip; grid.replaceChildren(...(flip ? cells.slice().reverse() : cells)); }
      for (let i = 0; i < 64; i++) put(i, b[i]);
      if (entrance) replay(el, 'is-new');
    },
    // moves a piece from the board `was` to the board `b`
    move(b, was, m) {
      const taken = b.split('').filter(c => c !== '.').length < was.split('').filter(c => c !== '.').length;
      for (let i = 0; i < 64; i++) if (b[i] !== was[i]) put(i, b[i]);
      slide(cells[m.to].firstChild, cells[m.from], { ms: 200 });
      if (/k/i.test(was[m.from]) && Math.abs(m.to - m.from) === 2) { const right = m.to > m.from; slide(cells[m.to + (right ? -1 : 1)].firstChild, cells[m.to + (right ? 1 : -2)], { ms: 240, lift: 20 }); }
      setTimeout(() => { sfx.clack(); if (taken) sfx.place(); }, 150);
      return taken;
    },
    marks({ b, can = [], picked = -1, last = null, check = -1 }) {
      const to = new Map(can.filter(m => m.from === picked).map(m => [m.to, m])), from = new Set(can.map(m => m.from));
      cells.forEach((c, i) => {
        c.classList.toggle('is-can', from.has(i)); c.classList.toggle('is-picked', i === picked);
        c.classList.toggle('is-to', to.has(i)); c.classList.toggle('is-take', to.has(i) && b[i] !== '.');
        c.classList.toggle('is-last', !!last && (last.from === i || last.to === i)); c.classList.toggle('is-check', i === check);
        const p = b[i];
        c.setAttribute('aria-label', `${squareName(i)}, ${p === '.' ? 'empty' : (p === p.toUpperCase() ? 'white ' : 'dark ') + NAMES[p.toUpperCase()]}${i === check ? ', in check' : ''}${to.has(i) ? ', can move here' : ''}`);
      });
    },
  };
}
// A pawn has reached the far side: ask what it becomes.
export function askPromo(owner, white, done) {
  const close = modal({ owner, title: 'Promote to', buttons: [{ label: 'Take it back', dismiss: true }],
    body: h('div', { class: 'ch-promos' }, ['Q', 'R', 'B', 'N'].map(k => h('button', { class: 'btn ch-promo', 'aria-label': NAMES[k], html: pieceSVG(white ? k : k.toLowerCase()), onclick: () => { close(); done(k); } }))) });
}
