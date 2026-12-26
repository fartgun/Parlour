// First Proof and Balloons: the marking, Hard's rule, and flights that can be finished.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as P from '../src/games/proof/rules.js';
import * as B from '../src/games/balloons/rules.js';

test('First Proof marks a repeated letter only as often as the word has it', () => {
  assert.deepEqual(P.mark('eerie', 'ridge'), [0, 0, 1, 1, 2]);
  assert.deepEqual(P.mark('allay', 'llama'), [1, 2, 1, 1, 0]);
  assert.deepEqual(P.mark('speed', 'speed'), [2, 2, 2, 2, 2]);
});

test('First Proof on Hard asks for what the earlier guesses found', () => {
  assert.equal(P.breaks('planet', [], 'velvet'), null);
  assert.deepEqual(P.breaks('bottle', ['basket'], 'velvet'), { place: 4, letter: 'e' });
  assert.equal(P.breaks('velvet', ['basket', 'tables'], 'velvet'), null);
});

test('every hidden word is a word you can type, with a line about it', () => {
  for (const size of [5, 6]) for (let n = 0; n < P.COUNT[size]; n++) {
    const w = P.answer(size, n);
    assert.match(w, new RegExp(`^[a-z]{${size}}$`)); assert.ok(P.isWord(w), w);
    assert.ok(P.about(size, n)?.length > 1, w); assert.ok(!P.about(size, n).toLowerCase().split(/\W+/).includes(w), w);
  }
});

test('a flight in Balloons is three legs, repeats from its seed, and can be flown', () => {
  for (const level of Object.keys(B.LEVELS)) for (let seed = 1; seed < 80; seed++) {
    const F = B.newFlight(seed, level);
    assert.deepEqual(F, B.newFlight(seed, level)); assert.equal(F.legs.length, B.LEGS);
    for (let at = 0; at < B.LEGS; at++) {
      assert.match(B.leg(F).text, /^[A-Z]+( [A-Z]+)*$/);
      assert.ok(B.leg(F).text.split(' ').every(w => w.length <= 11), B.leg(F).text);
      while (!B.found(F)) assert.ok(B.tryLetter(F, B.hintLetter(F)) > 0);
      assert.equal(B.onward(F, level), at < B.LEGS - 1);
    }
    assert.equal(F.popped, 0); assert.ok(F.up <= B.LEVELS[level].max);
  }
});

test('a wrong letter in Balloons pops one, and trying it again costs nothing', () => {
  const F = B.newFlight(5, 'easy'), wrong = [...'QXZJVK'].find(l => !B.leg(F).text.includes(l)), up = F.up;
  assert.equal(B.tryLetter(F, wrong), 0); assert.equal(F.up, up - 1);
  assert.equal(B.tryLetter(F, wrong), -1); assert.equal(F.up, up - 1);
});
