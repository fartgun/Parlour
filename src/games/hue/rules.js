// Hue and Cry: match the ink or the number, and cry out when you're down to
// one card. Rules and the animals' card sense, kept free of the DOM.
//
// Seat 0 is you; the rest sit round the table. Any seat could be a person.
// A card is a number: its ink is c >> 5 (0..3, or 4 for the cards that match
// anything) and its face c & 15, with bit 4 telling two copies apart.
import { rng } from '../hearts/rules.js';
export { rng };

export const INKS = ['tomato', 'mustard', 'teal', 'lilac'];
export const HUSH = 10, TURN = 11, TWO = 12, ANY = 13, THREE = 14; // faces past 1..9
export const ink = (c) => c >> 5;
export const face = (c) => c & 15;
export const wild = (c) => ink(c) === 4;
const card = (i, f, copy) => (i << 5) | (copy << 4) | f;
export const DECK = [];
for (let i = 0; i < 4; i++) for (const copy of [0, 1]) for (let f = 1; f <= TWO; f++) DECK.push(card(i, f, copy));
// four of each wild: the copy bit and the lowest ink bit tell them apart
for (let k = 0; k < 4; k++) { DECK.push(128 | (k >> 1 << 4) | ((k & 1) ? 15 : ANY)); }
for (let k = 0; k < 2; k++) DECK.push(128 | (k << 4) | THREE);
export const kind = (c) => (face(c) === 15 ? ANY : face(c));
export const worth = (c) => (wild(c) ? 30 : face(c) > 9 ? 15 : face(c));

// foes: who you play. slip: how often an animal plays any card that fits.
// quiet: how often one forgets to cry out. window: ms you get to cry.
export const LEVELS = {
  easy:   { label: 'Easy',   sub: 'to 75', target: 75, foes: ['frog', 'bunny'], slip: .65, quiet: .6, window: 6000 },
  medium: { label: 'Medium', sub: 'to 100', target: 100, foes: ['fox', 'cat'], slip: .35, quiet: .35, window: 4000 },
  hard:   { label: 'Hard',   sub: 'to 150', target: 150, foes: ['owl', 'raccoon', 'fox'], slip: .08, quiet: .25, window: 2800 },
};
export const HAND = 7;

function shuffled(a, rnd) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}
// One round. `pile` is what's been played, newest last; `now` the ink to match.
// `quiet` is the seat that is down to one card and hasn't cried out, or -1.
export function newRound(seed, n, seats) {
  const rnd = rng(seed + n * 7919), stock = shuffled(DECK, rnd);
  const hands = Array.from({ length: seats }, () => stock.splice(-HAND));
  let at = stock.length - 1;
  while (face(stock[at]) > 9) at--; // start on a plain number
  const [first] = stock.splice(at, 1);
  return { n, seed, hands, stock, pile: [first], now: ink(first), turn: n % seats, dir: 1, drew: null, quiet: -1, goes: 0, mixes: 0, winner: -1 };
}
export const fits = (R, c) => wild(c) || ink(c) === R.now || kind(c) === kind(R.pile.at(-1));
// what the seat to play may put down (only the card just drawn, once it has drawn)
export function playable(R, p = R.turn) {
  if (p !== R.turn || R.winner >= 0) return [];
  return R.hands[p].filter(c => fits(R, c) && (R.drew == null || c === R.drew));
}
export const after = (R, p, by = 1) => { const n = R.hands.length; return (((p + R.dir * by) % n) + n) % n; };

function take(R, p, n) {
  const got = [];
  for (let i = 0; i < n; i++) {
    if (!R.stock.length) { // turn the pile over, all but the top card
      if (R.pile.length < 2) break;
      const top = R.pile.pop();
      R.stock = shuffled(R.pile, rng(R.seed + R.n * 31 + ++R.mixes * 977)); R.pile = [top];
    }
    got.push(R.stock.pop());
  }
  R.hands[p].push(...got);
  if (R.quiet === p) R.quiet = -1;
  return got;
}
// Play a card (with the ink wanted, for one that matches anything). Returns
// { hushed, turned, given: { p, cards } } so the screen can show what it did.
export function play(R, c, want = 0) {
  const p = R.turn, out = { hushed: -1, turned: false, given: null }, k = kind(c);
  R.hands[p] = R.hands[p].filter(x => x !== c);
  R.pile.push(c); R.now = wild(c) ? want : ink(c); R.drew = null; R.goes++;
  if (!R.hands[p].length) { R.winner = p; }
  else if (R.hands[p].length === 1) R.quiet = p;
  else if (R.quiet === p) R.quiet = -1;
  if (k === TURN) { R.dir = -R.dir; out.turned = true; }
  let next = after(R, p);
  // with two at the table, turning round gives you another go
  if (k === HUSH || (k === TURN && R.hands.length === 2)) { out.hushed = next; next = after(R, p, 2); }
  if (k === TWO || k === THREE) { out.given = { p: next, cards: take(R, next, k === TWO ? 2 : 3) }; next = after(R, p, 2); }
  R.turn = next;
  return out;
}
// Draw one. If it fits you may play it; otherwise the turn is over.
export function draw(R) {
  const p = R.turn, [c] = take(R, p, 1);
  R.goes++;
  if (c != null && fits(R, c)) R.drew = c; else pass(R);
  return c;
}
export function pass(R) { R.drew = null; R.turn = after(R, R.turn); }
export function cry(R, p) { if (R.quiet === p) R.quiet = -1; }
// Somebody noticed that a seat kept quiet: two cards for it.
export function caught(R) { const p = R.quiet; if (p < 0) return null; return { p, cards: take(R, p, 2) }; }
export const spoils = (R) => R.hands.reduce((n, h) => n + h.reduce((a, c) => a + worth(c), 0), 0);

// ---- card sense ------------------------------------------------------------
export function bestInk(hand) {
  const n = [0, 0, 0, 0]; hand.forEach(c => { if (!wild(c)) n[ink(c)] += 10 + worth(c) / 10; });
  return n.indexOf(Math.max(...n));
}
// The card a sensible player would put down, or null to draw. It sees only its
// own hand, the pile, and how many cards the others hold.
export function choose(R, p = R.turn) {
  const ok = playable(R, p); if (!ok.length) return null;
  const hand = R.hands[p], next = R.hands[after(R, p)].length, least = Math.min(...R.hands.filter((_, q) => q !== p).map(h => h.length));
  const score = (c) => {
    const rest = hand.filter(x => x !== c), k = kind(c), to = wild(c) ? bestInk(rest) : ink(c);
    const follow = rest.filter(x => ink(x) === to || wild(x)).length;
    let v = follow * 4 + worth(c) * .35;
    if (wild(c)) v -= least <= 2 ? -4 : 26; // keep these for when they're needed
    if (k === TWO || k === HUSH || k === THREE) v += next <= 2 ? 24 : next <= 4 ? 5 : -2;
    if (k === TURN) v += next < R.hands[after(R, p, -1)].length ? 6 : -2;
    return v;
  };
  return ok.reduce((b, c) => (score(c) > score(b) ? c : b));
}
export function animalPlay(R, level, rnd) {
  const ok = playable(R); if (!ok.length) return null;
  const c = rnd() < LEVELS[level].slip ? ok[Math.floor(rnd() * ok.length)] : choose(R);
  const rest = R.hands[R.turn].filter(x => x !== c);
  return { c, want: wild(c) ? (level === 'easy' && rnd() < .5 ? Math.floor(rnd() * 4) : bestInk(rest)) : 0 };
}
