// Works out what two thrown cards are worth in a crib, for the table in
// src/games/cribbage/rules.js: plays out random cribs with the other side
// throwing sensibly, twice over so each round's throws use the last table.
// Usage: node tools/build-crib-table.mjs
import fs from 'node:fs';
const FILE = new URL('../src/games/cribbage/rules.js', import.meta.url);
const src = fs.readFileSync(FILE, 'utf8');
const load = (table) => import('data:text/javascript,' + encodeURIComponent(src.replace(/\/\*TABLE\*\/|^const CRIB = .*;$/m, 'const CRIB = ' + JSON.stringify(table) + ';')));
const zero = () => [0, 1].map(() => Array.from({ length: 13 }, () => Array(13).fill(0)));
let table = zero(), seed = 7;
const rand = () => { seed = seed + 0x6d2b79f5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
for (const N of [3000, 12000]) {
  const { score } = await load(table), next = zero();
  // [side][rank][rank]: totals and counts. side 0: the crib belongs to us, so
  // the other side throws to spoil it; side 1 is their crib.
  for (const side of [0, 1]) {
    // the other side's throws, from random six-card hands
    const pool = [];
    for (let i = 0; i < N; i++) {
      const deck = Array.from({ length: 52 }, (_, c) => c);
      for (let k = 0; k < 6; k++) { const j = k + Math.floor(rand() * (52 - k)); [deck[k], deck[j]] = [deck[j], deck[k]]; }
      const hand = deck.slice(0, 6), rest = deck.slice(6, 16); let best = null;
      for (let a = 0; a < 6; a++) for (let b = a + 1; b < 6; b++) {
        const keep = hand.filter((_, k) => k !== a && k !== b);
        let v = 0; for (const s of rest) v += score(keep, s);
        v = v / rest.length + (side ? 1 : -1) * table[side ? 0 : 1][hand[a] % 13][hand[b] % 13] / 100;
        if (!best || v > best.v) best = { v, away: [hand[a], hand[b]] };
      }
      pool.push(best.away);
    }
    for (let x = 0; x < 13; x++) for (let y = x; y < 13; y++) {
      let t = 0, n = 0;
      for (const away of pool) {
        const mine = [x, 13 + y]; // two suits, so flushes and pairs stay rare and right
        if (away.some(c => mine.includes(c))) continue;
        for (let k = 0; k < 4; k++) { const s = Math.floor(rand() * 52); if (mine.includes(s) || away.includes(s)) continue; t += score([...mine, ...away], s, true); n++; }
      }
      next[side][x][y] = next[side][y][x] = Math.round(t / n * 100);
    }
  }
  table = next;
}
fs.writeFileSync(FILE, src.replace(/\/\*TABLE\*\/|^const CRIB = .*;$/m, 'const CRIB = ' + JSON.stringify(table) + ';'));
console.log('own 5 5', table[0][4][4], 'own 10 K', table[0][9][12], 'theirs 5 5', table[1][4][4], 'theirs 10 K', table[1][9][12]);
