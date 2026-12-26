// Chess Puzzles: find the moves that force checkmate. Rules in rules.js; the
// board is the one Chess uses.
import { h, modal } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { store, fmtTime } from '../../core/store.js';
import { gameShell, loadGame, replay } from '../../core/shell.js';
import { streakWarning } from '../../core/stats.js';
import { noteFeat } from '../../core/achievements.js';
import { chessBoard, askPromo, pieceSVG } from '../chess/board.js';
import { LEVELS, countOf, puzzle, good, reply, answer, moves, play } from './rules.js';

const HINTS = { easy: null, medium: 5, hard: 3 };
const mini = (list, to = []) => `<div class="ch-mini">${list.map((c, i) => `<i class="${(i + (i >> 2)) % 2 ? 'is-dark' : ''}${to.includes(i) ? ' is-to' : ''}">${pieceSVG(c)}</i>`).join('')}</div>`;
const INTRO = [
  { art: mini(['.', 'k', '.', '.', '.', '.', '.', 'Q', '.', 'K', '.', '.'], [5]), text: 'You’re at the bottom. Find the move that leaves their king nowhere to go.' },
  { art: mini(['r', '.', 'k', '.', 'p', '.', 'p', '.', '.', '.', '.', 'R'], [3]), text: 'Medium takes two moves and Hard three. Whatever they reply, it still works.' },
];
const usable = (g) => g.S && typeof g.number === 'number' && g.key;

export function mount(root, { exit }) {
  // each level goes through its puzzles in order
  const deal = (level) => {
    const number = store.get(`chesspuzzles.next.${level}`, 0), { S, key } = puzzle(level, number);
    return { level, number, S, key, left: LEVELS[level].n, wrong: 0, time: 0, state: 'ready', hintsUsed: 0, undosUsed: 0 };
  };
  let G = loadGame('chesspuzzles', usable, deal), picked = -1, busy = false, timer = null;
  const board = chessBoard(tap), ask = h('p', { class: 'cp-ask' }), sub = h('p', { class: 'vs-note mono', 'aria-live': 'polite' }), room = h('div', { class: 'vs-room' }, board.el);
  const field = h('div', { class: 'vs-field' }, ask, sub, room);

  const sh = gameShell(root, {
    id: 'chesspuzzles', title: 'Chess Puzzles', noun: 'puzzle', levels: LEVELS, exit, field, intro: INTRO,
    game: () => G, fresh: (lv) => { G = deal(lv); }, hints: HINTS, busy: () => busy,
    stats: () => [['time', fmtTime(G.time)], ['no.', `${G.number % countOf(G.level) + 1}`], ['wrong', G.wrong]],
    onHint() { const m = answer(G.S, G.left, G.key, G.left === LEVELS[G.level].n); picked = m.from; draw(); replay(board.cells[m.from], 'is-hint'); if (G.level === 'easy') replay(board.cells[m.to], 'is-hint'); },
    onNew() { clearTimeout(timer); busy = false; picked = -1; draw(true); },
    pick: skip,
  });
  // the new-game button moves on to the next puzzle
  function skip() {
    const on = () => { store.set(`chesspuzzles.next.${G.level}`, G.number + 1); sh.newGame(); };
    if (G.state !== 'playing') return on();
    modal({ owner: root, title: 'Skip this one?', body: 'The next puzzle comes up instead.' + streakWarning('chesspuzzles', G.level), buttons: [
      { label: 'Skip it', kind: 'btn--tomato', onClick: on }, { label: 'Keep going', dismiss: true }] });
  }

  function draw(entrance) {
    board.draw(G.S.b, G.S.white !== 0, entrance);
    refresh(); sh.paint();
  }
  function refresh() {
    const S = G.S, can = sh.live() && !busy ? moves(S) : [], white = S.white === 0;
    const king = S.b.indexOf((S.turn === S.white) ? 'K' : 'k');
    board.marks({ b: S.b, can, picked, last: S.last, check: S.check ? king : -1 });
    ask.textContent = `${white ? 'White' : 'Black'} to play and mate in ${LEVELS[G.level].n}`;
    if (!busy) say(!sh.live() ? 'Checkmate' : G.left === LEVELS[G.level].n ? 'Your move' : G.left === 1 ? 'Good. Now finish it' : `Good. ${G.left} moves to go`);
  }
  const say = (t) => { sub.textContent = t; };
  function tap(i) {
    if (!sh.live() || busy) return;
    const S = G.S, can = moves(S), go = can.filter(m => m.from === picked && m.to === i);
    if (go.length === 1) return attempt(go[0]);
    if (go.length) return askPromo(root, S.white === 0, (k) => attempt(go.find(m => m.promo === k)));
    if (can.some(m => m.from === i)) { picked = picked === i ? -1 : i; if (picked >= 0) sfx.pick(); }
    else picked = -1;
    refresh();
  }
  function step(m) { const was = G.S; G.S = play(was, m); board.move(G.S.b, was.b, m); board.marks({ b: G.S.b, last: G.S.last, check: -1 }); }
  const wait = (fn, ms) => { const mine = G; timer = setTimeout(() => { if (mine === G && !sh.closed()) fn(); }, ms); };
  function attempt(m) {
    const was = G.S, ok = good(was, m, G.left, G.key, G.left === LEVELS[G.level].n);
    sh.start(); picked = -1; busy = true;
    step(m);
    if (!ok) { // shown for a moment, then taken back
      const S = G.S; G.S = was; G.wrong++; sh.save(); sh.paint();
      say(S.over ? 'That’s a draw, not a mate' : S.check ? 'Check, but there’s a way out' : 'They get away');
      wait(() => { sfx.nope(); haptic(20); replay(board.el, 'is-wrong'); }, 260);
      wait(() => { sfx.undo(); busy = false; draw(); }, 1100);
      return;
    }
    G.left--;
    if (G.S.over) return wait(solved, 260);
    sh.save(); say('Yes!');
    wait(() => { sfx.match(LEVELS[G.level].n - G.left); haptic(16); }, 220);
    // worked out before it's needed; the save already holds your move
    wait(() => { const r = reply(G.S, G.left); step(r); sh.save(); wait(() => { busy = false; refresh(); }, 260); }, 750);
  }
  function solved() {
    busy = false;
    const n = LEVELS[G.level].n; sfx.boom();
    store.set(`chesspuzzles.next.${G.level}`, G.number + 1);
    noteFeat('chesspuzzles.solved', 1, 'add');
    if (!G.wrong && !G.hintsUsed && G.level === 'hard') noteFeat('chesspuzzles.clean', 1);
    sh.win({ title: 'Checkmate.', stamp: G.wrong ? 'Solved' : 'First try', fewest: G.wrong, countName: 'wrong', line: `Puzzle ${G.number % countOf(G.level) + 1} of ${countOf(G.level)}, mate in ${n}.`, delay: 500 });
    draw();
  }
  const ro = new ResizeObserver(() => board.fit(room.clientWidth, room.clientHeight)); ro.observe(room);
  board.fit(room.clientWidth, room.clientHeight);
  draw(G.state === 'ready');
  // left while the other side was about to reply
  if (sh.live() && G.S.turn === 1) { busy = true; wait(() => { step(reply(G.S, G.left)); sh.save(); busy = false; refresh(); }, 500); }
  return () => { clearTimeout(timer); ro.disconnect(); sh.dispose(); };
}
