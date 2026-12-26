// Spades and Hue and Cry: whole games played by their own animals, checking
// that no card is lost or made up and that a seed always plays the same.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as S from '../src/games/spades/rules.js';
import * as H from '../src/games/hue/rules.js';

test('spades: every hand has 13 tricks and adds up', () => {
  for (let seed = 1; seed < 40; seed++) {
    const D = S.newDeal(seed, seed % 4), rnd = S.rng(seed);
    while (D.phase === 'bid') S.bid(D, S.animalBid(D, 'easy', rnd));
    while (D.phase === 'play') {
      if (D.trick.length === 4) { S.collect(D); continue; }
      const c = S.animalPlay(D, 'easy', rnd);
      assert.ok(S.legal(D).includes(c));
      S.play(D, c);
    }
    assert.equal(D.won.reduce((a, b) => a + b), 13);
    assert.equal(new Set(D.played).size, 52);
  }
});
test('spades: scoring', () => {
  const D = { bids: [4, 3, 0, 5], won: [4, 3, 1, 5] };
  const [us, them] = S.tally(D);
  assert.deepEqual([us.points, us.bags], [41 - S.NIL, 1]); // a broken nil still helps the bid
  assert.deepEqual([them.points, them.bags], [80, 0]);
  assert.deepEqual(S.addUp([0, 0], [4, 0], [us, them]).scores, [41 - S.NIL - S.BAG_COST, 80]);
  assert.equal(S.victor([150, 150], 150), -1);
  assert.equal(S.victor([-160, 20], 150), 1);
  // a trump beats a higher card of the suit that was led, and nothing else does
  assert.equal(S.winning([{ p: 0, c: 13 }, { p: 1, c: 1 }, { p: 2, c: 26 }]).p, 1);
  assert.equal(S.winning([{ p: 0, c: 14 }, { p: 1, c: 26 }]).p, 0);
});
test('hue: rounds finish with every card accounted for', () => {
  assert.equal(new Set(H.DECK).size, H.DECK.length);
  for (let seed = 1; seed < 60; seed++) for (const level of ['easy', 'hard']) {
    const run = () => {
      const R = H.newRound(seed, 0, H.LEVELS[level].foes.length + 1), rnd = H.rng(seed);
      while (R.winner < 0 && R.goes < 2000) {
        const p = R.turn, m = H.animalPlay(R, level, rnd);
        if (!m) { if (R.drew != null) H.pass(R); else H.draw(R); } else {
          assert.ok(H.fits(R, m.c)); H.play(R, m.c, m.want);
          if (R.quiet === p && rnd() < .3) H.caught(R);
        }
        assert.equal(new Set([...R.hands.flat(), ...R.stock, ...R.pile]).size, H.DECK.length);
      }
      assert.ok(R.winner >= 0);
      return JSON.stringify(R);
    };
    assert.equal(run(), run());
  }
});
test('hue: with two at the table, turning round is another go', () => {
  const R = H.newRound(3, 0, 2), c = R.now << 5 | H.TURN;
  R.hands[0] = [c, 1, 2];
  H.play(R, c); assert.equal(R.turn, 0);
});
