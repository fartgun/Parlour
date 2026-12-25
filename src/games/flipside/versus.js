// Flipside between two friends (see core/match.js). Seat 0 is the sun and
// goes first; a move is the square played. A side that can't go is skipped.
import { setting } from '../../core/settings.js';
import { newBoard, flips, moves, play as put, count, SUN, MOON } from './rules.js';

export const options = () => ({ plain: !!setting('flipsidePlain') });
export const newGame = (seed, opts) => ({ board: newBoard(seed, opts.plain ? 0 : 2), last: -1, ply: 0, turn: 0, over: null });
export function play(S, i) {
  const who = S.turn + 1;
  if (S.over || !Number.isInteger(i) || i < 0 || i > 63 || !flips(S.board, i, who).length) throw new Error('not allowed');
  const board = put(S.board, i, who), next = [2 - who, who - 1].find(s => moves(board, s + 1).length);
  const d = count(board, SUN) - count(board, MOON);
  return { board, last: i, ply: S.ply + 1, turn: next ?? S.turn, over: next == null ? { win: d > 0 ? 0 : d < 0 ? 1 : -1 } : null };
}
// The board with the two sides swapped, so each player sees their own as suns.
export const mirror = (board) => board.map(v => (v === SUN ? MOON : v === MOON ? SUN : v));
