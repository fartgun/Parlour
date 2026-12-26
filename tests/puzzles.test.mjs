// The puzzle makers keep their promises: one answer, no guessing, always a way.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as plots from '../src/games/plots/rules.js';
import * as trails from '../src/games/trails/rules.js';
import { BOARDS } from '../src/games/trails/boards.js';
import * as walk from '../src/games/longwalk/rules.js';
import * as keepers from '../src/games/keepers/rules.js';
import * as tens from '../src/games/tens/rules.js';
import * as pileup from '../src/games/pileup/rules.js';
import * as daisy from '../src/games/daisy/rules.js';
import * as caps from '../src/games/caps/rules.js';
import * as wriggle from '../src/games/wriggle/rules.js';
import * as roly from '../src/games/roly/rules.js';
import * as jumble from '../src/games/jumble/rules.js';
import * as chorus from '../src/games/chorus/rules.js';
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

test('Strike Ten: every board clears without writing the rest out again', () => {
  for (const lv of LEVELS) {
    // playing well enough is only possible if there's a way, so look for one
    let cells = tens.newBoard(lv), tries = 0;
    const start = cells;
    while (tens.left(cells) && tries < 40) {
      const b = tens.bestPair(cells, Math.random, 6);
      if (b) cells = tens.tidy(tens.strike(cells, b.a, b.b)); else { cells = start; tries++; }
    }
    assert.equal(tens.left(cells), 0, lv);
  }
});
test('Strike Ten: what stands in the way', () => {
  const row = (...v) => [...v, ...Array(18 - v.length).fill(-1)];
  assert.ok(tens.canStrike(row(4, -2, 6), 0, 2), 'over a struck digit');
  assert.ok(!tens.canStrike(row(4, 2, 6), 0, 2), 'not over a live one');
  assert.ok(tens.canStrike([...Array(8).fill(-1), 3, 7, ...Array(8).fill(-1)], 8, 9), 'round the end of a row');
  assert.ok(!tens.canStrike(row(4, 5), 0, 1), 'only a match or a ten');
});
test('Pileup: joins set off more joins, and settle', () => {
  const b = (id, e) => ({ id, e }), S = [[b(1, 3)], [b(2, 2), b(3, 1)], [], [], []];
  const { stacks, steps } = pileup.drop(S, 1, b(4, 1)); // 2 on 2 makes 4, on 4 makes 8, beside 8 makes 16
  assert.deepEqual(stacks.map(s => s.map(x => x.e)), [[], [4], [], [], []]);
  assert.equal(steps.length, 4);
  assert.deepEqual(S.map(s => s.length), [1, 2, 0, 0, 0], 'the pile passed in is left alone');
});
test('Daisy Chain: a chain is worth its total, rounded up, and the bed stays full', () => {
  const G = daisy.newBed('easy', 7);
  G.cells = G.cells.map((_, i) => i < 3 ? 1 : 3 + i % 2);
  assert.ok(!daisy.canAdd(G.cells, [3], 4), 'the first two must match');
  const j = daisy.join(G, [0, 1, 2]);
  assert.equal(j.e, 3); assert.equal(j.cells[j.at], 3);
  assert.ok(j.cells.every(e => e > 0));
  assert.deepEqual(daisy.join(G, [0, 1, 2]).cells, j.cells, 'the same every time');
});
test('Caps: every patch can be sorted, and following the hints does it', () => each(8, (lv) => {
  let g = caps.newPatch(lv), plan = null;
  for (let k = 0; k < 200 && !caps.solved(g); k++) {
    plan = caps.advice(g, plan);
    assert.ok(plan);
    const [a, b] = plan.way[0], { stalks, hid, n } = caps.move(g, a, b);
    assert.ok(n);
    g = { ...g, stalks, hid }; plan = caps.followed(plan, a, b, n, g);
  }
  assert.ok(caps.solved(g));
}));
test('Wriggle: any worm that can go is safe to send, and the lawn always clears', () => each(15, (lv) => {
  const g = wriggle.newLawn(lv), all = g.worms.flatMap(w => w.at);
  assert.equal(new Set(all).size, all.length);
  while (g.gone.some(x => !x)) { const f = wriggle.free(g); assert.ok(f.length); g.gone[f[Math.floor(Math.random() * f.length)]] = 1; }
}));
test('Roly Poly: from anywhere you roll to, the rest can still be painted', () => each(6, (lv) => {
  const m = roly.newMaze(lv), done = m.open.map((_, i) => i === m.start ? 1 : 0);
  let at = m.start;
  const roll = (d) => { const way = roly.rollOut(m, at, d); way.forEach(i => { done[i] = 1; }); at = way.at(-1) ?? at; };
  for (let k = 0; k < 12; k++) roll(Object.keys(roly.DIRS)[Math.floor(Math.random() * 4)]);
  const way = roly.plan(m, at, done);
  assert.ok(way);
  way.forEach(roll);
  assert.ok(m.open.every((o, i) => !o || done[i]));
}));
test('Jumble: every picture can be finished, and hints finish it', () => each(5, (lv) => {
  let { n, at } = jumble.newPicture(lv);
  assert.ok(jumble.solvable(at, n) && !jumble.solved(at));
  for (let k = 0; k < 60 && !jumble.solved(at); k++) for (const p of jumble.advice(at, n)) { assert.equal(jumble.push(at, p, n).length, 1); at = jumble.slide(at, p, n); }
  assert.ok(jumble.solved(at));
}));
test('Dawn Chorus: the song grows a note at a time, and three slips end it', () => each(3, (lv) => {
  const G = { level: lv, ...chorus.newSong(lv) }, said = [];
  assert.equal(chorus.sing(G, (G.song[0] + 1) % 4), 'slip');
  while (said.at(-1) !== 'song') said.push(chorus.sing(G, G.song[G.at]));
  assert.equal(said.filter(x => x === 'verse').length, G.song.length - 1);
  const L = { level: lv, ...chorus.newSong(lv) }, wrong = (L.song[0] + 1) % 4;
  assert.deepEqual([1, 2, 3].map(() => chorus.sing(L, wrong)), ['slip', 'slip', 'lost']);
}));
