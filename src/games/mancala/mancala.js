// Mancala: scoop up a pit of acorns, drop one in each pit you pass, and fill
// your store. Rules and the animals' play live in rules.js. The board stands
// on end to suit a phone: your pits run down the left to your store.
import { h, toast } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { rng } from '../../core/dice.js';
import { replay } from '../../core/shell.js';
import { versus } from '../../core/versus.js';
import { noteFeat } from '../../core/achievements.js';
import * as rules from './rules.js';

const { STORE, sow } = rules;
const STEP = 120; // ms between one acorn landing and the next
const ACORN = '<path d="M6 11q0-6 8-6t8 6z" fill="var(--brown)"/><path d="M14 5V2" fill="none"/><path d="M7.5 11q0 11 6.5 14 6.5-3 6.5-14z" fill="var(--mustard)"/>';
const acorn = (x, y, r) => `<svg class="mc-acorn" style="left:${x}%;top:${y}%;rotate:${r}deg" viewBox="0 0 28 28" aria-hidden="true">${ACORN}</svg>`;
const heap = (n) => `<div class="mc-minipit">${[[30, 34, -12], [62, 40, 20], [44, 66, 5], [70, 70, -30]].slice(0, n).map(a => acorn(...a)).join('')}</div>`;
const INTRO = [
  { art: `<div class="intro-row">${heap(3)}${heap(0)}</div>`, text: 'Tap one of your pits, on the left. Its acorns drop one by one into the pits after it.' },
  { art: `<div class="mc-ministore">${heap(4)}</div>`, text: 'Land the last one in your store, at the bottom, and you go again.' },
  { art: `<div class="intro-row">${heap(1)}${heap(4)}</div>`, text: 'Land it in an empty pit of yours and you take everything across from it.' },
];
// where the k-th acorn lies in pit i, the same every time
const spotCache = {};
function spot(i, k) {
  const key = i * 100 + k;
  if (!spotCache[key]) {
    const r = rng(key * 7919 + 3), ring = Math.sqrt((k % 12 + .6) / 12), a = k * 2.4 + i;
    spotCache[key] = [50 + Math.cos(a) * ring * 33 + (r() - .5) * 6, 50 + Math.sin(a) * ring * 27 + (r() - .5) * 6, Math.round(r() * 70 - 35)];
  }
  return spotCache[key];
}

export function mount(root, { exit, vs }) {
  const pits = Array.from({ length: 14 }, (_, i) => {
    const store = i % 7 === 6, own = i < 7 ? 0 : 1;
    return h(store ? 'div' : 'button', { class: `mc-pit ${store ? 'mc-store' : 'vs-sq'} mc-of-${own}`, 'data-i': i, ...(store ? {} : { onclick: () => tap(i) }) },
      h('span', { class: 'mc-heap', 'aria-hidden': 'true' }), h('b', { class: 'mc-n mono' }));
  });
  // left column: 0 to 5 going down; right column: 7 to 12 going up
  pits.forEach((el, i) => { el.style.gridArea = i === 13 ? '1 / 1 / 2 / 3' : i === 6 ? '8 / 1 / 9 / 3' : i < 6 ? `${i + 2} / 1` : `${14 - i} / 2`; });
  const board = h('div', { class: 'mc-board' }, pits);
  let shown = [], timers = [], run = 0;

  const T = versus(root, { vs,
    id: 'mancala', title: 'Mancala', noun: 'game', exit, rules, board, intro: INTRO,
    names: ['Left', 'Right'], undo: true, slow: true, pace: 700,
    hints: { easy: null, medium: 5, hard: 3 }, undos: { easy: null, medium: 5, hard: 2 },
    chip: (s) => `<span class="mc-chip mc-of-${s}"></span>`, score: (S) => [S.p[6], S.p[13]],
    fit(w, ht) { board.style.setProperty('--h', Math.min(ht - 8, 620) + 'px'); board.style.setProperty('--w', Math.min(w - 8, 330, ht * 1.05) + 'px'); },
    draw(entrance) { stopAll(); run = 0; shown = T.S.p.slice(); shown.forEach((n, i) => fill(i, n)); if (entrance) replay(board, 'is-new'); },
    show(S, i, was) {
      stopAll();
      const { path, grab, again, p } = sow(was.p, was.turn, i);
      board.classList.remove('is-mine');
      fill(i, 0); sfx.pick();
      path.forEach((at, k) => later(() => { fill(at, shown[at] + 1, true); sfx.tink(); if (k % 2 === 0) sfx.clack(); }, 160 + k * STEP));
      let ms = 160 + path.length * STEP;
      if (grab) {
        later(() => {
          fill(grab.at, 0); fill(grab.across, 0); fill(STORE[was.turn], shown[STORE[was.turn]] + grab.n, true);
          sfx.acorn(); sfx.match(Math.min(12, grab.n)); if (was.turn === T.me) { haptic(24); toast(`Captured ${grab.n}`); }
          T.cheer(was.turn, true);
        }, ms + 160);
        ms += 460;
      }
      if (again) later(() => { sfx.score(4 + run++ * 2); if (was.turn === T.me) haptic(12); replay(pits[STORE[was.turn]], 'is-again'); }, ms); else run = 0;
      if (S.over) { later(() => { S.p.forEach((n, k) => { if (n !== p[k]) fill(k, n, k % 7 === 6); }); sfx.tiles(); }, ms + 450); ms += 900; }
      return ms + 220;
    },
    note: (S) => !S.over && T.mine() && run ? 'Landed in the store: go again' : null,
    ready() {
      const S = T.S, can = T.mine() ? rules.moves(S) : [];
      board.classList.toggle('is-mine', can.length > 0);
      pits.forEach((el, i) => {
        el.classList.toggle('is-open', can.includes(i));
        el.classList.toggle('lands', can.includes(i) && sow(S.p, S.turn, i).again);
        if (el.matches('button')) el.setAttribute('aria-label', `${T.nameOf(i < 7 ? 0 : 1)}, pit ${i % 7 + 1}: ${S.p[i]} acorns`);
      });
    },
    hint: (i) => replay(pits[i], 'is-hint'),
    onEnd(S, pair) { if (!pair && S.over.win === 0) noteFeat('mancala.store', S.p[6]); },
    ending: (S, foe) => { const [a, b] = [S.p[6], S.p[13]]; return S.over.win < 0 ? { line: `${a} acorns each. Your streak is safe.` } : { title: `${Math.max(a, b)} to ${Math.min(a, b)}.`, line: S.over.win ? `${foe} stored ${b - a} more. The pit whose number matches its distance from your store always lands there.` : `You stored ${a - b} more than ${foe}.` }; },
  });
  function later(fn, ms) { const S = T.S; timers.push(setTimeout(() => { if (T.S === S && !T.shell.closed()) fn(); }, ms)); }
  function stopAll() { timers.forEach(clearTimeout); timers = []; }
  function fill(i, n, fresh = false) {
    const heapEl = pits[i].firstChild, was = heapEl.childElementCount;
    shown[i] = n;
    if (n < was) { heapEl.innerHTML = ''; }
    for (let k = heapEl.childElementCount; k < n; k++) heapEl.insertAdjacentHTML('beforeend', acorn(...spot(i, k)));
    if (fresh) heapEl.lastElementChild?.classList.add('is-in');
    pits[i].lastChild.textContent = n;
  }
  function tap(i) {
    if (!T.mine()) return;
    if (!rules.moves(T.S).includes(i)) { sfx.nope(); replay(pits[i], 'is-no'); return; }
    T.act(i);
  }
  return () => { stopAll(); T.dispose(); };
}
