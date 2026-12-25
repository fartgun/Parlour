// Finds Spider deals that can definitely be won.
//
//   node tools/spider-deals.mjs <suits> <first seed> <how many to try>
//
// It prints the seeds it couldn't win, in the form won-deals.js keeps them.
// Any other seed in that stretch is safe to add to race-deals.js as well.
// The solver (src/games/spider/solver.js) plays knowing every card and keeps
// to the strict rule (no dealing onto an empty column), so a deal it wins
// can be won with that option on or off. Every win is replayed through
// replay.js before it counts. A deal it gives up on may still be winnable;
// it's just left out. Hard takes about two seconds a deal.
import { openingPiles, seeded, wins } from '../src/games/spider/replay.js';
import { solve as search, openingTable } from '../src/games/spider/solver.js';

// The moves that win an opening from openingPiles(), or null.
export function solve(start, suits) {
  for (const width of [60, 400]) {
    const { log } = search(openingTable(start, suits), { width, strict: true });
    if (!log) continue;
    if (!wins({ suits, start, log })) throw new Error('the solver and the game disagree');
    return log;
  }
  return null;
}

if (process.argv[1]?.endsWith('spider-deals.mjs')) {
  const [suits, first, count] = process.argv.slice(2).map(Number);
  const skip = [];
  for (let seed = first; seed < first + count; seed++) {
    if (!solve(openingPiles(seeded(seed)), suits)) skip.push(seed - first);
    if (process.stderr.isTTY) process.stderr.write(`\r${seed - first + 1}/${count}, ${skip.length} skipped `);
  }
  console.log(JSON.stringify({ first, count, skip }));
}
