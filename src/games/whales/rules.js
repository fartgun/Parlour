// Whale Watch: both sides hide sea animals under a grid of waves and take
// turns to look. Seeing part of one earns another look. The animals only use
// what they have seen, never where yours are.
import { rng, draw, pick } from '../../core/dice.js';

// pods: the animals in each sea, by length
export const LEVELS = {
  easy:   { label: 'Easy',   sub: 'Penguin', foe: 'Penguin', art: 'penguin', n: 7, pods: [4, 3, 2, 2] },
  medium: { label: 'Medium', sub: 'Octopus', foe: 'Octopus', art: 'octopus', n: 8, pods: [4, 3, 3, 2, 2] },
  hard:   { label: 'Hard',   sub: 'Dragon', foe: 'Dragon', art: 'dragon', n: 9, pods: [5, 4, 3, 3, 2] },
};
export const NAMES = { 2: 'otter', 3: 'seal', 4: 'dolphin', 5: 'whale' };
export function cellsOf(n, a) { return Array.from({ length: a.len }, (_, k) => a.at + k * (a.down ? n : 1)); }
const fitsIn = (n, a) => a.at >= 0 && (a.down ? Math.floor(a.at / n) + a.len <= n : (a.at % n) + a.len <= n) && a.at < n * n;
export function fits(n, pods, a, skip = -1) {
  if (!fitsIn(n, a)) return false;
  const taken = new Set(pods.flatMap((p, i) => i === skip ? [] : cellsOf(n, p)));
  return cellsOf(n, a).every(c => !taken.has(c));
}
export function scatter(n, lens, S) {
  for (;;) {
    const pods = [];
    for (const len of lens) for (let t = 0; t < 200; t++) {
      const a = { len, down: draw(S) < .5, at: Math.floor(draw(S) * n * n) };
      if (fits(n, pods, a)) { pods.push(a); break; }
    }
    if (pods.length === lens.length) return pods;
  }
}
// pods[who] are the animals `who` has hidden; seen[who] the squares `who` has
// looked at in the other sea
// `two`: two people, so the second hides theirs as well, once the first is ready
export function newGame(seed, level, { two = false } = {}) {
  const { n, pods } = LEVELS[level], S = { n, seed, phase: 'hide', turn: 0, seen: [[], []], over: null, ...(two ? { two } : {}) };
  S.pods = [scatter(n, pods, S), scatter(n, pods, S)];
  return S;
}
const podAt = (S, sea, c) => S.pods[sea].find(a => cellsOf(S.n, a).includes(c));
export const isHit = (S, who, c) => !!podAt(S, 1 - who, c);
export const spotted = (S, who, a) => cellsOf(S.n, a).every(c => S.seen[who].includes(c));
export const found = (S, who) => S.pods[1 - who].filter(a => spotted(S, who, a)).length;
export function moves(S) {
  if (S.over) return [];
  if (S.phase === 'hide') return [{ ready: 1 }, { shuffle: 1 }];
  return [...Array(S.n * S.n).keys()].filter(c => !S.seen[S.turn].includes(c));
}
// {shuffle}, {put, a} (move your put-th animal) and {ready} while hiding, then
// the number of a square to look at
export function play(S, m) {
  if (m.put != null ? S.phase !== 'hide' || S.pods[S.turn][m.put]?.len !== m.a.len || !fits(S.n, S.pods[S.turn], m.a, m.put) : !moves(S).some(x => JSON.stringify(x) === JSON.stringify(m))) throw new Error('Not a legal move');
  const N = { ...S, last: null }, mine = (pods) => S.pods.map((p, k) => k === S.turn ? pods : p);
  if (m.shuffle) { N.pods = mine(scatter(S.n, S.pods[S.turn].map(a => a.len), N)); return N; }
  if (m.put != null) { N.pods = mine(S.pods[S.turn].map((a, i) => i === m.put ? m.a : a)); return N; }
  if (m.ready) { if (S.two && !S.turn) N.turn = 1; else { N.phase = 'look'; N.turn = 0; } return N; }
  const who = S.turn, a = podAt(S, 1 - who, m);
  N.seen = S.seen.slice(); N.seen[who] = [...S.seen[who], m];
  N.last = { who, c: m };
  if (!a) N.turn = 1 - who;
  else if (found(N, who) === S.pods[1 - who].length) N.over = { win: who };
  return N;
}

// ---- choosing where to look ----------------------------------------------------
export function bot(S, level, rnd) {
  if (S.phase === 'hide') return { ready: 1 };
  const { n } = S, me = S.turn, seen = new Set(S.seen[me]), all = S.pods[1 - me];
  // What it knows: squares seen, which had something, and whole animals found.
  const done = new Set(all.filter(a => spotted(S, me, a)).flatMap(a => cellsOf(n, a)));
  const lens = all.filter(a => !spotted(S, me, a)).map(a => a.len);
  const open = new Set(S.seen[me].filter(c => isHit(S, me, c) && !done.has(c)));
  const can = moves(S);
  if (level === 'easy') {
    const near = [...open].flatMap(c => [c % n ? c - 1 : -1, c % n < n - 1 ? c + 1 : -1, c - n, c + n]).filter(c => can.includes(c));
    return near.length && rnd() < .8 ? pick(near, rnd) : pick(can, rnd);
  }
  if (level === 'medium' && !open.size && rnd() < .45) return pick(can, rnd);
  // count the ways each animal still hidden could lie across each square
  const w = Array(n * n).fill(0);
  for (const len of lens) for (const down of [false, true]) for (let at = 0; at < n * n; at++) {
    const a = { len, down, at }; if (!fitsIn(n, a)) continue;
    const cells = cellsOf(n, a); let hits = 0, ok = true;
    for (const c of cells) { if (open.has(c)) hits++; else if (seen.has(c)) { ok = false; break; } }
    if (!ok || (open.size && !hits)) continue;
    for (const c of cells) if (!seen.has(c)) w[c] += open.size ? 20 ** hits : 1;
  }
  const best = Math.max(...can.map(c => w[c]));
  return pick(can.filter(c => w[c] === best), rnd);
}
