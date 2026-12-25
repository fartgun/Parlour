// Tic Tac Toe as a match: first to three rounds. Past Easy, each side may only
// have three marks down, so a fourth rubs out its oldest and nobody can just
// play for a draw.
import { checked, pick } from '../../core/dice.js';

export const NEED = 3, MOST = 9; // rounds to win, and rounds at the very most
export const LEVELS = {
  easy:   { label: 'Easy',   sub: 'Frog', foe: 'Frog', art: 'frog', slip: .3, ahead: 1 },
  medium: { label: 'Medium', sub: 'Cat',  foe: 'Cat',  art: 'cat',  slip: .27, ahead: 3, fade: true },
  hard:   { label: 'Hard',   sub: 'Owl',  foe: 'Owl',  art: 'owl',  slip: .14, ahead: 5, fade: true },
  pair:   { label: '2P', sub: 'One phone', casual: true, fade: true },
};
export const LINES = [[0, 1, 2], [3, 4, 5], [6, 7, 8], [0, 3, 6], [1, 4, 7], [2, 5, 8], [0, 4, 8], [2, 4, 6]];
const LONG = 40; // a round of fading marks that goes on this long is called a draw

// at: each side's squares, oldest first
export const newGame = (seed, level, { classic = false } = {}) => ({ at: [[], []], turn: 0, first: 0, n: 0, wins: [0, 0], round: 1, fade: !!LEVELS[level].fade && !classic, over: null });
// the mark that goes when `who` plays next, or -1
export const fading = (S, who) => S.fade && S.at[who].length === 3 ? S.at[who][0] : -1;
export const moves = (S) => S.over ? [] : [...Array(9).keys()].filter(i => !S.at[0].includes(i) && !S.at[1].includes(i));
const lineOf = (mine) => LINES.find(l => l.every(i => mine.includes(i)));
const put = (S, i) => { const at = S.at.slice(); at[S.turn] = [...(fading(S, S.turn) >= 0 ? at[S.turn].slice(1) : at[S.turn]), i]; return at; };

function apply(S, i) {
  const at = put(S, i), line = lineOf(at[S.turn]), n = S.n + 1;
  if (!line && (S.fade ? n < LONG : n < 9)) return { ...S, at, n, turn: 1 - S.turn, done: null };
  // the round is over: `done` keeps it to look at, and the next one is ready
  const wins = S.wins.slice(); if (line) wins[S.turn]++;
  const done = { at, line: line || null, win: line ? S.turn : -1 };
  const end = wins[S.turn] >= NEED || S.round >= MOST, first = 1 - S.first;
  if (end) return { ...S, at, n, wins, done, over: { win: wins[0] === wins[1] ? -1 : wins[0] > wins[1] ? 0 : 1 } };
  return { ...S, at: [[], []], n: 0, wins, done, first, turn: first, round: S.round + 1 };
}
export const play = checked(moves, apply);

// ---- choosing a move ---------------------------------------------------------
function search(S, depth, lo, hi) {
  const me = S.turn;
  if (!depth) return S.at[me].includes(4) ? 1 : S.at[1 - me].includes(4) ? -1 : 0;
  const can = moves(S);
  if (!can.length) return 0;
  for (const i of can) {
    const at = put(S, i);
    const v = lineOf(at[me]) ? 100 + depth : -search({ ...S, at, turn: 1 - me }, depth - 1, -hi, -lo);
    if (v > lo) { lo = v; if (lo >= hi) break; }
  }
  return lo;
}
export function bot(S, level, rnd) {
  const { slip, ahead } = level === 'best' ? { slip: 0, ahead: S.fade ? 7 : 9 } : LEVELS[level], can = moves(S);
  const now = can.find(i => lineOf(put(S, i)[S.turn]));
  if (now != null) return now;
  if (rnd() < slip) return pick(can, rnd);
  let best = -Infinity, top = [];
  for (const i of can) {
    const v = -search({ ...S, at: put(S, i), turn: 1 - S.turn }, Math.min(ahead, S.fade ? 9 : can.length - 1), -1e9, 1e9);
    if (v > best) { best = v; top = [i]; } else if (v === best) top.push(i);
  }
  return pick(top, rnd);
}
