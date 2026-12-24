// Works out FreeCell deals ahead of time for src/games/freecell/deals.js.
// Run after changing deal(), solve() or LEVELS in rules.js:
//   node tools/build-freecell-deals.mjs          (a few minutes)
// Covers the numbers played first and the daily challenge's (1000 + days
// since 1 January 2026).
import { writeFileSync } from 'node:fs';
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads';
import { availableParallelism } from 'node:os';
import { LEVELS, findDeal } from '../src/games/freecell/rules.js';

const SPANS = [[1, 200], [1350, 1800]];
const jobs = Object.keys(LEVELS).flatMap(level => SPANS.map(([from, to]) => ({ level, from, to })));
const pieces = jobs.flatMap((j, id) => Array.from({ length: j.to - j.from + 1 }, (_, i) => ({ id, i, level: j.level, number: j.from + i })));

if (!isMainThread) {
  const { n, of } = workerData;
  parentPort.postMessage(pieces.filter((_, i) => i % of === n).map(p => { const g = findDeal(p.level, p.number); return [p.id, p.i, g.par == null ? '' : g.k.toString(36) + g.par.toString(36)]; }));
} else {
  const of = availableParallelism(), out = jobs.map(() => []);
  await Promise.all(Array.from({ length: of }, (_, n) => new Promise((ok, no) => {
    const w = new Worker(new URL(import.meta.url), { workerData: { n, of } });
    w.on('message', rows => rows.forEach(([id, i, v]) => { out[id][i] = v; })).on('error', no).on('exit', ok);
  })));
  const table = jobs.map((j, id) => `  { level: '${j.level}', from: ${j.from}, deals: '${out[id].join(' ')}' },`).join('\n');
  writeFileSync(new URL('../src/games/freecell/deals.js', import.meta.url), `// Made by tools/build-freecell-deals.mjs: don't edit by hand.
// For each deal number, which try the solver settled on (the first character,
// base 36) and how many moves its solution took (the rest).
const SPANS = [
${table}
];
export function knownDeal(level, number) {
  const span = SPANS.filter(s => s.level === level && number >= s.from).pop();
  const v = span && (span.list ||= span.deals.split(' '))[number - span.from];
  return v ? { k: parseInt(v[0], 36), par: parseInt(v.slice(1), 36) } : null;
}
`);
}
