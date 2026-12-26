// Spiderette: the deal, the short last deal, and that dealt games can be won.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/games/spiderette/rules.js';
import { solve } from '../src/games/spider/solver.js';

const game = (level, seed) => ({ level, ...R.opening(seed) });

test('a deal has 28 cards on the table and 24 in the stock, dealt 7, 7, 7 and 3', () => {
  const S = game('easy', 1000);
  assert.deepEqual(R.COLS.map(k => S.piles[k].length), [1, 2, 3, 4, 5, 6, 7]);
  assert.deepEqual([1, 2, 3, 4, 5].map(() => R.deal(S).length), [7, 7, 7, 3, 0]);
  assert.equal(new Set(Object.values(S.piles).flat()).size, 52);
});

test('the way the solver finds wins by the rules of the game', () => {
  for (const level of ['easy', 'medium']) {
    const S = game(level, R.pickSeed(level, [], () => .3)), { log } = solve(R.table(S), { width: 200 });
    assert.ok(log, level);
    for (const act of log) {
      if (act === 'd') { R.deal(S); R.COLS.forEach(k => R.complete(S, k)); continue; }
      const [f, i, t] = act.split(',').map(Number), from = R.COLS[f], to = R.COLS[t];
      assert.ok(R.runOK(S, from, i) && R.canDrop(S, S.piles[from][i], to), act);
      R.move(S, from, i, to); R.complete(S, to);
    }
    assert.ok(R.won(S), level);
  }
});
