// Plots: split a garden into beds, one number to a bed. Rules and the garden
// maker are in rules.js.
import { h } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { fmtTime } from '../../core/store.js';
import { gameShell, loadGame, replay } from '../../core/shell.js';
import { fitBoard, strokes, noteLine } from '../../core/puzzle.js';
import { rowOf, colOf, spot } from '../../core/squares.js';
import { noteFeat } from '../../core/achievements.js';
import { LEVELS, newGarden, area, holds, meets, same, squares, right, choices, cluesIn } from './rules.js';

const HINTS = { easy: null, medium: 5, hard: 4 };
// what grows once a bed is right: carrot, tulip, sprout, cabbage, sunflower
const CROPS = [
  '<path class="g" d="M12 9q-5-1-5-6 5 1 5 6 0-5 5-6 0 5-5 6"/><path class="a" d="M8 9.500h8q0 7-4 12-4-5-4-12z"/>',
  '<path class="s" d="M12 21v-9M12 19q-5 0-5-5 5 0 5 5"/><path class="b" d="M7 3l2.5 2.500L12 2.500l2.5 3L17 3v5q0 4.5-5 4.500T7 8z"/>',
  '<path class="s" d="M12 21v-9"/><path class="g" d="M12 13q-8 1-8-7 8-1 8 7 0-8 8-8 0 8-8 8z"/>',
  '<circle class="g" cx="12" cy="13" r="8"/><path class="l" d="M12 21V9M12 15q-4 0-6-4M12 15q4 0 6-4M12 10q-2-1-3-3M12 10q2-1 3-3"/>',
  '<path class="s" d="M12 22v-9"/><path class="c" d="M12 1l2 3 3.5-1 .5 3.5 3 1.5-2 3 1 3.5-3.5.5L15 18l-3-2-3 2-1.5-3L4 14.5 5 11 3 8l3-1.500L6.5 3 10 4z"/><circle class="k" cx="12" cy="9.5" r="3.5"/>',
];
const crop = (k) => `<svg viewBox="0 0 24 24" aria-hidden="true">${CROPS[k % CROPS.length]}</svg>`;

const mini = (cells) => `<div class="pl-mini">${cells.map(([f, t]) => `<i class="${f == null ? '' : 'pz-f' + f}">${t || ''}</i>`).join('')}</div>`;
const INTRO = [
  { art: mini([[0, '3'], [0], [0], [1], [2, '4'], [2], [1, '2'], [3], [2], [2], [3, '2'], [3]].map(([f, t], i) => [[0, 0, 0, 1, 2, 2, 4, 1, 2, 2, 4, 1][i], [3, 0, 0, 0, 0, 0, 2, 3, 0, 4, 0, 0][i]])), text: 'Split the garden into rectangular beds. Each bed holds one number and covers that many squares.' },
  { art: '<div class="pl-drag"><b>4</b><svg viewBox="0 0 24 24"><path d="M5 5l13 13M18 10v8h-8"/></svg></div>', text: 'Drag from one corner of a bed to the other. Tap a bed to dig it up.' },
];

const usable = (g) => Array.isArray(g.clues) && Array.isArray(g.beds);
const fresh = (level) => ({ level, ...newGarden(level), beds: [], time: 0, state: 'ready', hintsUsed: 0, undosUsed: 0 });

