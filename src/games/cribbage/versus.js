// Cribbage between two people (see core/match.js). A move is ['l', a, b] to
// lay two cards away, seat 0 first, or ['c', card] to play one. The counting
// and the next deal happen by themselves.
import { newDeal, lay, play as put, canPlay, showing } from './rules.js';

export const TARGET = 61; // the short game: it's a card at a time
export const newGame = (seed) => ({ seed, D: newDeal(seed, 0), laid: [null, null], scores: [0, 0], turn: 0, over: null });
export function play(S, [kind, a, b]) {
  const N = structuredClone(S), who = N.turn, no = () => { throw new Error('not allowed'); };
  const bank = (events) => { for (const e of events) if (e.pts && !N.over && (N.scores[e.p] = Math.min(TARGET, N.scores[e.p] + e.pts)) >= TARGET) N.over = { win: e.p }; };
  if (N.over) no();
  if (kind === 'l') {
    if (N.D.phase !== 'lay' || a === b || ![a, b].every(c => N.D.hands[who].includes(c))) no();
    N.laid[who] = [a, b];
    if (!who) { N.turn = 1; return N; }
    bank(lay(N.D, ...N.laid)); N.laid = [null, null];
  } else if (kind === 'c') { if (N.D.phase !== 'play' || !canPlay(N.D, who).includes(a)) no(); bank(put(N.D, a)); } else no();
  N.turn = N.D.turn;
  if (N.D.phase === 'show' && !N.over) {
    for (let step = 0; step < 3 && !N.over; step++) bank([showing(N.D, step)]);
    if (!N.over) { N.D = newDeal(N.seed, N.D.n + 1); N.turn = 0; }
  }
  return N;
}
// a deal from the other chair, so each player is always player 0
export const swap = (x) => [x[1], x[0]];
export const mirror = (D) => ({ ...D, dealer: 1 - D.dealer, hands: swap(D.hands), left: swap(D.left), turn: 1 - D.turn, table: D.table.map(t => ({ ...t, p: 1 - t.p })) });
