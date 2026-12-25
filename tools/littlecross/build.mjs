// Builds src/games/littlecross/puzzles.js from the word banks beside this:
// everyday words, each with a plain clue and a second, easier one.
// Finished puzzles are known by number, so once it has shipped only change a
// clue's wording and rebuild: adding, dropping or respelling a word makes
// every grid come out different.
// Usage: node tools/littlecross/build.mjs
import fs from 'node:fs';
import { bank, rng, pattern, fill } from '../crossword/lib.mjs';

const COUNT = 80, DAILY = 20;
const LEVELS = {
  easy:   { n: 5, min: 5,  max: 8,  long: 0, seed: 21, most: 4, apart: 9 },
  medium: { n: 7, min: 8,  max: 12, long: 0, seed: 22, most: 4, apart: 8 },
  hard:   { n: 9, seed: 23, most: 5, apart: 4 },
};
const B = bank(['bank-3.txt', 'bank-4.txt', 'bank-5.txt', 'bank-6.txt', 'bank-7.txt', 'bank-8-9.txt'], new URL('.', import.meta.url));
// 9 by 9 grids without many long words, which are few here and hard to cross
const BIG = fs.readFileSync(new URL('grids.txt', import.meta.url), 'utf8').trim().split('\n').map(g => g.split('/'));
const nice = (s) => s.replace(/(^|[\s(])"/g, '$1“').replace(/"/g, '”').replace(/'/g, '’');
const out = {}, used = new Set(), shown = new Map(), grids = new Set();
for (const [lv, L] of Object.entries(LEVELS)) {
  const r = rng(L.seed), last = new Map(), times = new Map(); out[lv] = [];
  while (out[lv].length < COUNT + DAILY) {
    const k = out[lv].length, byLen = Array.from({ length: 12 }, () => []);
    for (const w of B.keys()) if ((times.get(w) || 0) < L.most && k - (last.get(w) ?? -99) > L.apart) byLen[w.length].push(w);
    const rows = lv === 'hard' ? BIG[Math.floor(r() * BIG.length)] : pattern(L.n, r, L);
    const f = fill(rows, byLen, r, w => (times.get(w) || 0) * 2 + (shown.get(w) || 0) * .3, 400);
    if (!f || grids.has(f.rows.join('/'))) continue;
    const texts = f.words.flatMap(w => [B.get(w).plain, B.get(w).sly]);
    if (new Set(texts).size < texts.length) continue;
    f.words.forEach(w => { times.set(w, (times.get(w) || 0) + 1); last.set(w, k); shown.set(w, (shown.get(w) || 0) + 1); used.add(w); });
    grids.add(f.rows.join('/')); out[lv].push(f.rows.join('/'));
  }
  console.log(lv, 'answers', [...times.values()].reduce((a, b) => a + b, 0), 'different', times.size, 'most often', Math.max(...times.values()));
}
const clues = [...used].sort().map(w => [w, B.get(w).plain, B.get(w).sly].map(nice).join('|'));
if (clues.some(c => c.split('|').length !== 3 || c.includes('`'))) throw new Error('a clue has a stray mark in it');
const lists = (a, b) => Object.entries(out).map(([k, v]) => `  ${k}: \`${v.slice(a, b).join('\n')}\`.split('\\n'),`).join('\n');
fs.writeFileSync(new URL('../../src/games/littlecross/puzzles.js', import.meta.url), `// Made by tools/littlecross/build.mjs from the word banks beside it: change
// those, not this. A puzzle is its rows, with # for the black squares.
export const PUZZLES = {
${lists(0, COUNT)}
};
// kept back for the daily challenge
export const DAILY = {
${lists(COUNT)}
};
// word|clue|second, easier clue
export const CLUES = \`${clues.join('\n')}\`;
`);
