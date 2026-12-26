// Rummy between two friends (see core/match.js). A move is ['s'] or ['p'] to
// take from the stock or the pile, ['d', card] to throw, ['k', card] to throw
// and knock. The next hand is dealt by itself.
import { newDeal, draw, discard, after, KNOCK } from './rules.js';

export const TARGET = 75;
export const newGame = (seed) => ({ seed, D: newDeal(seed, 0), scores: [0, 0], sheet: [], turn: 0, over: null });
export function play(S, [kind, c]) {
  const N = structuredClone(S), D = N.D, no = () => { throw new Error('not allowed'); };
  if (N.over) no();
  if (kind === 's' || kind === 'p') { if (D.phase !== 'draw' || !(kind === 's' ? D.stock : D.pile).length) no(); draw(D, kind === 'p'); }
  else if (kind === 'd' || kind === 'k') {
    if (D.phase !== 'discard' || !D.hands[D.turn].includes(c) || c === D.took || (kind === 'k' && after(D.hands[D.turn], c) > KNOCK)) no();
    discard(D, c, kind === 'k');
  } else no();
  if (D.phase === 'done') {
    const { winner, points } = D.end;
    if (winner >= 0) N.scores[winner] += points;
    N.sheet.push([0, 1].map(p => (p === winner ? points : 0)));
    if (Math.max(...N.scores) >= TARGET) N.over = { win: winner };
    else N.D = newDeal(N.seed, D.n + 1);
  }
  N.turn = N.D.turn;
  return N;
}
// A deal seen from the other chair, so each player is always hand 0.
const swap = (a) => [a[1], a[0]], flip = (p) => (p < 0 ? p : 1 - p);
export const mirror = (D) => ({ ...D, hands: swap(D.hands), seen: swap(D.seen), turn: 1 - D.turn,
  end: D.end && { ...D.end, by: flip(D.end.by), winner: flip(D.end.winner), ...(D.end.shown ? { shown: swap(D.end.shown) } : {}) } });
export const mirrorScores = (S) => ({ scores: swap(S.scores), sheet: S.sheet.map(swap) });
