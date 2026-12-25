// Trails: join each pair of animals, and leave no square without a trail.
// Rules are in rules.js, the boards in boards.js.
import { h } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { fmtTime } from '../../core/store.js';
import { gameShell, loadGame, replay } from '../../core/shell.js';
import { fitBoard, strokes, noteLine } from '../../core/puzzle.js';
import { rowOf, colOf, spot } from '../../core/squares.js';
import { animalSVG } from '../../core/cardbacks.js';
import { noteFeat } from '../../core/achievements.js';
import { LEVELS, newBoard, joined, covered, solved, step } from './rules.js';

const HINTS = { easy: null, medium: 4, hard: 3 };
// every ink has its own animal, so nobody has to go by colour alone
const PAIRS = [['tomato', 'fox'], ['mustard', 'bunny'], ['teal', 'frog'], ['lilac', 'owl'], ['moss', 'deer'], ['rose', 'cat'], ['sky', 'penguin'], ['brown', 'bear'], ['ink-soft', 'raccoon']];

const INTRO = [
  { art: `<div class="tr-mini"><svg viewBox="0 0 90 60"><path d="M15 15h30v30h30"/></svg>${animalSVG('fox')}${animalSVG('fox')}</div>`, text: 'Drag from an animal to its twin to walk a trail between them.' },
  { art: `<div class="tr-mini is-two"><svg viewBox="0 0 90 60"><path d="M15 15h60"/><path class="b" d="M15 45h60"/></svg></div>`, text: 'Trails never cross, and every square needs a trail on it.' },
];

const usable = (g) => Array.isArray(g.ends) && Array.isArray(g.paths) && g.paths.length === g.ends.length;
function fresh(level) {
  const b = newBoard(level, PAIRS.length);
  return { level, ...b, paths: b.ends.map(() => []), time: 0, state: 'ready', hintsUsed: 0, undosUsed: 0 };
}

