// Spades rules and the animals' card sense, kept free of the DOM.
//
// Seats run clockwise: 0 is you, 1 on your left, 2 across (your partner), 3 on
// your right. Seats 0 and 2 are side 0, seats 1 and 3 side 1. Nothing here
// knows which seats are people, so any of them could be another player.
// Cards are 0..51 as in solitaire/cards.js, but aces are high.
import { rng } from '../hearts/rules.js';
export { rng };
export const suit = (c) => Math.floor(c / 13);
export const high = (c) => (c % 13 === 0 ? 14 : c % 13 + 1); // 2..14
export const SPADE = 0;
export const side = (p) => p % 2;
export const NIL = 50, BAGS = 5, BAG_COST = 50;

// slip: how often the two animals against you play any old card instead of
// their best one. Your partner always plays properly.
export const LEVELS = {
  easy:   { label: 'Easy',   sub: 'to 150', target: 150, slip: .5 },
  medium: { label: 'Medium', sub: 'to 200', target: 200, slip: .22 },
  hard:   { label: 'Hard',   sub: 'to 250', target: 250, slip: .04 },
};

function shuffled(a, rnd) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// One hand. `bids` fill in from the seat that will lead; `won` counts
// tricks; `voids[p][s]` is true once seat p has shown out of suit s.
export function newDeal(seed, n) {
  const d = shuffled([...Array(52).keys()], rng(seed + n * 7919));
  const first = n % 4; // you open the first hand
  return {
    n, phase: 'bid', first, turn: first, hands: [0, 1, 2, 3].map(p => d.slice(p * 13, p * 13 + 13)),
    bids: [null, null, null, null], won: [0, 0, 0, 0], trick: [], played: [], broken: false, last: null,
    voids: [0, 1, 2, 3].map(() => [false, false, false, false]),
  };
}
// Bid a number of tricks; 0 is nil.
export function bid(D, n) {
  D.bids[D.turn] = n;
  D.turn = (D.turn + 1) % 4;
  if (D.bids.every(b => b != null)) { D.phase = 'play'; D.turn = D.first; }
}
export function legal(D, p = D.turn) {
  const hand = D.hands[p];
  if (!D.trick.length) {
    if (D.broken) return hand;
    const plain = hand.filter(c => suit(c) !== SPADE);
    return plain.length ? plain : hand;
  }
  const led = hand.filter(c => suit(c) === suit(D.trick[0].c));
  return led.length ? led : hand;
}
export function play(D, c) {
  const p = D.turn;
  D.hands[p] = D.hands[p].filter(x => x !== c);
  if (D.trick.length && suit(c) !== suit(D.trick[0].c)) D.voids[p][suit(D.trick[0].c)] = true;
  if (suit(c) === SPADE) D.broken = true;
  D.trick.push({ p, c });
  D.turn = D.trick.length < 4 ? (p + 1) % 4 : -1;
}
const beats = (a, b) => suit(a) === suit(b) ? high(a) > high(b) : suit(a) === SPADE;
export function winning(trick) { let w = trick[0]; for (const t of trick) if (t !== w && beats(t.c, w.c)) w = t; return w; }
export function collect(D) {
  const w = winning(D.trick).p;
  D.won[w]++;
  D.played.push(...D.trick.map(t => t.c));
  D.last = D.trick; D.trick = []; D.turn = w;
  if (!D.hands[w].length) { D.phase = 'done'; D.turn = -1; }
  return w;
}
// What each side scores for the hand: { points, bags, need, got, nils }. A
// side makes its bids together; a nil stands or falls by itself, and tricks a
// failed nil takes still help the partner.
export function tally(D) {
  return [0, 1].map(s => {
    const seats = [s, s + 2], need = seats.reduce((n, p) => n + D.bids[p], 0), got = D.won[s] + D.won[s + 2];
    const nils = seats.filter(p => D.bids[p] === 0).map(p => ({ p, made: !D.won[p] }));
    const made = got >= need, bags = made ? got - need : 0;
    return { need, got, made, bags, nils, points: (made ? need * 10 + bags : -need * 10) + nils.reduce((n, x) => n + (x.made ? NIL : -NIL), 0) };
  });
}
// Adds a hand to the running scores. Every fifth bag costs fifty.
export function addUp(scores, bags, sheet) {
  return sheet.reduce((o, r, s) => {
    const b = bags[s] + r.bags, over = Math.floor(b / BAGS);
    o.scores[s] = scores[s] + r.points - over * BAG_COST; o.bags[s] = b % BAGS; o.fines[s] = over * BAG_COST;
    return o;
  }, { scores: [0, 0], bags: [0, 0], fines: [0, 0] });
}
// Side that has won the game, or -1: past the target and ahead, or the other
// side has sunk as far below nothing.
export function victor(scores, target) {
  const [a, b] = scores;
  if (a === b) return -1;
  return Math.max(a, b) >= target || Math.min(a, b) <= -target ? (a > b ? 0 : 1) : -1;
}

