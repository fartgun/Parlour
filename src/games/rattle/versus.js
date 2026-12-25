// Rattle between two friends (see core/match.js). A move is ['r', keep] to
// roll, keeping the dice whose bits are set, or ['w', box] to write a score.
import { newGame as fresh, roll, write, total, ROLLS } from './rules.js';

export const newGame = (seed) => ({ seed, D: fresh(), turn: 0, over: null });
export function play(S, [kind, v]) {
  const N = structuredClone(S), D = N.D, no = () => { throw new Error('not allowed'); };
  if (N.over || !Number.isInteger(v) || v < 0) no();
  if (kind === 'r') {
    if (D.rolls >= ROLLS || v > 30 || (v && !D.rolls)) no();
    D.keep = keepFrom(v); roll(D, N.seed);
  } else if (kind === 'w') { if (!D.rolls || D.card[D.who][v] !== null) no(); write(D, v); } else no();
  N.turn = D.who;
  if (D.over) { const [a, b] = D.card.map(total); N.over = { win: a > b ? 0 : b > a ? 1 : -1 }; }
  return N;
}
export const keepBits = (keep) => keep.reduce((n, k, i) => n + (k ? 1 << i : 0), 0);
export const keepFrom = (bits) => [0, 1, 2, 3, 4].map(i => !!(bits >> i & 1));
// The game seen from the other chair, so each player's card is always card 0.
// `first` remembers that the other player opens each round.
export const mirror = (D) => ({ ...D, card: [D.card[1], D.card[0]], who: 1 - D.who, first: 1 });
