// Hearts rules and the animals' card sense, kept free of the DOM.
//
// Seats run clockwise: 0 is you, 1 is on your left, 2 across, 3 on your
// right. Cards are 0..51 as in solitaire/cards.js (spades, hearts, diamonds,
// clubs; ace first), but aces are high here.
export const suit = (c) => Math.floor(c / 13);
export const high = (c) => (c % 13 === 0 ? 14 : c % 13 + 1); // 2..14
export const SPADE = 0, HEART = 1, DIAMOND = 2, CLUB = 3;
export const QUEEN = 11, TWO_CLUBS = 40;
export const points = (c) => c === QUEEN ? 13 : suit(c) === HEART ? 1 : 0;
export const sum = (cards) => cards.reduce((n, c) => n + points(c), 0);

// slip: how often an animal plays any old card instead of its best one
export const LEVELS = {
  easy:   { label: 'Easy',   sub: 'to 40', target: 40, slip: .6 },
  medium: { label: 'Medium', sub: 'to 60', target: 60, slip: .35 },
  hard:   { label: 'Hard',   sub: 'to 80', target: 80, slip: .18 },
};
// who each deal's three cards go to: left, right, across, then keep
export const PASS = [1, 3, 2, 0];

export function rng(seed) {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6D2B79F5) >>> 0;
    let t = Math.imul(a ^ (a >>> 15), a | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function shuffled(a, rnd) {
  a = a.slice();
  for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
  return a;
}

// One deal. `voids[p][s]` is true once player p has shown out of suit s, and
// `given[p]` lists the cards p passed on (p knows where those went).
export function newDeal(seed, n) {
  const d = shuffled([...Array(52).keys()], rng(seed + n * 7919));
  return {
    n, dir: PASS[n % 4], phase: PASS[n % 4] ? 'pass' : 'play',
    hands: [0, 1, 2, 3].map(p => d.slice(p * 13, p * 13 + 13)),
    trick: [], turn: -1, broken: false, played: [], took: [[], [], [], []], last: null,
    voids: [0, 1, 2, 3].map(() => [false, false, false, false]), given: [[], [], [], []],
  };
}
export function begin(D) { D.phase = 'play'; D.turn = D.hands.findIndex(x => x.includes(TWO_CLUBS)); }

// Everyone passes at once. `picks` holds each seat's three cards.
export function passCards(D, picks) {
  picks.forEach((cs, p) => { D.hands[p] = D.hands[p].filter(c => !cs.includes(c)); D.given[p] = cs; });
  picks.forEach((cs, p) => D.hands[(p + D.dir) % 4].push(...cs));
  begin(D);
}

export function legal(D, p = D.turn) {
  const hand = D.hands[p], first = D.played.length + D.trick.length < 4;
  if (!D.trick.length) {
    if (first) return [TWO_CLUBS];
    if (D.broken) return hand;
    const clean = hand.filter(c => suit(c) !== HEART);
    return clean.length ? clean : hand;
  }
  const led = hand.filter(c => suit(c) === suit(D.trick[0].c));
  if (led.length) return led;
  // no points on the first trick, unless there's nothing else
  if (first) { const clean = hand.filter(c => !points(c)); if (clean.length) return clean; }
  return hand;
}
export function play(D, c) {
  const p = D.turn;
  D.hands[p] = D.hands[p].filter(x => x !== c);
  if (D.trick.length && suit(c) !== suit(D.trick[0].c)) D.voids[p][suit(D.trick[0].c)] = true;
  if (points(c)) D.broken = true;
  D.trick.push({ p, c });
  D.turn = D.trick.length < 4 ? (p + 1) % 4 : -1;
}
export function winner(trick) {
  let w = trick[0];
  for (const t of trick) if (suit(t.c) === suit(w.c) && high(t.c) > high(w.c)) w = t;
  return w.p;
}
export function collect(D) {
  const w = winner(D.trick), cs = D.trick.map(t => t.c);
  D.took[w].push(...cs.filter(points));
  D.played.push(...cs);
  D.last = D.trick; D.trick = []; D.turn = w;
  if (!D.hands[w].length) { D.phase = 'done'; D.turn = -1; }
  return w;
}
// Every point has been taken, so nothing left in hand can matter: finish here.
export const settled = (D) => D.phase === 'play' && !D.trick.length && D.took.reduce((n, t) => n + sum(t), 0) === 26;
export function stopEarly(D) {
  D.hands.forEach((x, p) => { D.played.push(...x); D.hands[p] = []; });
  D.phase = 'done'; D.turn = -1;
}
// Points for the deal; taking all 26 gives them to everyone else instead.
export function tally(D) {
  const s = D.took.map(sum), moon = s.indexOf(26);
  return { moon, add: moon < 0 ? s : s.map((_, p) => p === moon ? 0 : 26) };
}

// ---- card sense ------------------------------------------------------------
const maxBy = (a, f) => a.reduce((b, x) => (f(x) > f(b) ? x : b));

export function choosePass(hand) {
  const len = [0, 1, 2, 3].map(s => hand.filter(c => suit(c) === s).length);
  const lowSpades = hand.filter(c => suit(c) === SPADE && high(c) < 12).length;
  const bad = (c) => {
    const s = suit(c), v = high(c);
    if (s === SPADE) return v < 12 ? -5 : lowSpades >= 4 ? 2 : c === QUEEN ? 40 : 30 + v;
    if (s === HEART) return v * 1.4;
    return v + (5 - len[s]) * 1.6; // short suits are worth emptying
  };
  return hand.slice().sort((a, b) => bad(b) - bad(a)).slice(0, 3);
}

// A sound, simple card player: duck when you can, dump trouble when out of
// the suit, keep clear of the queen of spades.
export function sense(D, p = D.turn) {
  const ok = legal(D, p);
  if (ok.length === 1) return ok[0];
  const queenOut = !D.played.includes(QUEEN) && !D.trick.some(t => t.c === QUEEN);
  const hasQueen = D.hands[p].includes(QUEEN);
  if (!D.trick.length) {
    const cost = (c) => {
      const s = suit(c), v = high(c);
      let x = v;
      if (s === SPADE && queenOut) x += c === QUEEN ? 40 : v > 12 ? 25 : hasQueen ? 8 : -3; // flush the queen out
      if (s === HEART) x += 2;
      if (D.played.filter(k => suit(k) === s).length > 7) x += 3; // likely to draw a dump
      return x;
    };
    return maxBy(ok, c => -cost(c));
  }
  const led = suit(D.trick[0].c), top = Math.max(...D.trick.filter(t => suit(t.c) === led).map(t => high(t.c)));
  if (suit(ok[0]) === led) {
    if (led === SPADE && ok.includes(QUEEN) && top > 12) return QUEEN;
    const under = ok.filter(c => high(c) < top && c !== QUEEN), lastSeat = D.trick.length === 3;
    const pts = D.trick.reduce((n, t) => n + points(t.c), 0);
    const safe = ok.filter(c => c !== QUEEN);
    if (lastSeat && !pts && safe.length) return maxBy(safe, high); // a free trick: get rid of a high one
    if (under.length) return maxBy(under, high);
    if (!safe.length) return ok[0];
    if (lastSeat) return maxBy(safe, high);
    if (led === SPADE && queenOut && !hasQueen) return maxBy(safe, c => -high(c));
    // early and clean, a high card is cheap to lose; later, play low and hope
    return D.played.length < 12 && led !== HEART && !pts ? maxBy(safe, high) : maxBy(safe, c => -high(c));
  }
  const left = [0, 1, 2, 3].map(s => D.hands[p].filter(c => suit(c) === s).length);
  return maxBy(ok, c => {
    const s = suit(c), v = high(c);
    if (c === QUEEN) return 100;
    if (s === SPADE && v > 12 && queenOut) return 60 + v;
    if (s === HEART) return 20 + v;
    return v + (4 - Math.min(4, left[s])) * 2;
  });
}

// Deal the unseen cards out to the others at random, in a way that fits
// everything seat p has seen: hand sizes, suits shown out of, cards passed.
function imagine(D, p, rnd) {
  const seen = new Set([...D.played, ...D.trick.map(t => t.c), ...D.hands[p]]);
  const others = [1, 2, 3].map(k => (p + k) % 4);
  const known = D.given[p].filter(c => !seen.has(c)), to = (p + D.dir) % 4;
  const pool = []; for (let c = 0; c < 52; c++) if (!seen.has(c) && !known.includes(c)) pool.push(c);
  for (let tryNo = 0; tryNo < 30; tryNo++) {
    const hands = [[], [], [], []], room = D.hands.map(x => x.length);
    hands[p] = D.hands[p].slice();
    if (known.length) { hands[to] = known.slice(); room[to] -= known.length; }
    // the suits with the fewest possible holders go first
    const owners = (c) => others.filter(q => !D.voids[q][suit(c)] || tryNo > 25);
    const order = shuffled(pool, rnd).sort((a, b) => owners(a).length - owners(b).length);
    let fits = true;
    for (const c of order) {
      const can = owners(c).filter(q => room[q] > 0);
      if (!can.length) { fits = false; break; }
      // weighted by room left, so hands fill evenly
      let r = rnd() * can.reduce((n, q) => n + room[q], 0), q = can[0];
      for (const k of can) { r -= room[k]; if (r <= 0) { q = k; break; } }
      hands[q].push(c); room[q]--;
    }
    if (fits) return hands;
  }
  return null;
}

// The careful player: tries each card in many imagined deals, playing each
// out with sense(), and keeps the one that comes out cheapest.
export function ponder(D, p, rnd, tries = 40) {
  const ok = legal(D, p);
  if (ok.length === 1) return ok[0];
  const cost = new Map(ok.map(c => [c, 0]));
  for (let k = 0; k < tries; k++) {
    const hands = imagine(D, p, rnd);
    if (!hands) break;
    for (const c of ok) {
      const S = { ...D, hands: hands.slice(), trick: D.trick.slice(), played: D.played.slice(), took: D.took.map(t => t.slice()), voids: D.voids.map(v => v.slice()) };
      play(S, c);
      while (S.phase === 'play') { if (S.trick.length === 4) collect(S); else play(S, sense(S)); }
      const { add } = tally(S);
      cost.set(c, cost.get(c) + add[p] - (add[0] + add[1] + add[2] + add[3] - add[p]) / 9);
    }
  }
  // near-ties go to the card common sense likes
  const s = sense(D, p);
  cost.set(s, cost.get(s) - .15 * tries);
  return ok.reduce((b, c) => cost.get(c) < cost.get(b) ? c : b);
}

// What an animal does. On Easy they pass anything and like winning with a big
// card; on Hard they rarely slip, and Owl thinks every card through.
export const OWL = 2;
export function animalPass(hand, level, rnd) {
  return level === 'easy' ? shuffled(hand, rnd).slice(0, 3) : choosePass(hand);
}
export function animalPlay(D, level, rnd) {
  if (level === 'hard' && D.turn === OWL) return ponder(D, D.turn, rnd, 30);
  const ok = legal(D);
  if (level === 'easy' && rnd() < .35) return maxBy(ok, high);
  if (rnd() < LEVELS[level].slip) return ok[Math.floor(rnd() * ok.length)];
  return sense(D);
}