export function mount(root, { exit }) {
  let G = loadGame('plots', usable, fresh);
  let cells = [], from = null, to = null, corner = null;

  const layer = h('div', { class: 'pl-beds' });
  const ghost = h('div', { class: 'pl-ghost', hidden: true });
  const grid = h('div', { class: 'pz-grid pl-grid' });
  const frame = h('div', { class: 'pz-frame pl-frame' }, layer, ghost, grid);
  const note = noteLine();
  const field = h('div', { class: 'pz-field' }, note.el, frame);

  const sh = gameShell(root, {
    id: 'plots', title: 'Plots', noun: 'garden', levels: LEVELS, exit, field,
    game: () => G, fresh: (lv) => { G = fresh(lv); },
    hints: HINTS, onHint: hint, intro: INTRO,
    snap: () => ({ beds: G.beds.slice() }),
    restore: (s) => { G.beds = s.beds.slice(); setCorner(null); paintBeds(); },
    stats: () => [['time', fmtTime(G.time)], ['beds', `${G.beds.filter(good).length}/${G.clues.length}`]],
    onNew: () => build(true),
  });
  const good = (b) => right(b, G.clues, G.n);

  function build(entrance = false) {
    const { n } = G, clue = new Map(G.clues);
    frame.classList.remove('is-won'); corner = null; ghost.hidden = true;
    grid.style.setProperty('--n', n);
    cells = Array.from({ length: n * n }, (_, i) => {
      const el = h('button', { class: 'pz-cell pl-cell', 'data-i': i, 'aria-label': spot(i, n) + (clue.has(i) ? ', ' + clue.get(i) : '') });
      if (clue.has(i)) el.append(h('b', { class: 'pl-num' }, String(clue.get(i))));
      if (entrance) { el.style.animationDelay = (rowOf(i, n) + colOf(i, n)) * 14 + 'ms'; el.classList.add('is-in'); }
      return el;
    });
    grid.replaceChildren(...cells);
    layer.replaceChildren();
    board.fit(); paintBeds(); sh.paint();
  }
  const place = (el, b) => { el.style.cssText = `left:calc(var(--s)*${b.c});top:calc(var(--s)*${b.r});width:calc(var(--s)*${b.w});height:calc(var(--s)*${b.t});--w:${b.w}`; };
  // a bed's colour goes with its number, so it doesn't change as others come and go
  const inkOf = (b) => { const k = G.clues.findIndex(([i]) => holds(b, i, G.n)); return (k < 0 ? 5 : k) % 10; };
  function paintBeds(fresh = null) {
    const clue = new Set(G.clues.map(c => c[0]));
    layer.replaceChildren(...G.beds.map(b => {
      const ok = good(b), k = inkOf(b);
      const el = h('div', { class: `pl-bed pz-f${k}` + (ok ? ' is-right' : ''), html: ok ? squares(b, G.n).map(i => `<i>${clue.has(i) ? '' : crop(k)}</i>`).join('') : '' });
      place(el, b);
      if (fresh && same(b, fresh)) el.classList.add('is-new');
      return el;
    }));
    const left = G.n * G.n - G.beds.reduce((s, b) => s + area(b), 0);
    if (!ghost.hidden) return;
    note.say(G.state === 'won' ? 'Everything’s planted' : left ? `${left} squares to plant` : 'Some beds aren’t right yet');
  }
  const between = (a, b) => {
    const n = G.n, r = Math.min(rowOf(a, n), rowOf(b, n)), c = Math.min(colOf(a, n), colOf(b, n));
    return { r, c, w: Math.abs(colOf(a, n) - colOf(b, n)) + 1, t: Math.abs(rowOf(a, n) - rowOf(b, n)) + 1 };
  };
  function sketch(a, b) {
    const bed = between(a, b), k = cluesIn(bed, G.clues, G.n);
    ghost.hidden = false; place(ghost, bed);
    ghost.classList.toggle('is-right', k.length === 1 && k[0][1] === area(bed));
    note.say(`${bed.w} × ${bed.t} = ${area(bed)}`);
  }
  function setCorner(i) {
    if (corner != null) cells[corner]?.classList.remove('is-corner');
    corner = i; ghost.hidden = true;
    if (i != null) { cells[i].classList.add('is-corner'); note.say('Now the opposite corner'); }
  }

  const hand = strokes(grid, {
    down(i) { if (!sh.live()) return false; from = to = i; },
    over(i) { if (corner != null) setCorner(null); to = i; sfx.pencil(); sketch(from, to); },
    up(moved, i) {
      ghost.hidden = true;
      if (moved && from !== to) return plant(between(from, to));
      if (moved) return paintBeds();
      // a tap: dig a bed up, or pick two corners one after the other
      if (corner != null && corner !== i) { const c = corner; setCorner(null); return plant(between(c, i)); }
      if (corner === i) { setCorner(null); return paintBeds(); }
      const old = G.beds.find(b => holds(b, i, G.n));
      if (old) { sh.mark(); G.beds = G.beds.filter(b => b !== old); sfx.undo(); paintBeds(); sh.paint(); sh.save(); }
      else { sfx.pick(); setCorner(i); }
    },
    cancel() { ghost.hidden = true; paintBeds(); },
  });
  function plant(bed) {
    sh.mark();
    G.beds = [...G.beds.filter(b => !meets(b, bed)), bed];
    const ok = good(bed);
    paintBeds(bed);
    if (ok) { sfx.score(Math.min(10, G.beds.filter(good).length - 1)); haptic(14); } else sfx.place();
    if (G.beds.length === G.clues.length && G.beds.every(good) && G.beds.reduce((s, b) => s + area(b), 0) === G.n * G.n) return win();
    sh.paint(); sh.save();
  }
  function win() {
    if (G.level === 'hard' && !G.hintsUsed) noteFeat('plots.unaided', 1);
    sh.win({ title: 'Green fingers.', stamp: 'All planted', fewest: G.hintsUsed, countName: G.hintsUsed === 1 ? 'hint' : 'hints', delay: 900 });
    paintBeds(); frame.classList.add('is-won'); haptic([14, 60, 30]);
    [...layer.children].forEach((el, k) => { el.style.setProperty('--d', k * 35 + 'ms'); });
  }
  function hint() {
    setCorner(null);
    const wrong = G.beds.find(b => !G.ans.some(a => same(a, b)));
    sh.mark();
    if (wrong) {
      G.beds = G.beds.filter(b => b !== wrong); paintBeds();
      note.say('That bed was in the wrong place');
      return;
    }
    // the number with the fewest beds left to choose from
    const free = (b) => !G.beds.some(o => meets(o, b));
    const k = G.ans.map((a, x) => x).filter(x => free(G.ans[x])).map(x => [choices(G.clues[x], G.clues, G.n).filter(free).length, x]).sort((a, b) => a[0] - b[0])[0];
    plant(G.ans[k[1]]);
    replay(cells[G.clues[k[1]][0]], 'is-hint');
    if (k[0] === 1 && sh.live()) note.say('Only one bed could fit that number');
  }

  const board = fitBoard(field, frame, () => [G.n, G.n]);
  build(G.state === 'ready');
  return () => { hand.stop(); board.stop(); sh.dispose(); };
}
