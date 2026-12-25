// Keepers: cross out numbers until every row and column adds up. Rules and
// the square maker are in rules.js.
import { h } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { fmtTime } from '../../core/store.js';
import { setting, onSetting } from '../../core/settings.js';
import { gameShell, loadGame, replay } from '../../core/shell.js';
import { fitBoard, strokes, noteLine } from '../../core/puzzle.js';
import { rowOf, colOf, spot } from '../../core/squares.js';
import { noteFeat } from '../../core/achievements.js';
import { LEVELS, OPEN, OUT, KEEP, line, newSquare, totalsOf, reason, solved } from './rules.js';

const HINTS = { easy: null, medium: 5, hard: 4 };
const CROSS = '<svg class="kp-x" viewBox="0 0 40 40" aria-hidden="true"><path d="M8 9l24 22M32 9L8 31"/></svg>';
const RING = '<svg class="kp-o" viewBox="0 0 40 40" aria-hidden="true"><path d="M21 4Q36 5 36 20 35 36 19 36 4 35 4 20 5 5 24 4"/></svg>';

const mini = (cells) => `<div class="kp-mini">${cells.map(c => typeof c === 'string' ? `<em>${c}</em>` : `<i>${c[0]}${c[1] === OUT ? CROSS : c[1] ? RING : ''}</i>`).join('')}</div>`;
const INTRO = [
  { art: mini(['', '4', '7', '5', [4, KEEP], [6, OUT], '6', [2, OUT], [7, KEEP]].map((c, i) => [c, '4', '7', '4', c, c, '7', c, c][i])), text: 'Cross out numbers until what’s left in every row and column adds up to its total.' },
  { art: `<div class="intro-row kp-taps"><i>5</i><b>1</b><i>5${CROSS}</i><b>2</b><i>5${RING}</i></div>`, text: 'Tap once to cross a number out, twice to circle one you’re keeping. Circles are only notes for you.' },
];

const usable = (g) => Array.isArray(g.nums) && Array.isArray(g.cells) && Array.isArray(g.totals);
const fresh = (level) => { const s = newSquare(level); return { level, ...s, cells: s.nums.map(() => OPEN), time: 0, state: 'ready', hintsUsed: 0, undosUsed: 0 }; };