export function mount(root, { exit }) {
  let G = loadGame('trails', usable, fresh);
  let cells = [], active = -1, marked = false, before = 0;

  const lines = h('div', { class: 'tr-lines' });
  const grid = h('div', { class: 'pz-grid tr-grid' });
  const frame = h('div', { class: 'pz-frame tr-frame' }, lines, grid);
  const note = noteLine();
  const field = h('div', { class: 'pz-field' }, note.el, frame);

  const sh = gameShell(root, {
    id: 'trails', title: 'Trails', noun: 'board', levels: LEVELS, exit, field,
    game: () => G, fresh: (lv) => { G = fresh(lv); },
    hints: HINTS, onHint: hint, intro: INTRO,
    snap: () => ({ paths: G.paths }),
    restore: (s) => { G.paths = s.paths; active = -1; paintLines(); },
    stats: () => [['time', fmtTime(G.time)], ['pairs', `${done()}/${G.ends.length}`]],
    onNew: () => { active = -1; build(true); },
  });
  const done = () => G.paths.filter((p, k) => joined(p, G.ends[k])).length;
  const inkOf = (k) => `var(--${PAIRS[G.ink[k]][0]})`;

  function build(entrance = false) {
    const { n } = G, owner = new Map(G.ends.flatMap(([a, b], k) => [[a, k], [b, k]]));
    frame.classList.remove('is-won');
    grid.style.setProperty('--n', n);
    cells = Array.from({ length: n * n }, (_, i) => {
      const k = owner.get(i), who = k == null ? '' : PAIRS[G.ink[k]][1];
      const el = h('button', { class: 'pz-cell tr-cell' + (who ? ' is-end' : ''), 'data-i': i, 'aria-label': spot(i, n) + (who ? ', ' + who : '') });
      if (who) { el.style.setProperty('--c', inkOf(k)); el.append(h('span', { class: 'tr-who', html: animalSVG(who) })); }
      if (entrance && who) { el.style.animationDelay = k * 45 + 'ms'; el.classList.add('is-in'); }
      return el;
    });
    grid.replaceChildren(...cells);
    board.fit(); paintLines(); sh.paint();
  }
  function paintLines() {
    const n = G.n, on = new Map();
    G.paths.forEach((p, k) => p.length > 1 && p.forEach(i => on.set(i, k)));
    cells.forEach((el, i) => { const k = on.get(i); el.classList.toggle('is-on', k != null); if (!el.classList.contains('is-end')) el.style.setProperty('--c', k == null ? '' : inkOf(k)); });
    const pts = (p) => p.map(i => `${colOf(i, n) + .5} ${rowOf(i, n) + .5}`).join('L');
    lines.innerHTML = `<svg viewBox="0 0 ${n} ${n}" aria-hidden="true">${G.paths.map((p, k) => p.length > 1 ? `<path class="o" d="M${pts(p)}"/><path d="M${pts(p)}" style="stroke:${inkOf(k)}"/>` : '').join('')}</svg>`;
    const left = n * n - covered(G.paths);
    note.say(G.state === 'won' ? 'Everyone’s home' : done() === G.ends.length ? `All joined, but ${left} ${left === 1 ? 'square has' : 'squares have'} no trail` : `${left} squares without a trail`);
  }
  function change(paths) {
    if (!marked) { sh.mark(); marked = true; }
    G.paths = paths;
  }
  // walk the active trail towards square j, a step at a time
  function walk(j) {
    const n = G.n;
    let went = false;
    for (let guard = n * 2; guard--;) {
      const path = G.paths[active], tip = path.at(-1);
      if (tip === j) break;
      const back = path.indexOf(j);
      if (back >= 0) { change(step(G, active, path[path.length - 2] === j ? j : path[back]) || G.paths.map((p, x) => x === active ? p.slice(0, back + 1) : p)); went = true; break; }
      const dr = rowOf(j, n) - rowOf(tip, n), dc = colOf(j, n) - colOf(tip, n);
      const tries = [...(dc ? [tip + Math.sign(dc)] : []), ...(dr ? [tip + n * Math.sign(dr)] : [])];
      if (Math.abs(dr) > Math.abs(dc)) tries.reverse();
      const next = tries.filter(t => !path.includes(t)).map(t => step(G, active, t)).find(Boolean);
      if (!next) break;
      change(next); went = true;
      if (joined(G.paths[active], G.ends[active])) break;
    }
    return went;
  }
  const hand = strokes(grid, {
    down(i) {
      if (!sh.live()) return false;
      marked = false; before = done();
      const end = G.ends.findIndex(e => e.includes(i)), on = G.paths.findIndex(p => p.length > 1 && p.includes(i));
      // a tap in line with the trail you're on carries it on (for keyboards)
      if (active >= 0 && end !== active && on < 0 && G.paths[active].length && end < 0) {
        if (walk(i)) { sfx.pencil(); paintLines(); }
        return;
      }
      if (end >= 0) {
        if (end === active && G.paths[end].length && G.paths[end][0] !== i && walk(i)) { paintLines(); return; }
        active = end;
        if (G.paths[end].length > 1) change(G.paths.map((p, k) => k === end ? [i] : p)); else G.paths = G.paths.map((p, k) => k === end ? [i] : p);
        sfx.pick(); replay(cells[i], 'is-pop');
      } else if (on >= 0) {
        active = on;
        const p = G.paths[on], at = p.indexOf(i);
        if (at < p.length - 1) change(G.paths.map((q, k) => k === on ? q.slice(0, at + 1) : q));
        sfx.pick();
      } else { active = -1; return false; }
      paintLines();
    },
    over(i) {
      if (active < 0 || joined(G.paths[active], G.ends[active]) && !G.paths[active].includes(i)) return;
      const was = G.paths[active].length;
      if (!walk(i)) return;
      if (G.paths[active].length > was) sfx.stamp(G.paths[active].length); else sfx.pencil();
      paintLines();
    },
    up() { settle(); },
  });
  function settle() {
    const now = done();
    if (active >= 0 && joined(G.paths[active], G.ends[active])) {
      if (now > before || marked) { sfx.score(now - 1); haptic(14); G.ends[active].forEach(i => replay(cells[i], 'is-pop')); }
      active = -1;
    }
    if (solved(G)) return win();
    if (marked) { sh.paint(); sh.save(); }
  }
  function win() {
    if (G.level === 'hard' && !G.hintsUsed) noteFeat('trails.unaided', 1);
    sh.win({ title: 'All joined up.', stamp: 'Every square', fewest: G.hintsUsed, countName: G.hintsUsed === 1 ? 'hint' : 'hints', delay: 1000 });
    paintLines(); frame.classList.add('is-won'); haptic([14, 60, 30]);
    G.ends.forEach(([a, b], k) => setTimeout(() => { if (!sh.closed()) { replay(cells[a], 'is-pop'); replay(cells[b], 'is-pop'); sfx.score(k); } }, 80 + k * 80));
  }
  function hint() {
    // the shortest trail that isn't right yet
    const key = (p) => [p.join(), p.slice().reverse().join()];
    const k = G.ans.map((a, x) => x).filter(x => !key(G.ans[x]).includes(G.paths[x].join())).sort((a, b) => G.ans[a].length - G.ans[b].length)[0];
    if (k == null) return false;
    sh.mark(); active = -1;
    const on = new Set(G.ans[k]);
    G.paths = G.paths.map((p, x) => { if (x === k) return G.ans[k]; const at = p.findIndex(i => on.has(i)); return at < 0 ? p : p.slice(0, at); });
    paintLines(); G.ends[k].forEach(i => replay(cells[i], 'is-pop'));
    if (solved(G)) win(); else note.say(`That’s the way home for the ${PAIRS[G.ink[k]][1]}`);
  }

  const board = fitBoard(field, frame, () => [G.n, G.n]);
  build(G.state === 'ready');
  return () => { hand.stop(); board.stop(); sh.dispose(); };
}
