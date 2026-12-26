// Rattle: five dice, three rolls a turn and thirteen boxes to fill, against an
// animal filling its own. No DOM, so bots can play it in Node.
export const LEVELS = {
  easy:   { label: 'Easy',   sub: 'Frog', foe: 'Frog', art: 'frog' },
  medium: { label: 'Medium', sub: 'Fox',  foe: 'Fox',  art: 'fox' },
  hard:   { label: 'Hard',   sub: 'Owl',  foe: 'Owl',  art: 'owl' },
};
export const ROUNDS = 13, ROLLS = 3, BONUS_AT = 63, BONUS = 35;
export const BOXES = ['Ones', 'Twos', 'Threes', 'Fours', 'Fives', 'Sixes', 'Three alike', 'Four alike', 'Full house', 'Run of four', 'Run of five', 'Five alike', 'Anything'];

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
export const newGame = () => ({ round: 0, who: 0, rolls: 0, dice: [1, 2, 3, 4, 5], keep: [false, false, false, false, false], card: [Array(13).fill(null), Array(13).fill(null)], over: false });

// Each die of each roll comes from the seed alone, whatever was kept, so a
// daily gives everybody the same luck. `D.first` is 1 when the other player
// opens each round, which only happens against a friend.
export function roll(D, seed) {
  const seat = D.first ? 1 - D.who : D.who;
  const r = rng(seed + D.round * 100003 + seat * 7001 + D.rolls * 401); r();
  D.dice = D.dice.map((d, i) => { const v = 1 + Math.floor(r() * 6); return D.rolls && D.keep[i] ? d : v; });
  D.rolls++;
}
export function points(box, dice) {
  const n = [0, 0, 0, 0, 0, 0, 0]; let all = 0;
  for (const d of dice) { n[d]++; all += d; }
  if (box < 6) return n[box + 1] * (box + 1);
  const most = Math.max(...n);
  let run = 0, long = 0; for (let k = 1; k < 7; k++) { run = n[k] ? run + 1 : 0; long = Math.max(long, run); }
  switch (box) {
    case 6: return most >= 3 ? all : 0;
    case 7: return most >= 4 ? all : 0;
    case 8: return most === 5 || (n.includes(3) && n.includes(2)) ? 25 : 0;
    case 9: return long >= 4 ? 30 : 0;
    case 10: return long >= 5 ? 40 : 0;
    case 11: return most === 5 ? 50 : 0;
    default: return all;
  }
}
export const upper = (card) => card.slice(0, 6).reduce((a, v) => a + (v || 0), 0);
export const total = (card) => card.reduce((a, v) => a + (v || 0), 0) + (upper(card) >= BONUS_AT ? BONUS : 0);
export function write(D, box) {
  D.card[D.who][box] = points(box, D.dice);
  D.rolls = 0; D.keep = [false, false, false, false, false];
  if (D.who !== (D.first || 0) && ++D.round === ROUNDS) D.over = true;
  D.who = 1 - D.who;
}

// ---------- playing well ----------
// What each box brings in on average. Filling one is worth its points less
// this, so good boxes aren't spent on poor rolls.
const PAR = [2.1, 5.3, 8.6, 12.2, 15.7, 19.2, 21.7, 13.1, 22.6, 29.5, 32.7, 16.9, 22];
const WITS = {
  easy:   { par: 0,   bonus: 0,   slip: .8, looks: 1 },
  medium: { par: .6,  bonus: .1,  slip: .4, looks: 2 },
  hard:   { par: 1,   bonus: .55, slip: 0,  looks: 2 },
};
const keyOf = (n) => n.reduce((a, v) => a * 6 + v, 0);
// every handful of up to five dice, as counts of each face, by size
const HANDS = [[[0, 0, 0, 0, 0, 0]]];
for (let s = 1; s <= 5; s++) { const seen = new Map(); for (const h of HANDS[s - 1]) for (let f = 0; f < 6; f++) { const t = h.slice(); t[f]++; seen.set(keyOf(t), t); } HANDS.push([...seen.values()]); }
const diceOf = (n) => n.flatMap((c, f) => Array(c).fill(f + 1));
const FULL = HANDS[5].map(n => ({ key: keyOf(n), pts: BOXES.map((_, b) => points(b, diceOf(n))) }));

function boxValue(b, pts, W) { return pts - PAR[b] * W.par + (b < 6 ? (pts - 3 * (b + 1)) * W.bonus : 0); }
export function bestBox(card, dice, level = 'hard') {
  let out = -1, top = -Infinity;
  card.forEach((v, b) => { if (v != null) return; const x = boxValue(b, points(b, dice), WITS[level]); if (x > top) { top = x; out = b; } });
  return out;
}
// expected worth of every handful you could keep, given what a full hand of
// five is worth afterwards
function expect(full) {
  const E = new Map(full);
  for (let s = 4; s >= 0; s--) for (const n of HANDS[s]) { let t = 0; for (let f = 0; f < 6; f++) { n[f]++; t += E.get(keyOf(n)); n[f]--; } E.set(keyOf(n), t / 6); }
  return E;
}
function bestKeep(dice, E) {
  let top = -Infinity, out = 31;
  for (let m = 31; m >= 0; m--) { const n = [0, 0, 0, 0, 0, 0]; dice.forEach((d, i) => { if (m >> i & 1) n[d - 1]++; }); const v = E.get(keyOf(n)); if (v > top + 1e-9) { top = v; out = m; } }
  return { mask: out, v: top };
}
// Which dice to keep, with `left` rolls to come. All five means stop here.
export function chooseKeep(card, dice, left, level = 'hard', r = () => .5) {
  const W = WITS[level], open = card.map((v, b) => v == null ? b : -1).filter(b => b >= 0);
  let E = expect(FULL.map(h => [h.key, Math.max(...open.map(b => boxValue(b, h.pts[b], W)))]));
  if (left > 1 && W.looks > 1) {
    // two rolls away: a full hand is worth its best keep from there
    const next = HANDS[5].map(n => [keyOf(n), bestKeep(diceOf(n), E).v]);
    E = expect(next);
  }
  let { mask } = bestKeep(dice, E);
  if (r() < W.slip) mask ^= 1 << Math.floor(r() * 5);
  return dice.map((_, i) => !!(mask >> i & 1));
}