export function mount(root, { exit }) {
  let G = loadGame('keepers', usable, fresh);
  let cells = [], heads = [], drag = null, wasRight = new Set();

  const grid = h('div', { class: 'pz-grid kp-grid' });
  const frame = h('div', { class: 'pz-frame kp-frame' }, grid);
  const note = noteLine();
  const field = h('div', { class: 'pz-field' }, note.el, frame);

  const sh = gameShell(root, {
    id: 'keepers', title: 'Keepers', noun: 'square', levels: LEVELS, exit, field,
    game: () => G, fresh: (lv) => { G = fresh(lv); },
    hints: HINTS, onHint: hint, intro: INTRO,
    snap: () => ({ cells: G.cells.slice() }),
    restore: (s) => { G.cells = s.cells.slice(); paintCells(); },
    stats: () => [['time', fmtTime(G.time)], ['lines', `${wasRight.size}/${2 * G.n}`]],
    onNew: () => build(true),
  });

  function build(entrance = false) {
    const { n } = G;
    frame.classList.remove('is-won');
    grid.style.setProperty('--n', n + 1);
    cells = G.nums.map((v, i) => {
      const el = h('button', { class: 'pz-cell kp-cell', 'data-i': i }, h('b', {}, String(v)), h('span', { class: 'kp-mark', 'aria-hidden': 'true' }));
      if (entrance) { el.style.animationDelay = (rowOf(i, n) + colOf(i, n)) * 16 + 'ms'; el.classList.add('is-in'); }
      return el;
    });
    heads = Array.from({ length: 2 * n }, () => h('div', { class: 'kp-head' }, h('b', {}), h('small', {})));
    // rows are 0..n-1 and columns n..2n-1, printed round the top and left
    grid.replaceChildren(h('div', { class: 'kp-corner' }), ...heads.slice(n), ...Array.from({ length: n }, (_, r) => [heads[r], ...cells.slice(r * n, r * n + n)]).flat());
    board.fit(); paintCells(); sh.paint();
  }
  function paintCells() {
    const { n } = G, now = totalsOf(n, G.nums, i => G.cells[i] !== OUT);
    cells.forEach((el, i) => {
      const v = G.cells[i];
      if (el.dataset.v !== String(v)) { el.dataset.v = v; el.lastChild.innerHTML = v === OUT ? CROSS : v === KEEP ? RING : ''; }
      el.setAttribute('aria-label', `${spot(i, n)}, ${G.nums[i]}${['', ', crossed out', ', circled'][v]}`);
    });
    const right = new Set();
    heads.forEach((el, k) => {
      const over = now[k] - G.totals[k];
      if (!over) right.add(k);
      el.classList.toggle('is-right', !over); el.classList.toggle('is-under', over < 0);
      el.firstChild.textContent = G.totals[k];
      el.lastChild.textContent = !setting('keepersCount') ? '' : over ? (over > 0 ? '-' : '+') + Math.abs(over) : '';
      el.setAttribute('aria-label', `${k < n ? 'Row' : 'Column'} total ${G.totals[k]}, now ${now[k]}`);
    });
    const fresh = [...right].filter(k => !wasRight.has(k));
    wasRight = right;
    note.say(G.state === 'won' || right.size === 2 * n ? 'It all adds up' : [...heads.keys()].some(k => now[k] < G.totals[k]) ? 'A line has lost too much' : 'Make every line fit its total');
    return fresh;
  }
  function after() {
    const lines = paintCells();
    if (lines.length) { sfx.score(Math.min(10, wasRight.size - 1)); haptic(12); lines.forEach(k => replay(heads[k], 'is-pop')); }
    if (solved(G)) return win();
    sh.paint(); sh.save();
  }
  const hand = strokes(grid, {
    down(i) { if (!sh.live()) return false; drag = { i, on: false, v: 0 }; },
    // dragging carries the first square's new mark to the rest
    over(i) {
      if (!drag.on) { drag.on = true; sh.mark(); drag.v = G.cells[drag.i] === OPEN ? OUT : OPEN; G.cells[drag.i] = drag.v; }
      if (G.cells[i] !== KEEP && G.cells[i] !== drag.v) { G.cells[i] = drag.v; sfx.pencil(); }
      paintCells();
    },
    up() {
      if (drag.on) return after();
      sh.mark();
      const v = G.cells[drag.i] = (G.cells[drag.i] + 1) % 3;
      if (v === OPEN) sfx.undo(); else if (v === OUT) sfx.pencil(); else sfx.ink();
      replay(cells[drag.i], 'is-pop'); after();
    },
  });
  function hint() {
    const wrong = G.cells.findIndex((v, i) => v && v !== G.ans[i]);
    sh.mark();
    if (wrong >= 0) {
      const v = G.cells[wrong];
      G.cells[wrong] = OPEN; after(); replay(cells[wrong], 'is-hint');
      note.say(v === OUT ? 'That one is a keeper' : 'That one has to go');
      return;
    }
    // the line that's easiest to weigh up, and one thing it proves
    const { found } = reason(G, G.cells, { one: true });
    if (!found) return false;
    const x = Math.max(found.sure.indexOf(OUT), 0) || found.sure.findIndex(Boolean), i = found.at[x], v = found.sure[x];
    G.cells[i] = v;
    line(found.k, G.n).forEach(j => replay(cells[j], 'is-why')); replay(cells[i], 'is-hint');
    after();
    if (sh.live()) note.say(`This ${found.k < G.n ? 'row' : 'column'} can’t make ${G.totals[found.k]} ${v === OUT ? 'with' : 'without'} that ${G.nums[i]}`);
  }
  function win() {
    if (G.level === 'hard' && !G.hintsUsed) noteFeat('keepers.unaided', 1);
    sh.win({ title: 'It all adds up.', stamp: 'Good keeping', fewest: G.hintsUsed, countName: G.hintsUsed === 1 ? 'hint' : 'hints', delay: 800 });
    G.cells = G.cells.map(v => v === OUT ? OUT : KEEP);
    paintCells(); frame.classList.add('is-won'); haptic([14, 60, 30]);
  }

  const unhear = onSetting((k) => { if (k === 'keepersCount') paintCells(); });
  const board = fitBoard(field, frame, () => [G.n + 1, G.n + 1], { max: 78 });
  build(G.state === 'ready');
  return () => { hand.stop(); unhear(); board.stop(); sh.dispose(); };
}
