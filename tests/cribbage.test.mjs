// Cribbage's arithmetic: hands everyone agrees on, and the quick count the
// animals use against the one shown to the player.
import test from 'node:test';
import assert from 'node:assert/strict';
import { countHand, score, playScore, rng } from '../src/games/cribbage/rules.js';

// 'K' of suit 2 and so on: rank, then suit 0 to 3
const card = (s) => 'A23456789TJQK'.indexOf(s[0]) + 13 * +s[1];
const points = (hand, starter, crib) => score(hand.split(' ').map(card), card(starter), crib);
const run = (row) => playScore(row.split(' ').map(card)).reduce((t, s) => t + s.pts, 0);

test('well known hands', () => {
  assert.equal(points('50 51 52 J3', '53'), 29);
  assert.equal(points('50 51 52 J0', '53'), 28);
  assert.equal(points('40 50 51 60', '61'), 24);
  assert.equal(points('20 40 60 80', 'K1'), 4, 'four of a suit in hand');
  assert.equal(points('20 40 60 80', 'K1', true), 0, 'the crib needs all five');
  assert.equal(points('20 40 61 82', 'T3'), 0);
});
test('points while playing cards', () => {
  assert.equal(run('70 80'), 2, 'fifteen');
  assert.equal(run('40 41'), 2, 'pair');
  assert.equal(run('40 41 42'), 6, 'three alike');
  assert.equal(run('50 30 40'), 3, 'a run in any order');
  assert.equal(run('T0 T1 A0 T2'), 2, 'thirty-one');
});
test('the itemised count always matches the quick one', () => {
  const r = rng(7);
  for (let k = 0; k < 5000; k++) {
    const p = new Set(); while (p.size < 5) p.add(Math.floor(r() * 52));
    const c = [...p], crib = k % 2 === 1, list = countHand(c.slice(0, 4), c[4], crib);
    assert.equal((list.items || list).reduce((t, x) => t + x.pts, 0), score(c.slice(0, 4), c[4], crib), c.join());
  }
});
