// Strike Ten: strike out pairs of digits until none are left. Rules and the
// board maker are in rules.js.
import { h, modal, hintsLeft, paintHint, toast } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { fmtTime } from '../../core/store.js';
import { gameShell, loadGame, replay } from '../../core/shell.js';
import { noteLine } from '../../core/puzzle.js';
import { spot } from '../../core/squares.js';
import { noteFeat } from '../../core/achievements.js';
import { W, LEVELS, newBoard, pairs, canStrike, strike, emptyRows, tidy, addMore, left, bestPair, fits } from './rules.js';

const HINTS = { easy: null, medium: 8, hard: 6 };
const calm = matchMedia('(prefers-reduced-motion: reduce)');

const row = (cells) => `<div class="tn-mini">${cells.map(([v, s]) => `<i class="${s || ''}">${v}</i>`).join('')}</div>`;
const INTRO = [
  { art: row([[7, 'on'], [3, 'on'], [1], [8], [4], [6], [2], [4, 'on'], [4, 'on']].slice(0, 3).concat([[5], [4, 'on'], [2], [9], [6], [4, 'on']])), text: 'Tap two digits that match, or that add up to ten: along a row, down a column or on a diagonal.' },
  { art: row([[8, 'on'], [3, 'out'], [2, 'on'], [6], [1, 'out'], [5, 'on'], [5, 'on'], [9], [7]]), text: 'Struck digits don’t get in the way, and the end of a row carries on into the next.' },
  { art: '<div class="tn-plus">+</div>', text: 'Stuck? More writes out everything that’s left again. You only get a few.' },
];

const usable = (g) => Array.isArray(g.cells) && g.cells.length > 0;
const fresh = (level) => ({ level, cells: newBoard(level), added: 0, run: 0, time: 0, state: 'ready', hintsUsed: 0, undosUsed: 0 });