// ---- card sense ------------------------------------------------------------
const maxBy = (a, f) => a.reduce((b, x) => (f(x) > f(b) ? x : b));
const low = (a) => maxBy(a, c => -high(c)), top = (a) => maxBy(a, high);

// Tricks a hand looks good for. Returns a number, or 0 for a safe nil.
export function chooseBid(hand, partnerBid = null) {
  const by = [0, 1, 2, 3].map(s => hand.filter(c => suit(c) === s).map(high).sort((a, b) => b - a));
  const sp = by[SPADE];
  let t = 0;
  sp.forEach((v, i) => { t += v === 14 ? 1 : v === 13 ? (sp.length > 1 ? .95 : .6) : v === 12 ? (sp.length > 2 ? .8 : .3) : i > 2 ? .85 : v === 11 && sp.length > 3 ? .6 : 0; });
  for (const s of [1, 2, 3]) {
    const v = by[s], n = v.length;
    if (v[0] === 14) t += n > 6 ? .6 : .95;
    if (v.includes(13)) t += n === 1 ? .2 : n > 5 ? .35 : v.includes(14) ? .75 : .6;
    if (v.includes(12) && n > 2 && n < 6) t += v[0] > 12 ? .35 : .15;
    // short suits let small spades win
    const spare = sp.filter(x => x < 12).length;
    if (n === 0 && spare > 1) t += Math.min(1.3, spare * .5); else if (n === 1 && spare > 1) t += .6; else if (n === 2 && spare > 2) t += .2;
  }
  const safeNil = sp.length <= 3 && !sp.some(v => v > 10) && by.every((v, s) => s === SPADE || !v.length || v[v.length - 1] < 6 && (v[0] < 12 || v.length > 3 && v[v.length - 3] < 9));
  if (safeNil && t < 1.3 && partnerBid !== 0) return 0;
  return Math.max(1, Math.round(t - .15));
}

const unseen = (D, p) => { const seen = new Set([...D.played, ...D.trick.map(t => t.c), ...D.hands[p]]); return (c) => !seen.has(c); };
// is this the highest card of its suit anyone could still have?
function boss(c, out) { for (let v = high(c) + 1; v <= 14; v++) if (out(suit(c) * 13 + (v === 14 ? 0 : v - 1))) return false; return true; }

export function sense(D, p = D.turn) {
  const ok = legal(D, p);
  if (ok.length === 1) return ok[0];
  const mate = (p + 2) % 4, s = side(p), out = unseen(D, p);
  const need = D.bids[s] + D.bids[s + 2] - D.won[s] - D.won[s + 2], left = D.hands[p].length;
  const foeNeed = D.bids[1 - s] + D.bids[3 - s] - D.won[1 - s] - D.won[3 - s];
  const nilMe = D.bids[p] === 0 && !D.won[p], nilMate = D.bids[mate] === 0 && !D.won[mate];
  const nilFoe = [1, 3].map(k => (p + k) % 4).find(q => D.bids[q] === 0 && !D.won[q]);
  const count = (c) => D.hands[p].filter(x => suit(x) === suit(c)).length;
  // the other side can still be stopped: worth taking tricks past the bid
  const hungry = need > 0 || (foeNeed > 0 && foeNeed >= left - 1);
  if (!D.trick.length) {
    if (nilMe) return low(ok);
    if (nilFoe != null && need <= 1) return low(ok.filter(c => suit(c) !== SPADE).length ? ok.filter(c => suit(c) !== SPADE) : ok);
    if (nilMate) return top(ok); // keep the lead away from a partner on nil
    if (!hungry) return maxBy(ok, c => -high(c) - (suit(c) === SPADE ? 6 : 0));
    const sure = ok.filter(c => boss(c, out) && (suit(c) === SPADE || ![1, 3].some(k => D.voids[(p + k) % 4][suit(c)])));
    if (sure.length) return maxBy(sure, c => (suit(c) === SPADE ? 0 : 10) - count(c));
    // low from a short suit, to trump it later
    return maxBy(ok, c => -high(c) - count(c) * 1.5 - (suit(c) === SPADE ? 8 : 0));
  }
  const now = winning(D.trick), last = D.trick.length === 3;
  const wins = ok.filter(c => beats(c, now.c)), loses = ok.filter(c => !beats(c, now.c));
  const dump = (a) => maxBy(a, c => (suit(c) === SPADE ? -20 : 0) - high(c) - count(c) * .7);
  if (nilMe) return loses.length ? maxBy(loses, c => high(c) + (suit(c) === SPADE ? 20 : 0)) : low(wins);
  if (nilMate && now.p === mate && wins.length) return top(wins);
  if (nilMate && !last && !D.trick.some(t => t.p === mate) && wins.length) return top(wins);
  if (nilFoe != null && now.p === nilFoe && loses.length) return dump(loses);
  if (!hungry) return loses.length ? maxBy(loses, c => high(c) + (suit(c) === SPADE ? -30 : 0)) : last ? top(wins) : low(wins);
  if (!wins.length) return dump(loses);
  // leave a partner's trick alone when it looks safe
  if (now.p === mate && loses.length && (last || (boss(now.c, out) && (suit(now.c) === SPADE || !D.voids[(p + 1) % 4][suit(now.c)])))) return dump(loses);
  if (last) return low(wins.filter(c => suit(c) !== SPADE).length ? wins.filter(c => suit(c) !== SPADE) : wins);
  const bosses = wins.filter(c => boss(c, out));
  if (suit(wins[0]) === suit(D.trick[0].c) && suit(wins[0]) !== SPADE) return bosses.length ? low(bosses) : D.trick.length === 2 && now.p !== mate ? top(wins) : loses.length ? dump(loses) : low(wins);
  return low(wins); // a trump, as small as will do
}

