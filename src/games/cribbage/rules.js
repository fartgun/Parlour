// Cribbage for two. Lay two cards away, play the rest up to 31, then count.
// No DOM, so bots can play it in Node. A card is 0 to 51: suit * 13 + rank,
// ace low (see solitaire/cards.js).
export const LEVELS = {
  easy:   { label: 'Easy',   sub: 'Hedgehog', foe: 'Hedgehog', art: 'hedgehog', target: 61 },
  medium: { label: 'Medium', sub: 'Squirrel', foe: 'Squirrel', art: 'squirrel', target: 121 },
  hard:   { label: 'Hard',   sub: 'Raccoon',  foe: 'Raccoon',  art: 'raccoon',  target: 121 },
};
export const suit = (c) => Math.floor(c / 13), rank = (c) => c % 13;
export const worth = (c) => Math.min(rank(c) + 1, 10);
const sum = (a) => a.reduce((t, c) => t + worth(c), 0);
const JACK = 10;

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

// ---------- counting ----------
// Every way a hand scores, one item each, in the order you'd say them aloud:
// { kind, cards, pts }. The items always add up to the hand's score.
export function countHand(hand, starter, isCrib = false) {
  const all = [...hand, starter], out = [], n = all.length;
  const byRank = (a, b) => rank(a) - rank(b) || a - b;
  const fifteens = [];
  for (let m = 1; m < 1 << n; m++) {
    const cards = all.filter((_, i) => m >> i & 1);
    if (cards.length > 1 && sum(cards) === 15) fifteens.push(cards.sort(byRank));
  }
  fifteens.sort((a, b) => a.length - b.length || byRank(a[0], b[0]));
  for (const cards of fifteens) out.push({ kind: 'fifteen', cards, pts: 2 });
  const at = Array.from({ length: 13 }, (_, r) => all.filter(c => rank(c) === r).sort((a, b) => a - b));
  for (const same of at) if (same.length > 1) out.push({ kind: ['pair', 'three', 'four'][same.length - 2], cards: same, pts: same.length * (same.length - 1) });
  for (let r = 0; r < 13; r++) {
    if (!at[r].length || (r && at[r - 1].length)) continue;
    let end = r; while (end + 1 < 13 && at[end + 1].length) end++;
    if (end - r < 2) continue;
    let runs = [[]];
    for (let k = r; k <= end; k++) runs = runs.flatMap(run => at[k].map(c => [...run, c]));
    for (const cards of runs) out.push({ kind: 'run', cards, pts: cards.length });
  }
  if (hand.every(c => suit(c) === suit(hand[0]))) {
    if (suit(starter) === suit(hand[0])) out.push({ kind: 'flush', cards: all, pts: 5 });
    else if (!isCrib) out.push({ kind: 'flush', cards: hand.slice(), pts: 4 });
  }
  const jack = hand.find(c => rank(c) === JACK && suit(c) === suit(starter));
  if (jack != null) out.push({ kind: 'jack', cards: [jack, starter], pts: 1 });
  return out;
}
// the same number, quickly: the animals ask for it thousands of times
export function score(hand, starter, isCrib = false) {
  const n = hand.length, R = [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0], ways = new Array(16).fill(0);
  ways[0] = 1; let pts = 0;
  for (let i = 0; i <= n; i++) {
    const c = i < n ? hand[i] : starter; if (c == null) continue;
    R[c % 13]++;
    const w = worth(c);
    for (let s = 15; s >= w; s--) ways[s] += ways[s - w];
  }
  pts += ways[15] * 2;
  let len = 0, times = 1;
  for (let r = 0; r <= 13; r++) {
    const k = r < 13 ? R[r] : 0;
    pts += k * (k - 1);
    if (k) { len++; times *= k; } else { if (len > 2) pts += len * times; len = 0; times = 1; }
  }
  const s0 = suit(hand[0]);
  if (n === 4 && hand.every(c => suit(c) === s0)) { if (starter != null && suit(starter) === s0) pts += 5; else if (!isCrib) pts += 4; }
  if (starter != null && hand.some(c => rank(c) === JACK && suit(c) === suit(starter))) pts++;
  return pts;
}
// What the last card of a row scores as it's played: [{ kind, cards, pts }]
export function playScore(row) {
  const out = [], total = sum(row), last = row.at(-1);
  if (total === 15) out.push({ kind: 'fifteen', cards: row.slice(), pts: 2 });
  if (total === 31) out.push({ kind: 'thirtyone', cards: row.slice(), pts: 2 });
  let same = 1; while (same < row.length && rank(row[row.length - 1 - same]) === rank(last)) same++;
  if (same > 1) out.push({ kind: ['pair', 'three', 'four'][same - 2], cards: row.slice(-same), pts: same * (same - 1) });
  for (let k = row.length; k > 2; k--) {
    const rs = row.slice(-k).map(rank).sort((a, b) => a - b);
    if (rs.every((r, i) => !i || r === rs[i - 1] + 1)) { out.push({ kind: 'run', cards: row.slice(-k), pts: k }); break; }
  }
  return out;
}

