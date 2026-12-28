// Roly Poly: a hedgehog in a ball rolls round a maze and paints the floor.
// Rules and the maze maker are in rules.js.
import { h } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { fmtTime } from '../../core/store.js';
import { gameShell, loadGame, replay } from '../../core/shell.js';
import { fitBoard, noteLine } from '../../core/puzzle.js';
import { rowOf, colOf } from '../../core/squares.js';
import { animalSVG } from '../../core/cardbacks.js';
import { noteFeat } from '../../core/achievements.js';
import { LEVELS, newMaze, rollOut, plan } from './rules.js';

const HINTS = { easy: null, medium: 8, hard: 8 };
const INKS = ['tomato', 'mustard', 'lilac', 'rose'];
const calm = matchMedia('(prefers-reduced-motion: reduce)');
const BALL = `<svg viewBox="0 0 60 60" aria-hidden="true"><path class="q" d="M${Array.from({ length: 32 }, (_, k) => { const a = k * Math.PI / 16, r = k % 2 ? 21 : 28; return `${(30 + r * Math.cos(a)).toFixed(1)} ${(30 + r * Math.sin(a)).toFixed(1)}`; }).join('L')}z"/><path class="t" d="M20 24l5 4M31 17l1 6M41 25l-5 3M22 38l5-3M36 41l-3-5"/></svg>`;
const ARROW = '<svg viewBox="0 0 24 24"><path d="M5 12h13M12 5.500l6.500 6.500-6.500 6.500"/></svg>'.replace(/\.500/g, '.5');

const mini = (s) => `<div class="rp-mini">${[...s].map(c => `<i class="${{ '#': 'w', x: 'p', o: 'p', '.': '' }[c]}">${c === 'o' ? animalSVG('hedgehog') : ''}</i>`).join('')}</div>`;
const INTRO = [
  { art: mini('######xxxo#.######.#'), text: 'Swipe to roll. The hedgehog keeps going until it hits a wall, and paints the floor as it goes.' },
  { art: mini('xxxxxx###xx#.oxx###x'), text: 'Paint every square of the maze. You can always get back to a spot you missed.' },
];

const usable = (g) => Array.isArray(g.open) && Array.isArray(g.done) && g.done.length === g.open.length && g.open[g.at];
function fresh(level) {
  const m = newMaze(level), done = m.open.map((_, i) => i === m.start ? 1 : 0);
  return { level, ...m, ink: Math.floor(Math.random() * INKS.length), at: m.start, done, rolls: 0, time: 0, state: 'ready', hintsUsed: 0, undosUsed: 0 };
}

