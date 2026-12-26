// Flipside: trap a line of the animal's discs between two of yours and they
// all turn over to your side. Rules and the animals' play live in rules.js.
import { h, toast } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { fmtTime } from '../../core/store.js';
import { setting } from '../../core/settings.js';
import { gameShell, loadGame, replay } from '../../core/shell.js';
import { animalSVG } from '../../core/cardbacks.js';
import { critterAgainst } from '../../core/critters.js';
import { noteFeat } from '../../core/achievements.js';
import { mirror } from './versus.js';
import { LEVELS, SUN, MOON, STONE, EMPTY, rng, newBoard, flips, moves, play, count, think, animalMove } from './rules.js';

const HINTS = { easy: null, medium: 5, hard: 3 };
const UNDOS = { easy: null, medium: 5, hard: 2 };
const FLIP = 55; // ms between one disc turning and the next

const FACE = {
  [SUN]: '<circle cx="50" cy="50" r="13"/><path d="M50 20v10M50 70v10M20 50h10M70 50h10M29 29l7 7M64 64l7 7M71 29l-7 7M36 64l-7 7"/>',
  [MOON]: '<path class="is-solid" d="M58 22a30 30 0 1 0 19 42A25 25 0 0 1 58 22z"/>',
};
const face = (s) => `<div class="fs-face fs-face--${s}"><svg viewBox="0 0 100 100" aria-hidden="true">${FACE[s]}</svg></div>`;

const usable = (g) => Array.isArray(g.board) && g.board.length === 64;
function fresh(level) {
  const seed = Math.floor(Math.random() * 2 ** 31);
  return { level, seed, board: newBoard(seed, setting('flipsidePlain') ? 0 : LEVELS[level].stones), turn: SUN, last: -1, ply: 0, time: 0, state: 'ready', hintsUsed: 0, undosUsed: 0 };
}

const mini = (row) => `<div class="intro-row fs-mini">${row.map(s => s ? face(s) : '<i></i>').join('')}</div>`;
const INTRO = [
  { art: mini([SUN, MOON, MOON, 0]), text: 'You are the suns. Trap a line of moons between two of them…' },
  { art: mini([SUN, SUN, SUN, SUN]), text: '…and every moon in between turns over to your side.' },
  { art: '<div class="fs-minicorner">' + face(SUN) + '</div>', text: 'Corners can never be turned back. Most discs at the end wins.' },
];

// a friend's board, turned so that you're the suns
const against = ({ S, seat, over }) => ({ level: 'easy', board: seat ? mirror(S.board) : S.board, turn: S.turn === seat ? SUN : MOON, last: S.last, ply: S.ply, over: !!S.over, time: 0, state: over ? 'won' : 'playing', hintsUsed: 0, undosUsed: 0 });

