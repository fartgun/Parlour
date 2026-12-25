// Makes the boards for Trails (src/games/trails/boards.js): every one has
// exactly one way to join all the pairs and cover every square, which is too
// slow to check while someone waits. Run: node tools/build-trails.mjs
// Each board is kept as links: two bits a square (joined to the right, joined
// below), three squares to a letter. Adding boards to the end is safe;
// remaking them only changes which board a daily shows.
import fs from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

const SETS = { easy: { n: 5, pairs: [4, 5], count: 300 }, medium: { n: 7, pairs: [6, 7], count: 400 }, hard: { n: 9, pairs: [8, 9], count: 400 } };
const CODE = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_';
const rnd = (k) => Math.floor(Math.random() * k);
const near = (i, n) => { const r = Math.floor(i / n), c = i % n, o = []; if (r) o.push(i - n); if (c) o.push(i - 1); if (c < n - 1) o.push(i + 1); if (r < n - 1) o.push(i + n); return o; };

// a random path through every square: start with a snake and keep re-tying its ends
function tour(n) {
  let p = Array.from({ length: n * n }, (_, i) => { const r = Math.floor(i / n), c = i % n; return r * n + (r % 2 ? n - 1 - c : c); });
  for (let k = 0; k < n * n * 14; k++) {
    if (rnd(2)) p.reverse();
    const opts = near(p[0], n).filter(j => j !== p[1]), at = p.indexOf(opts[rnd(opts.length)]);
    if (at > 0) p = [...p.slice(0, at).reverse(), ...p.slice(at)];
  }
  return p;
}
function cut(p, k, n) {
  // no trail runs beside itself (it could take a short cut), none is tiny
  const okay = (seg) => seg.length >= 3 && seg.every((a, i) => near(a, n).every(b => { const j = seg.indexOf(b); return j < 0 || Math.abs(i - j) === 1; }));
  const out = [];
  let at = 0;
  for (let s = 0; s < k; s++) {
    const left = k - s - 1, most = p.length - at - left * 3;
    let len = 3;
    while (len < most && okay(p.slice(at, at + len + 1))) len++;
    if (!left) { if (!okay(p.slice(at))) return null; out.push(p.slice(at)); break; }
    const share = (p.length - at) / (left + 1);
    len = Math.max(3, Math.min(len, Math.round(share * (.75 + Math.random() * .9))));
    const seg = p.slice(at, at + len);
    if (!okay(seg)) return null;
    out.push(seg); at += len;
  }
  return out;
}
// How many ways are there to join the pairs and cover the board? Stops at 2.
// Sweeps the board square by square, keeping only what crosses the edge of
// the swept part: which trail each crossing belongs to, or its other end.
export function ways(n, ends) {
  const colour = Array(n * n).fill(0);
  ends.forEach(([a, b], k) => { colour[a] = colour[b] = k + 1; });
  const K = ends.length;
  let states = new Map([[Array(n + 1).fill(0).join(), 1]]);
  const tidy = (s) => { const m = new Map(); return s.map(v => v <= K ? v : m.get(v) ?? (m.set(v, K + 1 + m.size), m.get(v))).join(); };
  for (let i = 0; i < n * n; i++) {
    const next = new Map(), r = Math.floor(i / n), c = i % n;
    const put = (s, w) => { const key = tidy(s); next.set(key, Math.min(2, (next.get(key) || 0) + w)); };
    for (const [key, w] of states) {
      const s = key.split(',').map(Number);
      // plug c is what comes down into this square; plug n is what comes from the left
      const up = s[c], left = s[n], t = colour[i];
      const base = s.slice(); base[c] = 0; base[n] = 0;
      const out = (v) => { if (r < n - 1) { const q = base.slice(); q[c] = v; put(q, w); } if (c < n - 1) { const q = base.slice(); q[n] = v; put(q, w); } };
      const swap = (q, from, to) => q.map(v => v === from ? to : v);
      if (t) {
        if (up && left) continue;
        const v = up || left;
        if (!v) out(t);
        else if (v <= K) { if (v === t) put(base, w); }
        else put(swap(base, v, t), w);
      } else if (!up && !left) {
        if (r < n - 1 && c < n - 1) { const q = base.slice(); q[c] = q[n] = 99; put(q, w); }
      } else if (up && left) {
        if (up <= K && left <= K) { if (up === left) put(base, w); }
        else if (up !== left) { const from = up > K ? up : left, to = up > K ? left : up; put(swap(base, from, to), w); }
      } else out(up || left);
    }
    states = next;
    if (!states.size) return 0;
  }
  return states.get(Array(n + 1).fill(0).join()) || 0;
}
function pack(n, trails) {
  const bits = Array(n * n).fill(0);
  trails.forEach(t => t.forEach((a, i) => { const b = t[i + 1]; if (b === undefined) return; const lo = Math.min(a, b); bits[lo] |= Math.abs(a - b) === 1 ? 1 : 2; }));
  let s = '';
  for (let i = 0; i < bits.length; i += 3) s += CODE[bits[i] | (bits[i + 1] || 0) << 2 | (bits[i + 2] || 0) << 4];
  return s;
}
if (isMainThread) {
  const out = {};
  for (const [level, { n, count }] of Object.entries(SETS)) {
    const t0 = Date.now(), found = new Set();
    const ws = Array.from({ length: 4 }, () => new Worker(new URL(import.meta.url), { workerData: level }));
    await new Promise(done => ws.forEach(w => w.on('message', b => { if (found.size < count) found.add(b); if (found.size >= count) done(); })));
    await Promise.all(ws.map(w => w.terminate()));
    out[level] = [...found];
    console.log(level, n, found.size, Date.now() - t0, 'ms');
  }
  fs.writeFileSync(new URL('../src/games/trails/boards.js', import.meta.url), `// Made by tools/build-trails.mjs: boards with one answer each.\nexport const BOARDS = {\n${Object.entries(out).map(([k, v]) => `  ${k}: '${v.join(' ')}',`).join('\n')}\n};\n`);
} else {
  const { n, pairs } = SETS[workerData];
  for (;;) {
    const p = tour(n);
    for (let t = 0; t < 30; t++) {
      const trails = cut(p, pairs[rnd(2)], n);
      if (trails && ways(n, trails.map(s => [s[0], s.at(-1)])) === 1) { parentPort.postMessage(pack(n, trails)); break; }
    }
  }
}
