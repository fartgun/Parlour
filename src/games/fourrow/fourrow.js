// Four in a Row: drop discs down a tray and line up four of your own. Rules
// and the animals' play live in rules.js, the turns in core/versus.js.
import { h } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { replay } from '../../core/shell.js';
import { versus } from '../../core/versus.js';
import * as rules from './rules.js';

const { COLS, ROWS } = rules;
// an acorn for you, a leaf for them, so the discs differ by more than colour
const MARK = [
  '<path d="M27 44q0-20 23-20t23 20z"/><path d="M50 24v-9"/><path class="is-open" d="M32 46q0 26 18 33 18-7 18-33"/>',
  '<path class="is-open" d="M28 74q-6-44 46-50 2 46-34 46M28 78q8-22 28-36"/>',
];
const disc = (s) => `<span class="ff-disc ff-disc--${s}"><svg viewBox="0 0 100 100" aria-hidden="true">${MARK[s]}</svg></span>`;
const mini = (rows) => `<div class="ff-mini">${rows.map(v => v ? disc(v - 1) : '<i></i>').join('')}</div>`;
const INTRO = [
  { art: mini([0, 0, 0, 0, 2, 2, 1, 1]), text: 'Tap a column and your disc drops to the lowest gap in it.' },
  { art: mini([0, 0, 0, 0, 1, 1, 1, 1]), text: 'Four of yours in a line wins: across, up or corner to corner.' },
];

export function mount(root, { exit, vs }) {
  const cells = Array.from({ length: COLS * ROWS }, () => h('span', { class: 'ff-cell' }));
  const cols = Array.from({ length: COLS }, (_, c) => h('button', { class: 'vs-sq ff-col', 'data-c': c, onclick: () => drop(c) },
    h('span', { class: 'ff-lip', 'aria-hidden': 'true' }), ...Array.from({ length: ROWS }, (_, r) => cells[r * COLS + c])));
  const tray = h('div', { class: 'ff-tray' }, cols);
  const board = h('div', { class: 'ff-board' }, tray);
  const fall = (i) => 130 + Math.floor(i / COLS) * 45;

  const T = versus(root, { vs,
    id: 'fourrow', title: 'Four in a Row', noun: 'game', exit, rules, board, intro: INTRO,
    names: ['Acorn', 'Leaf'], undo: true, slow: true,
    hints: { easy: null, medium: 5, hard: 3 }, undos: { easy: null, medium: 5, hard: 2 },
    chip: disc,
    fit(w, ht) { board.style.setProperty('--s', Math.floor(Math.min((w - 14) / COLS, (ht - 20) / (ROWS + .35), 74)) + 'px'); },
    draw(entrance) {
      cells.forEach((el, i) => put(el, T.S.b[i]));
      tray.classList.remove('is-over');
      if (entrance) replay(tray, 'is-new');
    },
    show(S, c) {
      const i = S.last, el = cells[i], ms = fall(i);
      put(el, S.b[i]);
      el.firstChild.style.setProperty('--fall', -(Math.floor(i / COLS) + 1.2));
      el.firstChild.style.animationDuration = ms + 'ms';
      el.classList.add('is-in');
      sfx.pick(); setTimeout(() => { sfx.clack(); if (S.b[i] === 1) haptic(12); }, ms * .75);
      return ms + 120;
    },
    ready() {
      const S = T.S;
      cols.forEach((el, c) => {
        const free = S.b.filter((v, i) => i % COLS === c && !v).length;
        el.classList.toggle('is-open', T.mine() && free > 0);
        el.setAttribute('aria-label', `Column ${c + 1}, ${free ? free + ' free' : 'full'}`);
      });
      cells.forEach((el, i) => { el.classList.toggle('is-last', i === S.last); el.classList.toggle('is-line', !!S.over?.line?.includes(i)); });
      tray.classList.toggle('is-over', !!S.over?.line);
    },
    hint: (c) => replay(cols[c], 'is-hint'),
    onEnd(S) { S.over.line?.forEach((i, k) => setTimeout(() => sfx.score(k * 2), k * 90)); haptic(30); },
    ending: (S, foe) => ({ title: S.over.win ? `${foe} got four.` : 'Four in a row.', line: S.over.win ? 'Look out for three with a gap at either end: only one of them can be blocked.' : `You beat ${foe} in ${S.b.filter(v => v === 1).length} discs.`, delay: 900 }),
  });
  function put(el, v) { el.innerHTML = v ? disc(v - 1) : ''; el.classList.remove('is-in', 'is-line', 'is-last'); }
  function drop(c) {
    if (!T.mine()) return;
    if (T.S.b[c]) { sfx.nope(); replay(cols[c], 'is-no'); return; }
    T.act(c);
  }
  const onKey = (e) => { if (/^[1-7]$/.test(e.key) && !document.querySelector('.modal-wrap')) drop(e.key - 1); };
  document.addEventListener('keydown', onKey);
  return () => { document.removeEventListener('keydown', onKey); T.dispose(); };
}
