// Makes src/games/chesspuzzles/puzzles.js: positions from games the animals
// play against each other where the side to move can force checkmate in one,
// two or three moves, and only one first move does it.
//   node tools/build-chess-puzzles.mjs [seconds] [how many of each]
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import fs from 'node:fs';
import * as C from '../src/games/chess/rules.js';
import { rng, pick } from '../src/core/dice.js';

if (!isMainThread) mine(workerData); else {
  const secs = +process.argv[2] || 60, want = +process.argv[3] || 300, found = [[], [], []], seen = new Set();
  await Promise.all([0, 1, 2, 3].map(k => new Promise(done => {
    const w = new Worker(new URL(import.meta.url), { workerData: { seed: k * 1e6 + 17, until: Date.now() + secs * 1000 } });
    w.on('message', p => { if (!seen.has(p.fen)) { seen.add(p.fen); found[p.n - 1].push(p); } }); w.on('exit', done); w.on('error', (e) => { console.error(e); done(); });
  })));
  console.log('found', found.map(l => l.length));
  const out = {};
  ['easy', 'medium', 'hard'].forEach((level, k) => {
    // the trickiest are kept, then they run from gentle to hard
    const keep = found[k].sort((a, b) => b.hard - a.hard || (a.fen < b.fen ? -1 : 1)).slice(0, want).reverse();
    out[level] = keep.map(p => p.fen + ' ' + p.key);
  });
  fs.writeFileSync(new URL('../src/games/chesspuzzles/puzzles.js', import.meta.url), `// Made by tools/build-chess-puzzles.mjs. Solved puzzles are remembered by\n// number, so add new ones at the end and never reorder these.\n// Each is a position (FEN) and the one first move that works.\nexport const PUZZLES = {\n${Object.entries(out).map(([l, p]) => `  ${l}: [\n${p.map(x => `    '${x}',`).join('\n')}\n  ],`).join('\n')}\n};\n`);
  console.log('kept', Object.values(out).map(l => l.length));
}

function mine({ seed, until }) {
  const sq = (i) => 'abcdefgh'[i & 7] + (8 - (i >> 3));
  for (let n = 0; Date.now() < until; n++) {
    const rnd = rng(seed + n); let S = C.newGame(1, 'easy');
    while (!S.over && S.n < 110 && Date.now() < until) {
      S = C.play(S, C.bot(S, rnd() < .25 ? 'easy' : 'medium', rnd));
      if (S.n < 14 || S.over) continue;
      const side = S.turn === S.white ? 1 : -1, ahead = C.lead(S) * (S.turn ? -1 : 1);
      if (ahead > 9 || [...S.b].filter(c => c !== '.').length < 8) continue;
      const g = C.open(S), can = C.legal(g);
      let n = 0;
      if (C.mates(g, 1)) n = 1; else if (C.mates(g, 2, true)) n = 2; else if (S.n % 2 && C.mates(g, 3, true)) n = 3;
      if (!n || can.length < 8) continue;
      if (n === 3 && C.mates(g, 2)) continue;
      const keys = []; let checks = 0;
      for (const m of can) { const u = C.make(g, m); if (C.checkOn(g)) checks++; const ok = (n > 1 || C.checkOn(g)) && C.held(g, n - 1); C.undo(g, u); if (ok) keys.push(m); if (keys.length > 1) break; }
      if (keys.length !== 1) continue;
      const m = C.words(keys[0]), took = S.b[m.to] !== '.'; const u = C.make(g, keys[0]), checking = C.checkOn(g), offered = C.attacked(g.b, m.to, -side); C.undo(g, u);
      const hard = checks + (took ? 0 : 3) + (offered && n > 1 ? 5 : 0) + (checking ? 0 : 6) - Math.max(0, ahead) * .6 + (S.check ? -3 : 0);
      let fen = ''; for (let r = 0; r < 8; r++) fen += (r ? '/' : '') + S.b.slice(r * 8, r * 8 + 8).replace(/\.+/g, d => d.length);
      parentPort.postMessage({ n, hard, fen: `${fen} ${side > 0 ? 'w' : 'b'} ${S.castle || '-'} ${S.ep < 0 ? '-' : sq(S.ep)}`, key: sq(m.from) + sq(m.to) + (m.promo || '') });
      if (n > 1) break; // one of these a game, so they aren't all alike
    }
  }
}