export function mount(root, { exit }) {
  let G = loadGame('tens', usable, fresh);
  let els = [], sel = -1, busy = false, timer = null;

  const grid = h('div', { class: 'tn-grid' });
  const sheet = h('div', { class: 'tn-sheet' }, grid);
  const note = noteLine();
  const field = h('div', { class: 'pz-field tn-field' }, note.el, sheet);

  const sh = gameShell(root, {
    id: 'tens', title: 'Strike Ten', noun: 'board', levels: LEVELS, exit, field,
    game: () => G, fresh: (lv) => { G = fresh(lv); },
    hints: HINTS, onHint: hint, intro: INTRO,
    extra: [{ id: 'more', icon: 'plus', label: 'More', onClick: more }],
    snap: () => ({ cells: G.cells, added: G.added, run: G.run }),
    restore: (s) => { Object.assign(G, s); build(); },
    busy: () => busy,
    stats: () => [['time', fmtTime(G.time)], ['left', left(G.cells)], ['pairs', pairs(G.cells).length]],
    onNew: () => build(true),
    onPaint: () => {
      if (!sh?.play) return;
      const b = sh.play.btns.more, n = hintsLeft(LEVELS[G.level].adds, G.added);
      paintHint(b, n); b.title = `More: ${n} left`; b.disabled = !sh.live();
    },
  });

  function build(entrance = false) {
    clearTimeout(timer); busy = false; sel = -1;
    els = G.cells.map((v, i) => {
      const el = h('button', { class: 'pz-cell tn-cell' + (v < 0 ? ' is-out' : ''), 'data-i': i, 'aria-label': `${spot(i, W)}, ${Math.abs(v)}${v < 0 ? ', struck out' : ''}` }, String(Math.abs(v)));
      if (entrance) { el.style.animationDelay = (Math.floor(i / W) * 30 + i % W * 12) + 'ms'; el.classList.add('is-in'); }
      return el;
    });
    grid.replaceChildren(...els);
    say(); sh?.paint();
  }
  function say() {
    const p = pairs(G.cells).length, n = LEVELS[G.level].adds - G.added;
    note.say(!left(G.cells) ? 'All struck out' : p ? 'Same digits, or two that make ten' : n > 0 ? 'No pairs left. Tap More to write the rest out again' : 'No pairs left');
  }
  function choose(i) {
    els[sel]?.classList.remove('is-on');
    sel = i;
    els[i]?.classList.add('is-on');
  }
  function tap(i) {
    if (!sh.live() || busy || G.cells[i] < 0) return;
    if (sel === i) { choose(-1); sfx.undo(); return; }
    if (sel < 0) { choose(i); sfx.pick(); return; }
    if (canStrike(G.cells, sel, i)) return take(sel, i);
    // a pair that would fit, but something is in the way
    if (fits(G.cells[sel], G.cells[i])) { sfx.nope(); replay(els[i], 'is-shake'); replay(els[sel], 'is-shake'); choose(-1); note.say('Something’s in the way'); return; }
    choose(i); sfx.pick();
  }
  // a line struck through from one digit to the other
  function slash(a, b) {
    const p = (i) => { const e = els[i]; return [e.offsetLeft + e.offsetWidth / 2, e.offsetTop + e.offsetHeight / 2]; };
    const [x1, y1] = p(a), [x2, y2] = p(b);
    const same = Math.floor(a / W) === Math.floor(b / W) || x1 === x2 || Math.abs(x2 - x1) === Math.abs(y2 - y1);
    if (!same || calm.matches) return;
    const s = h('div', { class: 'tn-slash', html: `<svg><path pathLength="1" d="M${x1} ${y1}L${x2} ${y2}"/></svg>` });
    grid.append(s); setTimeout(() => s.remove(), 420);
  }
  function take(a, b) {
    sh.mark(); choose(-1);
    G.run++;
    G.cells = strike(G.cells, a, b);
    for (const i of [a, b]) { els[i].classList.add('is-out'); els[i].setAttribute('aria-label', `${spot(i, W)}, struck out`); replay(els[i], 'is-hit'); }
    slash(Math.min(a, b), Math.max(a, b));
    sfx.match(Math.min(G.run - 1, 14)); haptic(12);
    const gone = emptyRows(G.cells);
    if (gone.length) {
      busy = true;
      gone.forEach(r => els.slice(r * W, r * W + W).forEach((e, c) => { e.style.setProperty('--d', c * 22 + 'ms'); e.classList.add('is-gone'); }));
      setTimeout(() => { if (!sh.closed()) { sfx.combo(Math.min(5, gone.length)); haptic(25); } }, 140);
      // the save already has the row gone; the screen catches up
      G.cells = tidy(G.cells);
      timer = setTimeout(() => { build(); check(); }, calm.matches ? 60 : 420);
    } else say();
    if (!left(G.cells)) return win();
    sh.paint(); sh.save();
    if (!gone.length) check();
  }
  function more() {
    if (!sh.live() || busy) return;
    if (G.added >= LEVELS[G.level].adds) { sfx.nope(); toast(`No more on ${LEVELS[G.level].label}`); return; }
    sh.mark();
    const from = G.cells.length;
    G.cells = addMore(G.cells); G.added++; G.run = 0;
    build();
    els.slice(from).forEach((e, k) => { e.style.animationDelay = Math.min(k * 14, 500) + 'ms'; e.classList.add('is-in'); });
    sfx.tiles(); sh.save();
    els[from]?.scrollIntoView({ block: 'nearest', behavior: calm.matches ? 'auto' : 'smooth' });
    check();
  }
  // nothing left to strike and nothing left to add
  function check() {
    if (!sh.live() || !left(G.cells) || pairs(G.cells).length || G.added < LEVELS[G.level].adds) return;
    setTimeout(() => {
      if (sh.closed() || !sh.live() || pairs(G.cells).length) return;
      modal({ owner: root, stamp: 'Stuck', title: `${left(G.cells)} digits left`, body: 'There are no pairs left to strike. Take a few moves back, or start again.', buttons: [
        { label: 'Take one back', kind: 'btn--teal', dismiss: true, onClick: () => sh.play.btns.undo.click() },
        { label: 'Give up', kind: 'btn--tomato', onClick: () => sh.lose({ title: 'So close.', body: `${left(G.cells)} digits were left.`, delay: 0 }) }] });
    }, 500);
  }
  function hint() {
    choose(-1);
    const b = bestPair(G.cells);
    if (!b) { if (G.added >= LEVELS[G.level].adds) return false; replay(sh.play.btns.more, 'pop'); note.say('No pairs left. Tap More to write the rest out again'); return false; }
    for (const i of [b.a, b.b]) replay(els[i], 'is-hint');
    els[b.a].scrollIntoView({ block: 'nearest' });
  }
  function win() {
    if (!G.added) noteFeat('tens.clean', 1);
    sh.win({ title: 'Clean sheet.', stamp: 'All struck', fewest: G.added, countName: G.added === 1 ? 'extra' : 'extras', delay: 700 });
    haptic([14, 60, 30]);
  }

  grid.addEventListener('click', (e) => { const c = e.target.closest('.tn-cell'); if (c) tap(+c.dataset.i); });
  // squares as big as nine across allows, in whole pixels
  const ro = new ResizeObserver(() => sheet.style.setProperty('--s', Math.floor(Math.min((field.clientWidth - 34) / W, 58)) + 'px'));
  ro.observe(field);
  build(G.state === 'ready'); check();
  return () => { clearTimeout(timer); ro.disconnect(); sh.dispose(); };
}