export function mount(root, { exit }) {
  let G = loadGame('roly', usable, fresh);
  let cells = [], busy = false, queue = null, timer = null, turn = 0;

  const floor = h('div', { class: 'rp-floor' });
  const ball = h('div', { class: 'rp-ball', html: `<div class="rp-roll">${BALL}</div><div class="rp-hog">${animalSVG('hedgehog')}</div>` });
  const arrow = h('div', { class: 'rp-arrow', hidden: true, html: ARROW });
  const frame = h('div', { class: 'pz-frame rp-frame', tabindex: '0', role: 'application', 'aria-label': 'Maze. Arrow keys roll the hedgehog.' }, floor, ball, arrow);
  const note = noteLine();
  const field = h('div', { class: 'pz-field rp-field' }, note.el, frame);

  const sh = gameShell(root, {
    id: 'roly', title: 'Roly Poly', noun: 'maze', levels: LEVELS, exit, field,
    game: () => G, fresh: (lv) => { G = fresh(lv); },
    hints: HINTS, onHint: hint, intro: INTRO,
    extra: [{ id: 'reset', icon: 'redeal', label: 'Reset', onClick: reset }],
    snap: () => ({ at: G.at, done: G.done, rolls: G.rolls }),
    restore: (s) => { Object.assign(G, s); still(); },
    stats: () => [['time', fmtTime(G.time)], ['rolls', G.rolls], ...(G.best ? [['best', G.best]] : [])],
    onNew: () => build(true),
    onPaint: () => { if (sh?.play) sh.play.btns.reset.disabled = !sh.live() || !G.rolls; },
  });
  const left = () => G.open.reduce((n, o, i) => n + (o && !G.done[i] ? 1 : 0), 0);

  function build(entrance = false) {
    const { cols } = G;
    frame.style.setProperty('--n', cols); frame.style.setProperty('--c', `var(--${INKS[G.ink]})`);
    cells = G.open.map((o, i) => {
      const el = h('i', { class: o ? 'rp-sq' : 'rp-wall', 'data-i': i });
      if (entrance && o) { el.style.animationDelay = (rowOf(i, cols) + colOf(i, cols)) * 14 + 'ms'; el.classList.add('is-in'); }
      return el;
    });
    floor.replaceChildren(...cells);
    still(); board.fit(); sh?.paint();
  }
  const put = () => { ball.style.transform = `translate(calc(var(--s) * ${colOf(G.at, G.cols)}), calc(var(--s) * ${rowOf(G.at, G.cols)}))`; };
  // everything where the save says it is, with nothing moving
  function still() {
    clearTimeout(timer); turn++; busy = false; queue = null; arrow.hidden = true;
    ball.classList.remove('is-rolling'); ball.style.transitionDuration = '0ms';
    cells.forEach((el, i) => { el.style.transitionDelay = '0ms'; el.classList.toggle('is-on', !!G.done[i]); });
    put(); say();
  }
  function say() { const n = left(); note.say(!n ? 'Every square painted' : `${n} ${n === 1 ? 'square' : 'squares'} to paint`); }

  function roll(dir) {
    if (!sh.live()) return;
    if (busy) { queue = dir; return; }
    const way = rollOut(G, G.at, dir);
    if (!way.length) { sfx.nope(); replay(ball, 'is-' + dir); return; }
    sh.mark(); arrow.hidden = true;
    const wet = way.filter(i => !G.done[i]).length, pace = calm.matches ? 0 : Math.max(17, 34 - way.length * 1.5), ms = way.length * pace, mine = ++turn;
    G.done = G.done.slice(); way.forEach(i => { G.done[i] = 1; });
    G.at = way.at(-1); G.rolls++;
    way.forEach((i, k) => { cells[i].style.transitionDelay = k * pace + 'ms'; cells[i].classList.add('is-on'); });
    ball.style.transitionDuration = ms + 'ms'; ball.classList.add('is-rolling'); ball.dataset.dir = dir; put();
    for (let k = 0; k < Math.min(wet, 8); k++) setTimeout(() => { if (!sh.closed()) sfx.stamp(k + G.rolls); }, k * pace * way.length / Math.min(wet, 8));
    say(); busy = true;
    const won = !left();
    if (won) win(ms); else { sh.paint(); sh.save(); }
    timer = setTimeout(() => {
      if (mine !== turn || sh.closed()) return;
      busy = false; ball.classList.remove('is-rolling'); replay(ball, 'is-stop');
      sfx.park(); if (wet) haptic(10 + Math.min(wet, 10));
      if (queue && !won) { const q = queue; queue = null; roll(q); }
    }, ms + 10);
  }
  function win(ms) {
    const clean = G.best && G.rolls <= G.best;
    if (clean && !G.hintsUsed) noteFeat('roly.best', 1, 'add');
    sh.win({ title: 'What a mess.', stamp: clean ? 'Short and sweet' : 'All painted', fewest: G.rolls, countName: 'rolls', delay: ms + 700,
      line: !G.best ? '' : G.rolls < G.best ? `Shorter than the best way I knew, which was ${G.best}.` : clean ? 'That’s the shortest way I know.' : `The shortest way I know is ${G.best} rolls.` });
    setTimeout(() => { if (!sh.closed()) { haptic([14, 60, 30]); cells.forEach((el, i) => { if (G.open[i]) { el.style.setProperty('--d', (Math.abs(rowOf(i, G.cols) - rowOf(G.at, G.cols)) + Math.abs(colOf(i, G.cols) - colOf(G.at, G.cols))) * 30 + 'ms'); el.classList.add('is-wave'); } }); } }, ms);
  }
  function reset() {
    if (!sh.live() || !G.rolls || busy) return;
    sh.mark();
    Object.assign(G, { at: G.start, done: G.open.map((_, i) => i === G.start ? 1 : 0), rolls: 0 });
    sfx.shuffle(); still(); sh.paint(); sh.save();
  }
  function hint() {
    if (busy) return false;
    const way = plan(G, G.at, G.done);
    if (!way?.length) return false;
    const to = rollOut(G, G.at, way[0])[0];
    arrow.hidden = false; arrow.dataset.dir = way[0];
    arrow.style.left = `calc(var(--s) * ${colOf(to, G.cols)})`; arrow.style.top = `calc(var(--s) * ${rowOf(to, G.cols)})`;
    note.say(`Roll ${way[0]}. ${way.length === 1 ? 'That does it' : `${way.length} rolls would do it`}`);
  }

  // swipes anywhere on the field; a longer drag can turn a corner without lifting
  let from = null;
  field.addEventListener('pointerdown', (e) => { if (e.button > 0) return; from = { id: e.pointerId, x: e.clientX, y: e.clientY, went: false }; try { field.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ } });
  field.addEventListener('pointermove', (e) => {
    if (!from || from.id !== e.pointerId) return;
    const dx = e.clientX - from.x, dy = e.clientY - from.y, far = from.went ? 44 : 22;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < far) return;
    const dir = Math.abs(dx) > Math.abs(dy) ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up');
    if (dir !== from.went) roll(dir);
    from = { id: from.id, x: e.clientX, y: e.clientY, went: dir };
  });
  field.addEventListener('pointerup', (e) => {
    if (!from || from.id !== e.pointerId) return;
    const tapped = !from.went; from = null;
    if (!tapped) return;
    // a tap on a square in line with the ball rolls that way
    const r = floor.getBoundingClientRect(), s = r.width / G.cols, dx = Math.floor((e.clientX - r.left) / s) - colOf(G.at, G.cols), dy = Math.floor((e.clientY - r.top) / s) - rowOf(G.at, G.cols);
    if (!dx !== !dy) roll(dx ? (dx > 0 ? 'right' : 'left') : (dy > 0 ? 'down' : 'up'));
  });
  field.addEventListener('pointercancel', () => { from = null; });
  function onKey(e) {
    const dir = { ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right' }[e.key];
    if (!dir || document.querySelector('.modal-wrap')) return;
    e.preventDefault(); if (!e.repeat) roll(dir);
  }
  document.addEventListener('keydown', onKey);

  const board = fitBoard(field, frame, () => [G.cols, G.rows], { max: 54, w: 24, ht: 22 });
  build(G.state === 'ready');
  return () => { clearTimeout(timer); turn++; document.removeEventListener('keydown', onKey); board.stop(); sh.dispose(); };
}
