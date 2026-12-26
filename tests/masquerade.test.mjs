// Masquerade: fair rooms, honest answers, and animals that play only on what they've been told.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/games/masquerade/rules.js';

test('a room is full, repeats from its seed, and no two guests look alike', () => {
  for (const level of Object.keys(R.LEVELS)) for (let seed = 1; seed < 150; seed++) {
    const B = R.newBall(seed, level);
    assert.deepEqual(B, R.newBall(seed, level));
    assert.equal(B.guests.length, R.LEVELS[level].guests, `${level} ${seed}`);
    assert.equal(new Set(B.guests.map(g => JSON.stringify(g))).size, B.guests.length);
    assert.notEqual(B.secret[0], B.secret[1]);
    assert.deepEqual(B.out, [[B.secret[0]], [B.secret[1]]]);
  }
});

test('an answer never rules out the guest it was about, and a ball always ends', () => {
  for (const level of Object.keys(R.LEVELS)) for (let seed = 1; seed < 80; seed++) {
    const B = R.newBall(seed, level), rnd = R.rng(seed);
    for (let turns = 0; B.winner < 0; turns++) {
      assert.ok(turns < 80);
      const p = B.turn, m = R.think(B, p, level, rnd);
      if ('name' in m) R.name(B, m.name); else R.ruleOut(B, p, R.ask(B, m.ask).gone);
      assert.ok(R.left(B, p).includes(B.secret[1 - p]));
    }
  }
});

test('an animal plays the same whoever your guest is', () => {
  const B = R.newBall(9, 'hard'), other = structuredClone(B);
  other.secret[0] = [0, 1, 2].find(i => !B.secret.includes(i));
  assert.deepEqual(R.think(B, 1, 'hard', R.rng(4)), R.think(other, 1, 'hard', R.rng(4)));
});
