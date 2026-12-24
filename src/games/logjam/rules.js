// Logjam: a 6x6 stretch of river full of logs. Each log slides only along its
// own length, and the raft on the third row has to get out on the right.
// No DOM here, so tools and tests can run it in Node.
//
// A log is { x, y, len, v } (v = lies up and down). Log 0 is the raft. `rocks`
// are squares nothing can cross. A position is the list of each log's place
// along its own line.
import { RIVERS } from './rivers.js';

export const N = 6, ROW = 2, OUT = N - 2;

// `par` is how many slides the shortest way out takes. Sliding one log any
// distance is one slide.
export const LEVELS = {
  easy:   { label: 'Easy',   sub: '5–8 slides' },
  medium: { label: 'Medium', sub: '11–16 slides' },
  hard:   { label: 'Hard',   sub: '20 or more' },
};

export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = a + 0x6d2b79f5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}

// how far log `i` can slide from where it is: [lowest, highest] place
export function reach(logs, rocks, pos, i) {
  const g = new Uint8Array(N * N);
  rocks.forEach(r => { g[r] = 1; });
  logs.forEach((l, k) => { if (k !== i) for (let j = 0; j < l.len; j++) g[l.v ? (pos[k] + j) * N + l.x : l.y * N + pos[k] + j] = 1; });
  const l = logs[i], at = (p) => g[l.v ? p * N + l.x : l.y * N + p];
  let lo = pos[i], hi = pos[i];
  while (lo > 0 && !at(lo - 1)) lo--;
  while (hi + l.len < N && !at(hi + l.len)) hi++;
  return [lo, hi];
}

// Every position that can be reached, with how many slides each is from the
// way out. Gives up (null) past `cap` positions.
export function explore(logs, rocks, start, cap = 200000) {
  const n = logs.length, seen = new Map(), states = [], links = [];
  const key = (p) => { let k = 0; for (let i = 0; i < n; i++) k = k * N + p[i]; return k; };
  const add = (p) => { const k = key(p); let i = seen.get(k); if (i == null) { i = states.length; seen.set(k, i); states.push(p); } return i; };
  const g = new Uint8Array(N * N);
  add(Uint8Array.from(start));
  for (let s = 0; s < states.length; s++) {
    if (states.length > cap) return null;
    const p = states[s], out = [];
    g.fill(0);
    for (const r of rocks) g[r] = 1;
    for (let i = 0; i < n; i++) { const l = logs[i], d = l.v ? N : 1; let c = l.v ? p[i] * N + l.x : l.y * N + p[i]; for (let j = 0; j < l.len; j++, c += d) g[c] = 1; }
    for (let i = 0; i < n; i++) {
      const l = logs[i], d = l.v ? N : 1, c = l.v ? l.x : l.y * N;
      for (let q = p[i] - 1; q >= 0 && !g[c + q * d]; q--) { const t = p.slice(); t[i] = q; out.push(add(t)); }
      for (let q = p[i] + 1; q + l.len <= N && !g[c + (q + l.len - 1) * d]; q++) { const t = p.slice(); t[i] = q; out.push(add(t)); }
    }
    links.push(out);
  }
  // slides are reversible, so walking back from every way out gives distances
  const dist = new Int16Array(states.length).fill(-1), queue = [];
  states.forEach((p, i) => { if (p[0] === OUT) { dist[i] = 0; queue.push(i); } });
  for (let q = 0; q < queue.length; q++) for (const j of links[queue[q]]) if (dist[j] < 0) { dist[j] = dist[queue[q]] + 1; queue.push(j); }
  return { states, links, dist, find: (p) => seen.get(key(p)) };
}

// The next slide on a shortest way out: { i, to, left }, or null.
export function bestSlide(logs, rocks, pos) {
  const e = explore(logs, rocks, pos);
  const d = e.dist[0];
  if (d <= 0) return null;
  const next = e.states[e.links[0].find(j => e.dist[j] === d - 1)];
  const i = logs.findIndex((_, k) => next[k] !== pos[k]);
  return { i, to: next[i], left: d };
}

// The rivers are found ahead of time (tools/build-logjam-rivers.mjs), since a
// hard one takes seconds of searching. Each is a string: how many slides it
// needs, then two characters a piece, for its first square and its kind.
export function decode(str) {
  const n = (c) => parseInt(c, 36), logs = [], rocks = [], pos = [];
  for (let i = 1; i < str.length; i += 2) {
    const c = n(str[i]), k = n(str[i + 1]), x = c % N, y = Math.floor(c / N);
    if (k === 4) { rocks.push(c); continue; }
    const v = k > 1; logs.push({ x, y, len: 2 + k % 2, v }); pos.push(v ? y : x);
  }
  return { logs, rocks, pos, par: n(str[0]) };
}
export function newRiver(level, seed) {
  const bank = RIVERS[level];
  return decode(bank[Math.floor(rng(seed)() * bank.length)]);
}
