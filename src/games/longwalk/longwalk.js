// Long Walk: a fox wants to step on every square once. Rules are in rules.js.
import { h } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { fmtTime } from '../../core/store.js';
import { gameShell, loadGame, replay } from '../../core/shell.js';
import { fitBoard, strokes, noteLine } from '../../core/puzzle.js';
import { rowOf, colOf, spot, sides } from '../../core/squares.js';
import { critterName } from '../../core/critters.js';
import { animalSVG } from '../../core/cardbacks.js';
import { noteFeat } from '../../core/achievements.js';
import { LEVELS, newWood, advice } from './rules.js';

const HINTS = { easy: null, medium: 6, hard: 5 };
const BUSH = '<svg viewBox="-2 -1 65 62" aria-hidden="true"><path class="g" d="M30 8Q37 1 43 9 53 8 52 18 61 24 54 32 58 43 47 45 43 56 33 51 25 58 19 50 7 50 9 39 0 33 7 25 4 13 15 13 21 2 30 8z"/><path class="d" d="M20 25q1-6 7-6-1 6-7 6zM35 21q5-3 9 1-6 3-9-1zM15 37q5-3 9 1-6 3-9-1zM32 42q1-6 7-6-1 6-7 6z"/><g class="r"><circle cx="31" cy="30" r="3.4"/><circle cx="46" cy="33" r="3"/><circle cx="24" cy="46" r="3"/></g></svg>';
const PAW = '<svg viewBox="0 0 24 24" aria-hidden="true"><ellipse cx="12" cy="16" rx="5" ry="4.2"/><circle cx="5.5" cy="10.5" r="2.2"/><circle cx="10" cy="6.8" r="2.3"/><circle cx="14.8" cy="6.8" r="2.3"/><circle cx="19" cy="10.5" r="2.2"/></svg>';

const INTRO = [
  { art: `<div class="intro-row lw-mini"><i class="on">${PAW}</i><i class="on">${PAW}</i><i>${animalSVG('fox')}</i></div>`, text: 'Drag to walk from square to square. Step on every one of them.' },
  { art: `<div class="intro-row lw-mini"><i>${BUSH}</i><i class="on">${PAW}</i><i>${BUSH}</i></div>`, text: 'No going through bushes, and no square twice. Drag back, or tap an earlier square, to retrace your steps.' },
];

const usable = (g) => Array.isArray(g.open) && Array.isArray(g.path) && g.path.length > 0;
function fresh(level) { const w = newWood(level); return { level, ...w, path: [w.ans[0]], time: 0, state: 'ready', hintsUsed: 0, undosUsed: 0 }; }

