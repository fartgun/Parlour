// Finds the rivers Logjam ships with and writes src/games/logjam/rivers.js.
// Run: node tools/build-logjam-rivers.mjs   (about five minutes, on every core)
import { writeFileSync } from 'node:fs';
import os from 'node:os';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';

const N = 6, ROW = 2, OUT_FILE = new URL('../src/games/logjam/rivers.js', import.meta.url);
const LEVELS = {
  easy:   { count: 400, par: [5, 8],   logs: [7, 9],   rocks: 0 },
  medium: { count: 400, par: [11, 16], logs: [9, 11],  rocks: 0 },
  hard:   { count: 400, par: [20, 35], logs: [10, 12], rocks: 1 },
};

if (isMainThread) {

  const cores = os.cpus().length, found = {};
  for (const level of Object.keys(LEVELS)) {
    const want = LEVELS[level].count;
    const lists = await Promise.all(Array.from({ length: cores }, (_, k) => new Promise((ok, no) => {
      const w = new Worker(new URL(import.meta.url), { workerData: { level, k, cores, want: Math.ceil(want / cores) } });
      w.on('message', ok); w.on('error', no);
    })));
    found[level] = [...new Set(lists.flat())].slice(0, want);
    console.log(level, found[level].length);
  }
  const line = (k) => `  ${k}: '${found[k].join(' ')}'.split(' '),`;
  writeFileSync(OUT_FILE, `// Made by tools/build-logjam-rivers.mjs. See decode() in rules.js.\nexport const RIVERS = {\n${Object.keys(found).map(line).join('\n')}\n};\n`);
}

if (!isMainThread) {
  const { explore, rng } = await import('../src/games/logjam/rules.js');
  const { level, k, cores, want } = workerData, out = [];
  for (let s = k + 1; out.length < want; s += cores) { const r = findRiver(rng, explore, level, s * 7919); if (r) out.push(encode(r)); }
  parentPort.postMessage(out);
}

function encode({ logs, rocks, pos, par }) {
  const c = (n) => n.toString(36);
  return c(par) + logs.map((l, i) => c(l.v ? pos[i] * N + l.x : l.y * N + pos[i]) + c((l.v ? 2 : 0) + l.len - 2)).join('') + rocks.map(r => c(r) + '4').join('');
}

function scatter(L, r) {
  const g = new Uint8Array(N * N), logs = [], rocks = [];
  const put = (l) => { const cs = Array.from({ length: l.len }, (_, j) => l.v ? (l.y + j) * N + l.x : l.y * N + l.x + j); if (cs.some(c => g[c])) return false; cs.forEach(c => { g[c] = 1; }); logs.push(l); return true; };
  put({ x: Math.floor(r() * 2), y: ROW, len: 2, v: false });
  while (rocks.length < L.rocks) { const c = Math.floor(r() * N * N); if (g[c] || Math.floor(c / N) === ROW) continue; g[c] = 1; rocks.push(c); }
  const want = L.logs[0] + Math.floor(r() * (L.logs[1] - L.logs[0] + 1));
  for (let t = 0; t < 300 && logs.length <= want; t++) {
    const len = r() < .32 ? 3 : 2, v = r() < .55, a = Math.floor(r() * N), b = Math.floor(r() * (N - len + 1));
    if (!v && a === ROW) continue; // nothing else can lie along the raft's own row
    put(v ? { x: a, y: b, len, v } : { x: b, y: a, len, v });
  }
  return { logs, rocks };
}

// Scatter logs, look at everywhere they can get to, and start from a position
// the right number of slides from the way out.
function findRiver(rng, explore, level, seed) {
  const L = LEVELS[level], r = rng(seed);
  let best = null;
  for (let t = 0; t < 400; t++) {
    const { logs, rocks } = scatter(L, r);
    const e = explore(logs, rocks, logs.map(l => l.v ? l.y : l.x), 9000);
    if (!e) continue;
    let far = 0;
    e.dist.forEach(d => { if (d > far) far = d; });
    const par = Math.min(far, L.par[0] + Math.floor(r() * (L.par[1] - L.par[0] + 1)));
    if (far < 2 || (best && par <= best.par)) continue;
    const picks = [];
    e.dist.forEach((d, i) => { if (d === par) picks.push(i); });
    // sooner the start with the raft further back, so the row ahead matters
    picks.sort((a, b) => e.states[a][0] - e.states[b][0] || a - b);
    const pos = [...e.states[picks[Math.floor(r() * Math.min(picks.length, 6))]]];
    best = { logs, rocks, pos, par };
    if (par >= L.par[0]) return best;
  }
  return null;
}
