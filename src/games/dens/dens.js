// Dens: find where the foxes sleep. One to a row, one to a column, one to a
// patch, and never two side by side. Rules and the wood maker are in rules.js.
import { h, toast } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { fmtTime } from '../../core/store.js';
import { setting, onSetting } from '../../core/settings.js';
import { gameShell, loadGame, replay } from '../../core/shell.js';
import { animalSVG } from '../../core/cardbacks.js';
import { noteFeat } from '../../core/achievements.js';
import { LEVELS, newWood, shuts, clashes, reason } from './rules.js';

const HINTS = { easy: null, medium: 4, hard: 3 };
const NONE = 0, MARK = 1, FOX = 2;
const PAW = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M7 7l10 10M17 7L7 17"/></svg>';

const usable = (g) => Array.isArray(g.patch) && Array.isArray(g.cells);
function fresh(level) {
  const { n, patch, ans } = newWood(level);
  return { level, n, patch, ans, cells: Array(n * n).fill(NONE), time: 0, state: 'ready', hintsUsed: 0, undosUsed: 0 };
}

const den = (cells) => `<div class="dn-mini">${cells.map(([p, v]) => `<i class="dn-p${p}">${v === FOX ? animalSVG('fox') : v ? PAW : ''}</i>`).join('')}</div>`;
const INTRO = [
  { art: den([[0, 1], [0, 2], [3, 1], [3, 1], [0, 1], [4, 1], [4, 1], [3], [1], [1, 1], [4], [3]]), text: 'One fox sleeps in every row, every column and every coloured patch.' },
  { art: den([[0, 1], [0, 1], [0, 1], [3], [0, 1], [4, 2], [4, 1], [3, 1], [1, 1], [1, 1], [4, 1], [3]]), text: 'Foxes never sleep side by side, not even corner to corner.' },
  { art: '<div class="intro-row dn-taps"><i></i><b>1</b><i>' + PAW + '</i><b>2</b><i>' + animalSVG('fox') + '</i></div>', text: 'Tap once to cross a square out, twice for a fox. Drag to cross out a few.' },
];

