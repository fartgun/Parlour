// The puzzle makers keep their promises: one answer, no guessing, always a way.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as plots from '../src/games/plots/rules.js';
import * as trails from '../src/games/trails/rules.js';
import { BOARDS } from '../src/games/trails/boards.js';
import * as walk from '../src/games/longwalk/rules.js';
import * as keepers from '../src/games/keepers/rules.js';
import { sides } from '../src/core/squares.js';

const LEVELS = ['easy', 'medium', 'hard'];
const each = (n, fn) => { for (const lv of LEVELS) for (let i = 0; i < n; i++) fn(lv); };

test('Plots: every garden has one answer, and it covers the garden', () => each(15, (lv) => {
  const g = plots.newGarden(lv), got = plots.solve(g.clues, g.n);
  assert.equal(got.length, 1);
  assert.ok(g.ans.every(b => plots.right(b, g.clues, g.n)));
  assert.equal(new Set(g.ans.flatMap(b => plots.squares(b, g.n))).size, g.n * g.n);
}));
test('Trails: every board is whole, and its answer solves it', () => {
  for (const lv of LEVELS) {
    const { n } = trails.LEVELS[lv];
    for (const s of BOARDS[lv].split(' ')) {
      const t = trails.unpack(s, n);
      assert.equal(new Set(t.flat()).size, n * n);
      assert.ok(t.every(p => p.length > 2 && p.every((i, k) => !k || sides(i, n, n).includes(p[k - 1]))));
    }
    const b = trails.newBoard(lv);
    assert.ok(trails.solved({ ...b, paths: b.ans }));
  }
});
test('Long Walk: there is a way round, and a hint finds it from anywhere', () => each(10, (lv) => {
  const g = walk.newWood(lv), total = g.open.filter(Boolean).length;
  assert.equal(new Set(g.ans).size, total);
  // wander off, then follow the hints home
  let path = [g.ans[0]];
  for (let k = 0; k < 9; k++) { const on = sides(path.at(-1), g.cols, g.rows).find(j => g.open[j] && !path.includes(j)); if (on != null) path.push(on); }
  for (let k = 0; k < 200 && path.length < total; k++) { const a = walk.advice(g, path); path = [...path.slice(0, a.keep), a.next]; }
  assert.equal(new Set(path).size, total);
}));
test('Keepers: every square works out line by line', () => each(10, (lv) => {
  const g = keepers.newSquare(lv), got = keepers.reason(g, g.nums.map(() => keepers.OPEN));
  assert.ok(got.done);
  assert.deepEqual(got.cells, g.ans);
}));
