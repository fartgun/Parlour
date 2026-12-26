// Chess Puzzles: force checkmate in one, two or three moves. The positions
// are in puzzles.js; the defence is worked out here.
import { PUZZLES } from './puzzles.js';
import { fromFen, moves, play, open, mates, held, make, undo, packed, legal, words } from '../chess/rules.js';

export const LEVELS = {
  easy:   { label: 'Easy',   sub: 'Mate in 1', n: 1 },
  medium: { label: 'Medium', sub: 'Mate in 2', n: 2 },
  hard:   { label: 'Hard',   sub: 'Mate in 3', n: 3 },
};
export const countOf = (level) => PUZZLES[level].length;
const at = (t) => 'abcdefgh'.indexOf(t[0]) + (8 - t[1]) * 8;
export function puzzle(level, number) {
  const [fen, key] = PUZZLES[level][number % countOf(level)].split(/ (?=\S+$)/);
  return { S: fromFen(fen), key: { from: at(key), to: at(key.slice(2)), ...(key[4] ? { promo: key[4] } : {}) } };
}
const same = (a, b) => a.from === b.from && a.to === b.to && a.promo === b.promo;
// Does this move still force mate in `left`? The first move has one answer;
// after that any move that keeps it going will do.
export function good(S, m, left, key, first) {
  if (play(S, m).over?.win === 0) return true;
  if (first) return same(m, key);
  if (left < 2) return false;
  const g = open(S); make(g, packed(m));
  return held(g, left - 1);
}
// The defence that holds out longest, and gives the least away on the board.
export function reply(S, left) {
  const g = open(S); let best = null, most = -Infinity;
  for (const m of legal(g)) {
    const u = make(g, m), took = u.took ? 1 : 0, quick = left > 1 && mates(g, left - 1) ? 0 : 10; undo(g, u);
    if (quick + took > most) { most = quick + took; best = m; }
  }
  return words(best);
}
// a move that keeps the mate on, for hints
export function answer(S, left, key, first) {
  if (first) return key;
  return words(mates(open(S), 1) || mates(open(S), left));
}
export { moves, play };