// ---------- a hand of cribbage ----------
// phase: 'lay' (two cards each to the crib), 'play' (up to 31), 'show' (the
// counts, `step` 0 to 2: the other hand, the dealer's hand, the crib), 'done'.
// Player 0 is you. Cutting for the first deal is a coin toss from the seed.
export function newDeal(seed, n) {
  const r = rng(seed + n * 7919), deck = Array.from({ length: 52 }, (_, i) => i);
  r(); for (let i = 51; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [deck[i], deck[j]] = [deck[j], deck[i]]; }
  const dealer = (Math.floor(rng(seed ^ 0x5bd1)() * 2) + n) % 2;
  return { n, dealer, hands: [deck.slice(0, 6), deck.slice(6, 12)], start: deck[12], cut: false, crib: [], left: [[], []],
    row: [], table: [], turn: 1 - dealer, phase: 'lay', step: 0, goes: 0 };
}
// both sides have chosen: the crib is made and the starter card turned up.
// Returns the points it scores, as [{ p, kind, cards, pts }].
export function lay(D, mine, theirs) {
  D.crib = [...mine, ...theirs];
  D.hands = [D.hands[0].filter(c => !mine.includes(c)), D.hands[1].filter(c => !theirs.includes(c))];
  D.left = D.hands.map(h => h.slice());
  D.cut = true; D.phase = 'play'; D.turn = 1 - D.dealer;
  return rank(D.start) === JACK ? [{ p: D.dealer, kind: 'heels', cards: [D.start], pts: 2 }] : [];
}
export const total = (D) => sum(D.row);
export const canPlay = (D, p) => D.left[p].filter(c => total(D) + worth(c) <= 31);
// Play a card. Returns what happened, in order: { p, kind, cards, pts } for
// points, and { p, kind: 'go' } when p can't follow and the other goes on.
export function play(D, c) {
  const p = D.turn, q = 1 - p, out = [];
  D.left[p] = D.left[p].filter(x => x !== c);
  D.row.push(c); D.table.push({ c, p }); D.goes++;
  for (const s of playScore(D.row)) out.push({ p, ...s });
  const over = !D.left[0].length && !D.left[1].length, full = total(D) === 31;
  if (full || over || (!canPlay(D, q).length && !canPlay(D, p).length)) {
    if (!full) out.push({ p, kind: over ? 'last' : 'lastgo', cards: [c], pts: 1 });
    out.push({ p, kind: 'clear' });
    D.row = []; D.turn = D.left[q].length ? q : p;
    if (over) { D.phase = 'show'; D.step = 0; }
  } else if (canPlay(D, q).length) D.turn = q;
  else out.push({ p: q, kind: 'go' });
  return out;
}
// whose cards are counted at each step of the show
export function showing(D, step = D.step) {
  const p = step === 0 ? 1 - D.dealer : D.dealer, crib = step === 2;
  const cards = crib ? D.crib : D.hands[p], items = countHand(cards, D.start, crib);
  return { p, crib, cards, items, pts: items.reduce((t, i) => t + i.pts, 0) };
}

