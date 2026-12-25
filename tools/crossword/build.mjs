// Builds src/games/crossword/puzzles.js from the clue banks: a hundred
// puzzles a level. No word comes up more than twice in a level, never twice
// within 30 puzzles, and Easy and Medium don't share a clue if it can be
// helped. A further 25 a level are kept back for the daily challenge.
// This makes every puzzle afresh. Players' finished puzzles are known by
// number, so once it has shipped, only change a clue's wording and rebuild
// (the grids stay as they are); put new puzzles on the end some other way.
// Usage: node tools/crossword/build.mjs
import fs from 'node:fs';
import { bank, rng, pattern, fill, slots } from './lib.mjs';

const COUNT = 100, DAILY = 25, APART = 30;
const LEVELS = {
  easy:   { n: 7,  min: 8,  max: 12, long: 0, seed: 11 },
  medium: { n: 9,  min: 14, max: 20, long: 1, seed: 12 },
  hard:   { n: 11, min: 20, max: 28, long: 3, seed: 13 },
};
const B = bank(), shown = new Map(); // how often each clue has been used
const nice = (s) => s.replace(/(^|[\s(])"/g, '$1“').replace(/"/g, '”').replace(/'/g, '’');
const out = {}, used = new Set();
for (const [lv, L] of Object.entries(LEVELS)) {
  const r = rng(L.seed), last = new Map(); let times = new Map(); out[lv] = [];
  while (out[lv].length < COUNT + DAILY) {
    const k = out[lv].length, byLen = [];
    if (k === COUNT) times = new Map();
    for (const w of B.keys()) if ((times.get(w) || 0) < 2 && k - (last.get(w) ?? -99) > APART) (byLen[w.length] ??= []).push(w);
    for (let i = 0; i < 12; i++) byLen[i] ??= [];
    const f = fill(pattern(L.n, r, L), byLen, r, w => (times.get(w) || 0) * 3 + (shown.get(w + 0) || 0) * .4 + (shown.get(w + 1) || 0) * .4, 500);
    if (!f) continue;
    const picks = f.words.map(w => lv === 'easy' ? 0 : lv === 'hard' ? 1 : (shown.get(w + 0) || 0) > (shown.get(w + 1) || 0) ? 1 : (shown.get(w + 0) || 0) < (shown.get(w + 1) || 0) ? 0 : r() < .6 ? 0 : 1);
    const texts = f.words.map((w, i) => (picks[i] ? B.get(w).sly : B.get(w).plain));
    if (new Set(texts).size < texts.length) continue;
    f.words.forEach((w, i) => { times.set(w, (times.get(w) || 0) + 1); last.set(w, k); shown.set(w + picks[i], (shown.get(w + picks[i]) || 0) + 1); used.add(w); });
    if (slots(f.rows).some((s, i) => s.cells.map(c => f.rows[Math.floor(c / L.n)][c % L.n]).join('') !== f.words[i])) throw new Error('words out of step');
    out[lv].push(f.rows.join('/') + ' ' + picks.join(''));
  }
  console.log(lv, 'words', [...times.values()].reduce((a, b) => a + b, 0), 'different', times.size, 'used twice', [...times.values()].filter(v => v > 1).length);
}
const clues = [...used].sort().map(w => [w, B.get(w).plain, B.get(w).sly].map(nice).join('|'));
if (clues.some(c => c.split('|').length !== 3 || c.includes('`'))) throw new Error('a clue has a stray mark in it');
const lists = (a, b) => Object.entries(out).map(([k, v]) => `  ${k}: \`${v.slice(a, b).join('\n')}\`.split('\\n'),`).join('\n');
fs.writeFileSync(new URL('../../src/games/crossword/puzzles.js', import.meta.url), `// Made by tools/crossword/build.mjs from the clue banks beside it: change
// those, not this. Every clue was written for Parlour.
// A puzzle is its rows, then a 0 or 1 for each answer (across, then down, in
// reading order): which of the word's two clues it uses. New puzzles go on
// the end, because saves know a puzzle by its number.
export const PUZZLES = {
${lists(0, COUNT)}
};
// kept back for the daily challenge
export const DAILY = {
${lists(COUNT)}
};
// word|plain clue|sneaky clue
export const CLUES = \`${clues.join('\n')}\`;
`);
console.log('repeated clues', [...shown.values()].filter(v => v > 1).length, 'of', shown.size);
