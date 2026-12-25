// Rummy for two: the gin kind. Build sets and runs, and go down when what's
// left over is worth ten or less. No DOM, so bots can play it in Node.
// A card is 0 to 51: suit * 13 + rank, ace low (see solitaire/cards.js).
export const LEVELS = {
  easy:   { label: 'Easy',   sub: 'Frog, to 50', foe: 'Frog', art: 'frog', target: 50 },
  medium: { label: 'Medium', sub: 'Fox, to 75',  foe: 'Fox',  art: 'fox',  target: 75 },
  hard:   { label: 'Hard',   sub: 'Owl, to 100', foe: 'Owl',  art: 'owl',  target: 100 },
};
export const HAND = 10, KNOCK = 10, GIN = 20, UNDERCUT = 10;
export const suit = (c) => Math.floor(c / 13), rank = (c) => c % 13;
export const worth = (c) => Math.min(rank(c) + 1, 10);
export const sum = (a) => a.reduce((t, c) => t + worth(c), 0);

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
export function newDeal(seed, n) {
  const r = rng(seed + n * 7919), deck = Array.from({ length: 52 }, (_, i) => i);
  r(); for (let i = 51; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
  const hands = [deck.splice(0, HAND), deck.splice(0, HAND)], pile = [deck.pop()];
  // you go first in the first hand, then it takes turns
  return { n, hands, pile, stock: deck, turn: n % 2, phase: 'draw', took: null, seen: [[], []], goes: 0, end: null };
}

// ---------- sets and runs ----------
// every set and run hiding in a hand, as lists of places in the hand
function groups(hand) {
  const out = [], at = new Map(hand.map((c, i) => [c, i]));
  for (let r = 0; r < 13; r++) {
    const s = [0, 1, 2, 3].map(k => at.get(k * 13 + r)).filter(i => i != null);
    if (s.length >= 3) out.push(s);
    if (s.length === 4) s.forEach(x => out.push(s.filter(y => y !== x)));
  }
  for (let k = 0; k < 4; k++) for (let r = 0; r < 11; r++) {
    const run = [];
    for (let q = r; q < 13 && at.has(k * 13 + q); q++) { run.push(at.get(k * 13 + q)); if (run.length >= 3) out.push(run.slice()); }
  }
  return out.map(ids => ({ ids, bits: ids.reduce((m, i) => m | 1 << i, 0), v: ids.reduce((t, i) => t + worth(hand[i]), 0) }));
}
// each way of laying the groups side by side
function eachSplit(gs, fn, from = 0, bits = 0, used = []) {
  fn(used, bits);
  for (let i = from; i < gs.length; i++) if (!(gs[i].bits & bits)) { used.push(gs[i]); eachSplit(gs, fn, i + 1, bits | gs[i].bits, used); used.pop(); }
}
// The split that leaves the least over: { melds: [[cards]], dead: [cards], left }
export function best(hand) {
  const gs = groups(hand), all = sum(hand); let top = -1, pick = [];
  eachSplit(gs, (used) => { const v = used.reduce((t, g) => t + g.v, 0); if (v > top) { top = v; pick = used.slice(); } });
  const inGroup = new Set(pick.flatMap(g => g.ids));
  return { melds: pick.map(g => g.ids.map(i => hand[i])), dead: hand.filter((_, i) => !inGroup.has(i)), left: all - Math.max(0, top) };
}
export function leftOver(hand) {
  const gs = groups(hand); if (!gs.length) return sum(hand);
  let top = 0; eachSplit(gs, (used) => { let v = 0; for (const g of used) v += g.v; if (v > top) top = v; });
  return sum(hand) - top;
}
// can card c be added to this meld?
export function fits(meld, c) {
  if (rank(meld[0]) === rank(meld[1])) return meld.length < 4 && rank(c) === rank(meld[0]) && !meld.includes(c);
  const rs = meld.map(rank);
  return suit(c) === suit(meld[0]) && (rank(c) === Math.min(...rs) - 1 || rank(c) === Math.max(...rs) + 1);
}
// add loose cards to someone else's melds, dearest first, until none fit
export function layOff(dead, melds) {
  const m = melds.map(x => x.slice()), rest = dead.slice().sort((a, b) => worth(b) - worth(a)), laid = [];
  for (let go = true; go;) { go = false; for (const c of rest) { const k = m.findIndex(x => fits(x, c)); if (k >= 0) { m[k].push(c); rest.splice(rest.indexOf(c), 1); laid.push({ c, k }); go = true; break; } } }
  return { rest, laid, left: sum(rest) };
}
// the defender's best split, counting what can be laid off
function answer(hand, melds) {
  let out = null;
  eachSplit(groups(hand), (used, bits) => {
    const l = layOff(hand.filter((_, i) => !(bits >> i & 1)), melds);
    if (!out || l.left < out.left) out = { melds: used.map(g => g.ids.map(i => hand[i])), dead: l.rest, laid: l.laid, left: l.left };
  });
  return out;
}

// ---------- play ----------
export function draw(D, fromPile) {
  const p = D.turn, c = fromPile ? D.pile.pop() : D.stock.pop();
  D.hands[p].push(c); D.took = fromPile ? c : null;
  if (fromPile) D.seen[p].push(c);
  D.phase = 'discard';
  return c;
}
// what would be left over after throwing card c
export const after = (hand, c) => leftOver(hand.filter(x => x !== c));
export function discard(D, c, down = false) {
  const p = D.turn;
  D.hands[p] = D.hands[p].filter(x => x !== c); D.seen[p] = D.seen[p].filter(x => x !== c);
  D.pile.push(c); D.took = null; D.goes++;
  if (down) { D.phase = 'done'; D.end = settle(D, p); return; }
  // two cards left in the stock: nobody won this one
  if (D.stock.length <= 2) { D.phase = 'done'; D.end = { kind: 'draw', by: -1, winner: -1, points: 0 }; return; }
  D.turn = 1 - p; D.phase = 'draw';
}
function settle(D, by) {
  const a = best(D.hands[by]), d = a.left ? answer(D.hands[1 - by], a.melds) : { ...best(D.hands[1 - by]), laid: [] };
  const shown = []; shown[by] = { ...a, laid: [] }; shown[1 - by] = d;
  if (!a.left) return { kind: 'gin', by, winner: by, points: GIN + d.left, shown };
  if (d.left <= a.left) return { kind: 'undercut', by, winner: 1 - by, points: UNDERCUT + a.left - d.left, shown };
  return { kind: 'knock', by, winner: by, points: d.left - a.left, shown };
}

// ---------- the animals ----------
// They know their own hand, the pile they've watched build up, and any card
// you took from it. Never your hand or the stock.
const SENSE = {
  easy:   { miss: .3, near: .5, wary: 0,  slip: .3, down: () => 4 },
  medium: { miss: 0,  near: .9, wary: .5, slip: .08, down: (g) => g < 14 ? 8 : 5 },
  hard:   { miss: 0,  near: 1.1, wary: 1.4, slip: 0, down: (g) => g < 20 ? 10 : 6 },
};
// how much a card would help someone who is known to hold `held`
function danger(c, held, gone) {
  let v = 0;
  for (const h of held) { if (rank(h) === rank(c)) v += 3; else if (suit(h) === suit(c) && Math.abs(rank(h) - rank(c)) <= 2) v += 3; }
  // the more of a card's neighbours have gone, the safer it is
  let live = 0;
  for (let k = 0; k < 4; k++) { const x = k * 13 + rank(c); if (x !== c && !gone.has(x)) live++; }
  for (const d of [-2, -1, 1, 2]) { const r = rank(c) + d; if (r >= 0 && r < 13 && !gone.has(suit(c) * 13 + r)) live += .5; }
  return v + live * .5;
}
export function wantsPile(D, level, r = () => .5) {
  const p = D.turn, hand = D.hands[p], c = D.pile.at(-1), S = SENSE[level];
  if (c == null || r() < S.miss) return false;
  const now = leftOver(hand), withC = [...hand, c];
  const b = best(withC);
  if (!b.melds.some(m => m.includes(c))) return false;
  return Math.min(...hand.map(x => after(withC, x))) < now;
}
// which card to throw, and whether to go down with it: { c, down }
export function chooseDiscard(D, level, r = () => .5) {
  const p = D.turn, hand = D.hands[p], S = SENSE[level], gone = new Set([...hand, ...D.pile]);
  const unseen = []; for (let c = 0; c < 52; c++) if (!gone.has(c) && !D.seen[1 - p].includes(c)) unseen.push(c);
  let pick = null;
  const slip = r() < S.slip;
  for (const c of hand) {
    if (c === D.took) continue;
    const rest = hand.filter(x => x !== c), left = leftOver(rest);
    // what an average card from the stock would take off
    let gain = 0;
    if (left) for (const u of unseen) gain += Math.max(0, left + worth(u) - leftOver([...rest, u]));
    const v = left - S.near * gain / unseen.length * 2.2 + S.wary * danger(c, D.seen[1 - p], gone) * .6 + (slip ? r() * 14 : 0);
    if (!pick || v < pick.v) pick = { c, v, left };
  }
  // going down is judged on the lowest hand it could go down with
  let low = null;
  for (const c of hand) { if (c === D.took) continue; const left = after(hand, c); if (!low || left < low.left) low = { c, left }; }
  if (low.left === 0 || low.left <= S.down(D.goes)) return { c: low.c, down: true };
  return { c: pick.c, down: false };
}