// ---------- the animals ----------
// They know their own cards, the starter once it's up and what has been
// played. Never your hand or what you laid away.
// slip: how often they pick on a whim; blur: how roughly they judge a throw;
// crib: whether they think about whose crib it is; ahead: whether they think
// about what you could play next.
export const WITS = {
  easy:   { slip: .42, blur: 6.5,  crib: 0,  ahead: 0 },
  medium: { slip: .06, blur: 1.6, crib: .7, ahead: .6 },
  hard:   { slip: 0,   blur: 0,   crib: 1,  ahead: 1 },
};
// What two thrown cards are worth in a crib on average, by rank, times 100:
// [own crib, the other side's]. Built by tools/build-crib-table.mjs.
const CRIB = [[[514,399,416,529,542,365,357,367,329,330,360,330,328],[399,542,674,429,538,377,369,352,361,342,369,339,336],[416,674,562,451,600,362,351,375,357,347,375,346,344],[529,429,451,546,645,369,352,374,358,344,373,343,343],[542,538,600,645,872,658,597,543,542,654,687,655,649],[365,377,362,369,658,557,457,444,498,309,334,305,302],[357,369,351,352,597,457,554,631,376,300,335,304,302],[367,352,375,374,543,444,631,522,457,370,335,313,309],[329,361,357,358,542,498,376,457,499,407,390,295,296],[330,342,347,344,654,309,300,370,407,460,438,326,271],[360,369,375,373,687,334,335,335,390,438,525,467,384],[330,339,346,343,655,305,304,313,295,326,467,452,330],[328,336,344,343,649,302,302,309,296,271,384,330,442]],[[586,460,466,555,600,482,474,480,454,426,448,413,405],[460,598,678,499,601,489,486,481,457,433,453,419,408],[466,678,631,559,660,469,487,478,449,433,454,422,409],[555,499,559,636,715,531,466,478,459,432,453,420,411],[600,601,660,715,907,750,691,623,611,721,742,704,699],[482,489,469,531,750,687,628,574,616,431,452,421,410],[474,486,487,466,691,628,686,757,516,429,458,424,415],[480,481,478,478,623,574,757,646,568,491,454,426,416],[454,457,449,459,611,616,516,568,616,532,487,406,398],[426,433,433,432,721,431,429,491,532,579,527,430,371],[448,453,454,453,742,452,458,454,487,527,620,511,452],[413,419,422,420,704,421,424,426,406,430,511,547,415],[405,408,409,411,699,410,415,416,398,371,452,415,529]]];
const cribWorth = (a, b, own) => CRIB[own ? 0 : 1][rank(a)][rank(b)] / 100;

// every pair that could be thrown, best first: { away, keep, hand, v },
// where `hand` is what the four kept cards average with a starter
export function throws(hand, own, W = WITS.hard) {
  const rest = []; for (let c = 0; c < 52; c++) if (!hand.includes(c)) rest.push(c);
  const out = [];
  for (let i = 0; i < 6; i++) for (let j = i + 1; j < 6; j++) {
    const keep = hand.filter((_, k) => k !== i && k !== j), away = [hand[i], hand[j]];
    let v = 0; for (const s of rest) v += score(keep, s);
    out.push({ away, keep, hand: v / rest.length, v: v / rest.length + (own ? 1 : -1) * W.crib * cribWorth(away[0], away[1], own) });
  }
  return out.sort((a, b) => b.v - a.v);
}
export function chooseThrow(D, p, level, r = () => .5) {
  const W = WITS[level], list = throws(D.hands[p], D.dealer === p, W);
  if (W.blur) for (const t of list) t.v += (r() - .5) * 2 * W.blur;
  return list.sort((a, b) => b.v - a.v)[0].away;
}
// which card to play: { c, pts }
export function choosePlay(D, level, r = () => .5) {
  const p = D.turn, W = WITS[level], can = canPlay(D, p);
  if (r() < W.slip) { const c = can[Math.floor(r() * can.length)]; return { c, pts: gain(D.row, c) }; }
  const seen = new Set([...D.hands[p], ...D.table.map(t => t.c), D.start]);
  const unseen = []; for (let c = 0; c < 52; c++) if (!seen.has(c)) unseen.push(c);
  const theirs = D.left[1 - p].length;
  let best = null;
  for (const c of can) {
    const row = [...D.row, c], t = sum(row), pts = gain(D.row, c), mine = D.left[p].filter(x => x !== c);
    let v = pts;
    if (W.ahead && theirs && t < 31) {
      // what the other side could make of it, and what that leaves for us
      let risk = 0, stuck = 0;
      const odds = Math.min(1, theirs / unseen.length * 1.5);
      for (const u of unseen) {
        if (t + worth(u) > 31) { stuck++; continue; }
        const g = gain(row, u); if (!g) continue;
        const back = Math.max(0, ...mine.filter(m => t + worth(u) + worth(m) <= 31).map(m => gain([...row, u], m)));
        risk += (g - back * .6) * odds;
      }
      v -= W.ahead * risk;
      v += W.ahead * Math.pow(stuck / unseen.length, theirs) * (mine.some(m => t + worth(m) <= 31) ? 1.6 : .9);
    }
    // small cards are worth holding back for the end of a row, and fives
    // are worth not leading
    if (W.ahead) v += worth(c) * .03 - (!D.row.length && worth(c) === 5 ? 1 : 0) + (!D.row.length && worth(c) < 5 && mine.some(m => rank(m) === rank(c)) ? .5 : 0);
    else v += worth(c) * .01;
    if (!best || v > best.v) best = { c, v, pts };
  }
  return { c: best.c, pts: best.pts };
}
export const gain = (row, c) => playScore([...row, c]).reduce((t, s) => t + s.pts, 0);
