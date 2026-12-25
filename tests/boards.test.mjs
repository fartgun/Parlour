// The board games' rules, without the page: every game plays out to an end
// from a list of moves, the same each time, and refuses moves that aren't legal.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT } from './helpers.mjs';
import { rng, pick } from '../src/core/dice.js';

const dir = path.join(ROOT, 'src/games');
const ids = fs.readdirSync(dir).filter(id => fs.readdirSync(path.join(dir, id)).some(f => f === id + '.js' && fs.readFileSync(path.join(dir, id, f), 'utf8').includes('core/versus.js')));
const copy = (x) => JSON.parse(JSON.stringify(x));

for (const id of ids) test(id, async (t) => {
  const R = await import(path.join(dir, id, 'rules.js'));
  await t.test('replays to the same end from its moves', () => {
    const real = Math.random; Math.random = () => { throw new Error('Math.random in the rules'); };
    try {
      for (const level of Object.keys(R.LEVELS)) for (let g = 0; g < 3; g++) {
        const rnd = rng(g + 11), log = []; let S = R.newGame(g * 99 + 1, level), first = copy(S);
        while (!S.over) {
          const can = R.moves(S), before = JSON.stringify(S);
          assert.ok(can.length, 'someone can always move until it is over');
          assert.ok(S.turn === 0 || S.turn === 1);
          const m = pick(can, rnd); log.push(copy(m)); S = R.play(S, m);
          assert.ok(log.length < 6000, 'it ends');
          if (log.length < 40) assert.equal(JSON.stringify(R.play(JSON.parse(before), copy(m))), JSON.stringify(S));
        }
        assert.ok([-1, 0, 1].includes(S.over.win)); assert.deepEqual(R.moves(S), []);
        assert.deepEqual(copy(log.reduce((s, m) => R.play(s, m), first)), copy(S));
      }
    } finally { Math.random = real; }
  });
  await t.test('refuses a move that is not legal', () => {
    const S = R.newGame(5, 'easy');
    for (const bad of [-1, 9999, { from: 1, to: 1 }, null, 'x']) assert.throws(() => R.play(S, bad));
  });
  await t.test('every animal, and the hint, play legal moves', () => {
    for (const level of ['easy', 'medium', 'hard', 'best']) {
      const rnd = rng(3); let S = R.newGame(8, level === 'best' ? 'easy' : level);
      for (let k = 0; k < (level === 'easy' ? 60 : 14) && !S.over; k++) { const was = JSON.stringify(S), m = R.bot(S, level, rnd); assert.equal(JSON.stringify(S), was, 'thinking changes nothing'); S = R.play(S, m); }
    }
  });
});
