// Finds Spiderette deals that can be won, for src/games/spiderette/deals.js.
//   node tools/spiderette-deals.mjs <level> <first seed> <how many to try>
// Prints the seeds it couldn't win. Every win is played through rules.js
// before it counts.
import { solve } from '../src/games/spider/solver.js';
import { opening, table, move, deal, complete, won, canDrop, runOK, COLS } from '../src/games/spiderette/rules.js';

export function wayThrough(level, seed, widths = [60, 400]) {
  for (const width of widths) {
    const { log } = solve(table({ level, ...opening(seed) }), { width });
    if (!log) continue;
    const S = { level, ...opening(seed) };
    for (const act of log) {
      if (act === 'd') { deal(S); COLS.forEach(k => complete(S, k)); continue; }
      const [f, i, t] = act.split(',').map(Number);
      if (!runOK(S, COLS[f], i) || !canDrop(S, S.piles[COLS[f]][i], COLS[t])) throw new Error('the solver and the game disagree');
      move(S, COLS[f], i, COLS[t]); complete(S, COLS[t]);
    }
    if (!won(S)) throw new Error('the solver and the game disagree');
    return log;
  }
  return null;
}
if (process.argv[1]?.endsWith('spiderette-deals.mjs')) {
  const [level, first, count] = [process.argv[2], +process.argv[3], +process.argv[4]], skip = [];
  for (let seed = first; seed < first + count; seed++) if (!wayThrough(level, seed)) skip.push(seed - first);
  console.log(JSON.stringify({ level, first, count, skip }));
}
