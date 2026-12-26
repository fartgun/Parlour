// Masquerade between two people (see core/match.js). A move is ['a', id] to
// ask a question or ['n', guest] to name one.
import { newBall, question, ask, ruleOut, name } from './rules.js';

export const newGame = (seed) => { const B = newBall(seed, 'medium'); return { B, turn: B.turn, over: null }; };
export function play(S, [kind, v]) {
  const N = structuredClone(S), { B } = N, p = B.turn, no = () => { throw new Error('not allowed'); };
  if (N.over) no();
  if (kind === 'a') { if (!question(v) || B.asked[p].some(a => a.id === v)) no(); ruleOut(B, p, ask(B, v, p).gone); }
  else if (kind === 'n') { if (!B.guests[v] || B.out[p].includes(v)) no(); name(B, v, p); } else no();
  N.turn = B.turn;
  if (B.winner >= 0) N.over = { win: B.winner };
  return N;
}
// the ball from the other chair, so each player is always seat 0
const swap = (a) => [a[1], a[0]];
export const mirror = (B) => ({ ...B, secret: swap(B.secret), out: swap(B.out), asked: swap(B.asked), turn: 1 - B.turn, winner: B.winner < 0 ? -1 : 1 - B.winner });