// Deal the unseen cards out to the others at random, in a way that fits
// everything seat p has seen: hand sizes and suits shown out of.
function imagine(D, p, rnd) {
  const out = unseen(D, p), others = [1, 2, 3].map(k => (p + k) % 4), pool = [];
  for (let c = 0; c < 52; c++) if (out(c)) pool.push(c);
  for (let tryNo = 0; tryNo < 30; tryNo++) {
    const hands = [[], [], [], []], room = D.hands.map(x => x.length);
    hands[p] = D.hands[p].slice();
    const owners = (c) => others.filter(q => !D.voids[q][suit(c)] || tryNo > 25);
    const order = shuffled(pool, rnd).sort((a, b) => owners(a).length - owners(b).length);
    let fits = true;
    for (const c of order) {
      const can = owners(c).filter(q => room[q] > 0);
      if (!can.length) { fits = false; break; }
      let r = rnd() * can.reduce((n, q) => n + room[q], 0), q = can[0];
      for (const k of can) { r -= room[k]; if (r <= 0) { q = k; break; } }
      hands[q].push(c); room[q]--;
    }
    if (fits) return hands;
  }
  return null;
}
// The careful player: tries each card in many imagined hands, plays each out
// with sense(), and keeps the one that leaves its side best off.
export function ponder(D, p, rnd, tries = 30) {
  const ok = legal(D, p);
  if (ok.length === 1) return ok[0];
  const gain = new Map(ok.map(c => [c, 0])), s = side(p);
  for (let k = 0; k < tries; k++) {
    const hands = imagine(D, p, rnd);
    if (!hands) break;
    for (const c of ok) {
      const S = { ...D, hands: hands.slice(), trick: D.trick.slice(), played: D.played.slice(), won: D.won.slice(), voids: D.voids.map(v => v.slice()) };
      play(S, c);
      while (S.phase === 'play') { if (S.trick.length === 4) collect(S); else play(S, sense(S)); }
      const t = tally(S), v = (x) => x.points - x.bags * 9;
      gain.set(c, gain.get(c) + v(t[s]) - v(t[1 - s]));
    }
  }
  const first = sense(D, p);
  gain.set(first, gain.get(first) + 1.5 * tries);
  return ok.reduce((b, c) => gain.get(c) > gain.get(b) ? c : b);
}

// What an animal does. Your partner (seat 2) always tries; on Easy the other
// two bid a trick out now and then as well.
export function animalBid(D, level, rnd) {
  const p = D.turn, n = chooseBid(D.hands[p], D.bids[(p + 2) % 4]);
  if (p === 2 || level === 'hard') return n;
  const off = level === 'easy' ? .5 : .2;
  return rnd() < off ? Math.max(1, Math.min(13, n + (rnd() < .5 ? 1 : -1))) : n;
}
export function animalPlay(D, level, rnd) {
  const p = D.turn;
  if (p === 2) return level === 'easy' ? sense(D) : ponder(D, p, rnd, 12);
  if (level === 'hard' && p === 3) return ponder(D, p, rnd, 24);
  const ok = legal(D);
  return rnd() < LEVELS[level].slip ? ok[Math.floor(rnd() * ok.length)] : sense(D);
}