export function mount(root, { exit, vs }) {
  let G = vs ? against(vs) : loadGame('flipside', usable, fresh);
  const rival = () => vs?.foe || LEVELS[G.level];
  let timer = null, busy = false;
  const both = !!vs?.both, ours = () => both || G.turn === SUN; // both players may be at this one board

  const squares = Array.from({ length: 64 }, (_, i) => {
    const el = h('button', { class: 'fs-sq', 'data-i': i, 'aria-label': `Row ${(i >> 3) + 1}, column ${(i & 7) + 1}` });
    el.addEventListener('click', () => tap(i));
    return el;
  });
  const grid = h('div', { class: 'fs-grid' }, squares);
  const frame = h('div', { class: 'fs-frame' }, grid);
  const side = (s) => h('div', { class: `fs-side fs-side--${s}` },
    h('span', { class: 'fs-pic' }), h('span', { class: 'fs-name' }), h('span', { class: 'fs-chip', html: face(s) }), h('b', { class: 'mono' }));
  const you = side(SUN), foe = side(MOON);
  const tide = h('div', { class: 'fs-tide' }, h('i'), h('i'));
  const field = h('div', { class: 'fs-field' }, h('div', { class: 'fs-top' }, foe, you, tide), frame);

  const sh = gameShell(root, {
    id: 'flipside', title: 'Flipside', noun: 'board', levels: LEVELS, exit, field, vs,
    game: () => G, fresh: (lv) => { G = fresh(lv); },
    hints: HINTS, undos: UNDOS, busy: () => busy || !ours(),
    snap: () => ({ board: G.board, last: G.last, ply: G.ply }),
    restore: (s) => { clearTimeout(timer); Object.assign(G, s, { turn: SUN }); draw(); },
    stats: () => [['time', fmtTime(G.time)], ['left', count(G.board, EMPTY)]],
    intro: INTRO,
    onHint: () => { const i = think(G.board, SUN, 5, 9); replay(squares[i], 'is-hint'); trap(i); clearTimeout(trap.t); trap.t = setTimeout(() => trap(-1), 1400); },
    onNew: () => { clearTimeout(timer); busy = false; frame.classList.remove('is-over'); draw(true); },
  });

  // ---------- drawing ----------
  const disc = (s) => h('div', { class: 'fs-disc' + (s === MOON ? ' is-moon' : ''), html: face(SUN) + face(MOON), onanimationend: (e) => e.currentTarget.classList.remove('is-in') });
  function draw(entrance = false) {
    G.board.forEach((v, i) => {
      const el = squares[i];
      el.className = 'fs-sq' + (v === STONE ? ' is-stone' : '');
      el.replaceChildren();
      if (v === SUN || v === MOON) { const d = disc(v); if (entrance) { d.classList.add('is-in'); d.style.animationDelay = (i % 5) * 60 + 'ms'; } el.append(d); }
      if (v === STONE) el.innerHTML = '<svg viewBox="0 0 100 100" aria-hidden="true"><path d="M14 68q-2-22 16-32 6-16 26-14 20 0 24 18 12 12 6 30-4 12-36 12T14 68z"/><path class="fs-moss" d="M31 35q5-15 25-13 14 0 20 9-8 7-16 2-6 8-14 2-6 6-15 0z"/></svg>';
    });
    paint();
  }
  function paint() {
    const mine = sh.live() && ours() && !busy;
    const can = mine ? moves(G.board, G.turn) : [];
    squares.forEach((el, i) => { el.classList.toggle('is-open', can.includes(i)); el.classList.toggle('is-last', i === G.last); });
    const a = count(G.board, SUN), b = count(G.board, MOON), L = rival();
    you.querySelector('b').textContent = a; foe.querySelector('b').textContent = b;
    you.querySelector('.fs-name').textContent = vs?.you || 'You'; foe.querySelector('.fs-name').textContent = L.foe;
    if (foe.dataset.art !== L.art) { foe.dataset.art = L.art; foe.querySelector('.fs-pic').innerHTML = animalSVG(L.art); you.querySelector('.fs-pic').innerHTML = critterAgainst(L.art); }
    you.classList.toggle('is-turn', sh.live() && G.turn === SUN); foe.classList.toggle('is-turn', sh.live() && G.turn === MOON);
    tide.firstChild.style.flexGrow = b; tide.lastChild.style.flexGrow = a;
    sh.paint();
  }
  function fit() {
    const W = field.clientWidth - 24, H = field.clientHeight - field.firstChild.offsetHeight - 50;
    frame.style.setProperty('--s', Math.floor(Math.min(W - 14, H - 14, 560) / 8) + 'px');
  }

  // ring the discs a move would turn over (mouse, keyboard and hints)
  function trap(i) {
    const f = i >= 0 && sh.live() && !busy && ours() ? flips(G.board, i, G.turn) : [];
    squares.forEach((el, j) => el.classList.toggle('is-trap', f.includes(j)));
  }
  squares.forEach((el, i) => {
    el.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') trap(i); });
    el.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') trap(-1); });
    el.addEventListener('focus', () => { if (el.matches(':focus-visible')) trap(i); });
    el.addEventListener('blur', () => trap(-1));
  });

  // ---------- moves ----------
  function tap(i) {
    if (!sh.live() || busy || !ours()) return;
    if (!flips(G.board, i, G.turn).length) { if (!G.board[i]) { sfx.nope(); replay(squares[i], 'is-no'); } return; }
    sh.mark();
    vs?.send(i);
    put(i, G.turn);
  }
  function put(i, who) {
    trap(-1);
    const f = flips(G.board, i, who), mine = G;
    G.board = play(G.board, i, who);
    G.last = i; G.ply++; G.turn = 3 - who;
    busy = true;
    // the new disc slaps down, then the trapped ones turn over outwards
    const d = disc(who); d.classList.add('is-in'); squares[i].append(d);
    sfx.clack();
    const far = (j) => Math.max(Math.abs((j >> 3) - (i >> 3)), Math.abs((j & 7) - (i & 7)));
    f.sort((a, b) => far(a) - far(b)).forEach((j, k) => setTimeout(() => {
      if (sh.closed() || mine !== G) return;
      const el = squares[j].querySelector('.fs-disc');
      el?.classList.toggle('is-moon', who === MOON);
      if (who === SUN) sfx.burst(k); else sfx.stamp(k);
    }, 90 + far(j) * FLIP));
    const corner = [0, 7, 56, 63].includes(i);
    if ((who === SUN || both) && (f.length >= 5 || corner)) { haptic(corner ? 30 : 20); if (corner) toast('Corner! That one can’t be turned'); else toast(`${f.length} turned over`); }
    if (f.length >= 5 || corner) replay(foe.querySelector('.fs-pic'), who === MOON ? 'is-glad' : 'is-cross');
    if (who === MOON && corner && !both) { sfx.park(); haptic(24); toast(`${rival().foe} takes a corner`); }
    G.over = !moves(G.board, SUN).length && !moves(G.board, MOON).length;
    paint(); sh.save();
    clearTimeout(timer);
    timer = setTimeout(() => { if (mine === G && !sh.closed()) { busy = false; next(); } }, 250 + Math.max(0, ...f.map(far)) * FLIP);
  }
  // whose move it is now, allowing for a side that can't go
  function next() {
    if (!sh.live()) return;
    if (!moves(G.board, SUN).length && !moves(G.board, MOON).length) return finish();
    const foeName = rival().foe;
    if (!moves(G.board, G.turn).length) {
      toast(both ? `${G.turn === SUN ? vs.you : foeName} can’t go, so it’s ${G.turn === SUN ? foeName : vs.you} again` : G.turn === SUN ? `You can’t go, so ${foeName} moves again` : `${foeName} can’t go, so it’s you again`);
      G.turn = 3 - G.turn;
    }
    paint(); sh.save();
    if (G.turn === MOON && !both) {
      const mine = G;
      if (vs) { // wait for their move, then show it
        if (vs.waiting()) { clearTimeout(timer); timer = setTimeout(() => { const i = sh.closed() ? undefined : vs.next(); if (i !== undefined) put(i, MOON); }, 480); }
        return;
      }
      timer = setTimeout(() => { if (mine === G && !sh.closed()) put(animalMove(G.board, G.level, rng(G.seed + G.ply), setting('flipsideSharp')), MOON); }, 480);
    }
  }
  function finish() {
    const a = count(G.board, SUN), b = count(G.board, MOON), foeName = rival().foe;
    frame.classList.add('is-over');
    if (vs) return sh.win({ title: a === b ? 'A dead heat.' : `${Math.max(a, b)} to ${Math.min(a, b)}.`, line: a === b ? '' : a > b ? `You beat ${foeName} by ${a - b}.` : `${foeName} finished ${b - a} ahead.` });
    if (a >= b) {
      noteFeat('flipside.margin', a - b);
      sh.win({ title: a === b ? 'A dead heat.' : `${a} to ${b}.`, stamp: a === b ? 'Yours on a tie' : a - b >= 30 ? 'Landslide' : 'Winner', line: a === b ? 'Ties go to you.' : `You beat ${foeName} by ${a - b}.` });
    } else sh.lose({ title: `${b} to ${a}.`, body: `${foeName} finished ${b - a} ahead. Corners can never be turned back, so they’re worth waiting for.` });
  }

  // arrow keys move between squares; Enter or space plays (they're buttons)
  function onKey(e) {
    const step = { ArrowLeft: -1, ArrowRight: 1, ArrowUp: -8, ArrowDown: 8 }[e.key];
    if (!step || document.querySelector('.modal-wrap')) return;
    e.preventDefault();
    const at = squares.indexOf(document.activeElement);
    const to = at < 0 ? 27 : at + step;
    if (to >= 0 && to < 64 && !(Math.abs(step) === 1 && at >= 0 && (at >> 3) !== (to >> 3))) squares[to].focus();
  }
  document.addEventListener('keydown', onKey);

  if (vs) vs.wake = () => { if (!busy) next(); };
  const ro = new ResizeObserver(fit); ro.observe(field);
  fit(); draw(G.state === 'ready' || (!!vs && !G.ply));
  if (G.turn === MOON || G.over) timer = setTimeout(next, 500);
  return () => { clearTimeout(timer); clearTimeout(trap.t); document.removeEventListener('keydown', onKey); ro.disconnect(); sh.dispose(); };
}