export function mount(root, { exit }) {
  let G = loadGame('dens', usable, fresh);
  let cells = [], drag = null;

  const grid = h('div', { class: 'dn-grid' });
  const frame = h('div', { class: 'dn-frame' }, grid);
  const tally = h('div', { class: 'dn-tally', 'aria-label': 'Foxes found' });
  const field = h('div', { class: 'dn-field' }, tally, frame);

  const sh = gameShell(root, {
    id: 'dens', title: 'Dens', noun: 'wood', levels: LEVELS, exit, field,
    game: () => G, fresh: (lv) => { G = fresh(lv); },
    hints: HINTS, onHint: hint, intro: INTRO,
    snap: () => ({ cells: G.cells.slice() }),
    restore: (s) => { G.cells = s.cells.slice(); paintCells(); },
    stats: () => [['time', fmtTime(G.time)], ['foxes', `${foxes().length}/${G.n}`]],
    onNew: () => { build(true); },
  });
  const foxes = () => G.cells.map((v, i) => v === FOX ? i : -1).filter(i => i >= 0);

  // ---------- drawing ----------
  function build(entrance = false) {
    const { n, patch } = G;
    frame.classList.remove('is-won');
    grid.style.setProperty('--n', n);
    cells = patch.map((p, i) => {
      const r = Math.floor(i / n), c = i % n;
      // a heavy line wherever the patch changes
      const edge = [r && patch[i - n] !== p && 't', c < n - 1 && patch[i + 1] !== p && 'r', r < n - 1 && patch[i + n] !== p && 'b', c && patch[i - 1] !== p && 'l'].filter(Boolean);
      const el = h('button', { class: `dn-cell dn-p${p} ` + edge.map(e => 'e-' + e).join(' '), 'data-i': i, 'aria-label': `Row ${r + 1}, column ${c + 1}` }, h('span', { class: 'dn-in' }));
      if (entrance) { el.style.animationDelay = (r + c) * 16 + 'ms'; el.classList.add('is-in'); }
      // a keyboard or screen reader press has no pointer behind it
      el.addEventListener('click', (e) => { if (e.detail === 0) turn(i); });
      return el;
    });
    grid.replaceChildren(...cells);
    fit(); paintCells(); sh.paint();
  }
  function paintCells() {
    const f = foxes(), bad = clashes(G.patch, G.n, f);
    const shut = new Set(setting('densMarks') ? f.flatMap(i => shuts(G.patch, G.n, i)) : []);
    cells.forEach((el, i) => {
      const v = G.cells[i], was = el.dataset.v;
      el.classList.toggle('is-bad', bad.has(i));
      const show = v === FOX ? 'fox' : v === MARK ? 'mark' : shut.has(i) ? 'auto' : '';
      if (was === show) return;
      el.dataset.v = show;
      el.firstChild.innerHTML = show === 'fox' ? animalSVG('fox') : show ? PAW : '';
    });
    tally.replaceChildren(...Array.from({ length: G.n }, (_, k) => h('span', { class: k < f.length ? 'is-on' : '', html: animalSVG('fox') })));
    return { f, bad };
  }
  function fit() {
    const W = field.clientWidth - 30, H = field.clientHeight - tally.offsetHeight - 54;
    frame.style.setProperty('--s', Math.floor(Math.min(W / G.n, H / G.n, 74)) + 'px');
  }

  // ---------- moves ----------
  // a tap goes empty, cross, fox, empty; dragging paints crosses
  function turn(i) {
    if (!sh.live()) return;
    sh.mark();
    const v = G.cells[i] = (G.cells[i] + 1) % 3;
    if (v === MARK) sfx.pencil();
    else if (v === NONE) sfx.undo();
    after(v === FOX ? i : -1);
  }
  function after(placed = -1) {
    const { f, bad } = paintCells();
    if (placed >= 0) {
      if (bad.has(placed)) { sfx.nope(); haptic(25); bad.forEach(i => replay(cells[i], 'is-shake')); }
      else { sfx.score(f.length - 1); haptic(14); replay(cells[placed], 'is-pop'); }
    }
    if (f.length === G.n && !bad.size) return win();
    sh.paint(); sh.save();
  }
  function hint() {
    // first, anything that's wrong
    const wrong = G.cells.findIndex((v, i) => (v === FOX && !G.ans.includes(i)) || (v === MARK && G.ans.includes(i)));
    sh.mark();
    if (wrong >= 0) {
      const fox = G.cells[wrong] === FOX;
      G.cells[wrong] = NONE; after(); replay(cells[wrong], 'is-hint');
      toast(fox ? 'No fox lives there' : 'That one isn’t ruled out');
      return;
    }
    // then work forward to the next fox, crossing out whatever that takes
    const { steps } = reason(G.patch, G.n, foxes(), G.cells.map((v, i) => v === MARK ? i : -1).filter(i => i >= 0), { one: true });
    const last = steps.at(-1);
    if (last?.how === 'only') {
      steps.forEach(s => s.gone?.forEach(i => { if (!G.cells[i]) G.cells[i] = MARK; }));
      const [why] = last.why;
      G.cells[last.fox] = FOX;
      after(last.fox); replay(cells[last.fox], 'is-hint');
      why.cells.forEach(i => { if (i !== last.fox) replay(cells[i], 'is-why'); });
      if (sh.live()) toast(steps.length > 1 ? `With those crossed out, one square is left in this ${why.kind}` : `Only one square left in this ${why.kind}`, 3200);
      return;
    }
    // (woods saved before they all could be worked out) the fox with the fewest squares left to choose from
    const f = foxes(), shut = new Set(f.flatMap(i => shuts(G.patch, G.n, i)));
    const room = (p) => G.patch.filter((q, i) => q === p && !shut.has(i) && G.cells[i] !== MARK).length;
    const i = G.ans.filter(a => G.cells[a] !== FOX).sort((a, b) => room(G.patch[a]) - room(G.patch[b]))[0];
    G.cells[i] = FOX;
    after(i); replay(cells[i], 'is-hint');
  }
  function win() {
    if (G.level === 'hard' && !G.hintsUsed) noteFeat('dens.unaided', 1);
    sh.win({ title: 'All tucked in.', stamp: 'Found them', fewest: G.hintsUsed, countName: G.hintsUsed === 1 ? 'hint' : 'hints', delay: 900 });
    frame.classList.add('is-won');
    haptic([14, 60, 14, 60, 30]);
    G.ans.forEach((i, k) => setTimeout(() => { if (!sh.closed()) { replay(cells[i], 'is-pop'); sfx.score(k); } }, 80 + k * 60));
  }

  const at = (e) => { const el = document.elementFromPoint(e.clientX, e.clientY)?.closest?.('.dn-cell'); return el ? +el.dataset.i : -1; };
  grid.addEventListener('pointerdown', (e) => {
    const i = at(e); if (i < 0 || !sh.live() || drag) return;
    e.preventDefault();
    drag = { id: e.pointerId, from: i, moved: false, wipe: G.cells[i] === MARK };
    try { grid.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
  });
  grid.addEventListener('pointermove', (e) => {
    if (!drag || drag.id !== e.pointerId || !sh.live()) return;
    const i = at(e); if (i < 0 || (i === drag.from && !drag.moved)) return;
    // starting on a cross rubs crosses out instead
    if (!drag.moved) { drag.moved = true; sh.mark(); paintOne(drag.from); }
    paintOne(i);
  });
  function paintOne(i) {
    const want = drag.wipe ? NONE : MARK;
    if (G.cells[i] === FOX || G.cells[i] === want) return;
    G.cells[i] = want; sfx.pencil(); paintCells();
  }
  const lift = (e) => {
    if (!drag || drag.id !== e.pointerId) return;
    const d = drag; drag = null;
    if (d.moved) { sh.paint(); sh.save(); } else if (e.type === 'pointerup') turn(d.from);
  };
  grid.addEventListener('pointerup', lift);
  grid.addEventListener('pointercancel', lift);

  function onKey(e) {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -G.n, ArrowDown: G.n }[e.key];
    if (!step || document.querySelector('.modal-wrap')) return;
    e.preventDefault();
    const i = cells.indexOf(document.activeElement), to = i < 0 ? 0 : i + step;
    if (to < 0 || to >= cells.length || (i >= 0 && Math.abs(step) === 1 && Math.floor(i / G.n) !== Math.floor(to / G.n))) return;
    cells[to].focus();
  }
  document.addEventListener('keydown', onKey);
  const unhear = onSetting((k) => { if (k === 'densMarks') paintCells(); });

  const ro = new ResizeObserver(fit); ro.observe(field);
  build(G.state === 'ready');
  return () => { document.removeEventListener('keydown', onKey); unhear(); ro.disconnect(); sh.dispose(); };
}