export function mount(root, { exit }) {
  let G = loadGame('longwalk', usable, fresh);
  let cells = [], marked = false;

  const trail = h('div', { class: 'lw-trail' });
  const walker = h('div', { class: 'lw-walker', 'aria-hidden': 'true' });
  const grid = h('div', { class: 'pz-grid lw-grid' });
  const frame = h('div', { class: 'pz-frame lw-frame' }, grid, trail, walker);
  const note = noteLine();
  const field = h('div', { class: 'pz-field' }, note.el, frame);

  const sh = gameShell(root, {
    id: 'longwalk', title: 'Long Walk', noun: 'wood', levels: LEVELS, exit, field,
    game: () => G, fresh: (lv) => { G = fresh(lv); },
    hints: HINTS, onHint: hint, intro: INTRO,
    extra: [{ id: 'reset', icon: 'redeal', label: 'Reset', onClick: reset }],
    snap: () => ({ path: G.path }),
    restore: (s) => { G.path = s.path; paintPath(); },
    stats: () => [['time', fmtTime(G.time)], ['steps', `${G.path.length}/${total()}`]],
    onNew: () => build(true),
    onPaint: () => { if (sh?.play) sh.play.btns.reset.disabled = !sh.live() || G.path.length < 2; },
  });
  const total = () => G.open.reduce((a, b) => a + b, 0);

  function build(entrance = false) {
    const { cols } = G;
    frame.classList.remove('is-won');
    grid.style.setProperty('--n', cols);
    cells = G.open.map((o, i) => {
      const el = o ? h('button', { class: 'pz-cell lw-cell', 'data-i': i, 'aria-label': spot(i, cols) })
        : h('div', { class: 'lw-bush', html: BUSH });
      if (entrance) { el.style.animationDelay = (rowOf(i, cols) + colOf(i, cols)) * 14 + 'ms'; el.classList.add('is-in'); }
      return el;
    });
    grid.replaceChildren(...cells);
    walker.innerHTML = animalSVG(critterName());
    board.fit(); paintPath(); sh.paint();
  }
  function paintPath() {
    const { cols, rows, path } = G, on = new Set(path);
    cells.forEach((el, i) => el.classList.toggle('is-on', on.has(i)));
    trail.innerHTML = `<svg viewBox="0 0 ${cols} ${rows}" aria-hidden="true"><path d="M${path.map(i => `${colOf(i, cols) + .5} ${rowOf(i, cols) + .5}`).join('L')}"/></svg>`;
    const at = path.at(-1);
    walker.style.transform = `translate(calc(var(--s) * ${colOf(at, cols)}), calc(var(--s) * ${rowOf(at, cols)}))`;
    const left = total() - path.length, stuck = left && !sides(at, cols, rows).some(j => G.open[j] && !on.has(j));
    note.say(!left ? 'Every square walked' : stuck ? `Stuck with ${left} to go. Retrace your steps` : `${left} squares to go`);
  }
  const change = (path) => { if (!marked) { sh.mark(); marked = true; } G.path = path; };
  // step on towards j along a straight line, or go back to it
  function walk(j) {
    const { cols, rows } = G;
    let went = 0;
    const back = G.path.indexOf(j);
    if (back >= 0) { if (back < G.path.length - 1) { change(G.path.slice(0, back + 1)); went = -1; } return went; }
    for (let guard = cols + rows; guard--;) {
      const tip = G.path.at(-1), dr = rowOf(j, cols) - rowOf(tip, cols), dc = colOf(j, cols) - colOf(tip, cols);
      if (!dr && !dc) break;
      const tries = [...(dc ? [tip + Math.sign(dc)] : []), ...(dr ? [tip + cols * Math.sign(dr)] : [])];
      if (Math.abs(dr) > Math.abs(dc)) tries.reverse();
      const to = tries.find(t => G.open[t] && !G.path.includes(t));
      if (to == null) break;
      change([...G.path, to]); went = 1;
    }
    return went;
  }
  function move(i) {
    const went = walk(i);
    if (!went) return false;
    if (went > 0) sfx.stamp(G.path.length); else sfx.pencil();
    paintPath();
    if (G.path.length === total()) win();
    return true;
  }
  const hand = strokes(grid, {
    down(i) { if (!sh.live()) return false; marked = false; if (i !== G.path.at(-1) && !move(i)) { sfx.nope(); replay(walker, 'is-shake'); } },
    over(i) { if (sh.live()) move(i); },
    up() { if (marked && sh.live()) { sh.paint(); sh.save(); } },
  });
  function win() {
    if (G.level === 'hard' && !G.hintsUsed) noteFeat('longwalk.unaided', 1);
    sh.win({ title: 'Lovely walk.', stamp: 'Every square', fewest: G.hintsUsed, countName: G.hintsUsed === 1 ? 'hint' : 'hints', delay: 900 });
    frame.classList.add('is-won'); haptic([14, 60, 30]);
    G.path.forEach((i, k) => { cells[i].style.setProperty('--d', k * 14 + 'ms'); });
    replay(walker, 'is-hop');
  }
  function reset() { if (!sh.live() || G.path.length < 2) return; sh.mark(); G.path = G.path.slice(0, 1); sfx.shuffle(); paintPath(); sh.paint(); sh.save(); }
  function hint() {
    const a = advice(G, G.path), back = G.path.length - a.keep;
    sh.mark();
    G.path = [...G.path.slice(0, a.keep), a.next];
    paintPath(); replay(cells[a.next], 'is-hint');
    if (G.path.length === total()) win();
    else if (back) note.say(`Went back ${back} ${back === 1 ? 'step' : 'steps'}, to where it could still be done`);
  }

  const board = fitBoard(field, frame, () => [G.cols, G.rows]);
  build(G.state === 'ready');
  return () => { hand.stop(); board.stop(); sh.dispose(); };
}
