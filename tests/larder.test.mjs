// Larder's rules, without the screen: every wood can be played, the same
// choices always play out the same, and no wave can go on for ever.
import test from 'node:test';
import assert from 'node:assert/strict';
import { newGame, place, upgrade, sell, callWave, step, wave, free, ideas, act, steps, bookmark, goBack, BUGS, ANIMALS, LEVELS, ORDER } from '../src/games/larder/rules.js';
import { MAPS, wood, along, COLS, ROWS } from '../src/games/larder/maps.js';

test('every wood is laid out properly', () => {
  for (const m of MAPS) {
    const w = wood(m.id);
    for (const [name, list, kind] of [['stones', m.stones, 'stone'], ['stumps', m.stumps, 'stump'], ['lilies', m.lilies, 'lily']]) for (const [x, y] of list) assert.equal(w.kind[y][x], kind, `${m.id} ${name} ${x},${y} is clear of the trail`);
    for (const t of m.trails) {
      assert.deepEqual(t.at(-1), w.larder, m.id + ' trails end at the larder');
      for (let i = 1; i < t.length; i++) assert.ok((t[i][0] === t[i - 1][0]) !== (t[i][1] === t[i - 1][1]), m.id + ' trails run straight');
    }
    for (const way of [...w.ways, w.air]) { const [x, y] = along(way, way.len); assert.ok(Math.hypot(x - w.larder[0] - .5, y - w.larder[1] - .5) < .2, m.id + ' ways reach the larder'); }
    for (const k of ORDER) assert.ok(Array.from({ length: COLS * ROWS }, (_, i) => free(newGame(m.id, 'easy', 1), k, i % COLS, Math.floor(i / COLS))).filter(Boolean).length > 25, m.id + ' has room');
  }
});

// a quick player: buys the best thing it can afford
function play(map, level, seed, waves) {
  const S = newGame(map, level, seed);
  while (!S.over && S.wave < waves) {
    for (let n = 0; n < 12; n++) { const i = ideas(S).find(i => i.cost <= S.berries); if (!i || !act(S, i)) break; }
    callWave(S);
    let n = 0;
    while (S.phase === 'wave' && !S.over) { step(S); assert.ok(++n < 60 * 240, `${map} wave ${S.wave} ends`); }
    assert.ok(S.berries >= 0 && Number.isFinite(S.berries));
  }
  return S;
}
test('the same choices play out the same, and a sensible player holds Easy', () => {
  for (const m of MAPS) {
    const S = play(m.id, 'easy', 4242, 12);
    assert.equal(S.over, 'won', m.id);
    if (m.id === 'oak') assert.equal(JSON.stringify(play(m.id, 'easy', 4242, 12)), JSON.stringify(S));
  }
});

test('a save picks up in the middle of a wave exactly where it was', () => {
  const S = newGame('cross', 'medium', 99);
  place(S, 'squirrel', 2, 3); place(S, 'bear', 3, 3); callWave(S);
  for (let i = 0; i < 400; i++) step(S);
  const T = JSON.parse(JSON.stringify(S));
  for (let i = 0; i < 900; i++) { step(S); step(T); }
  assert.equal(JSON.stringify(T), JSON.stringify(S));
});

test('selling, growing and going back add up', () => {
  const S = newGame('pond', 'easy', 5), had = S.berries;
  assert.equal(place(S, 'squirrel', 3, 4), null, 'only a frog sits on a lily pad');
  const t = place(S, 'frog', 3, 4); assert.ok(t);
  assert.equal(sell(S, t.id), t); assert.equal(S.berries, had, 'full price back before a wave');
  S.berries = 5000;
  for (const k of ORDER) for (const br of ['a', 'b']) { let at; for (let y = 0; !at; y++) for (let x = 0; x < COLS && !at; x++) if (free(S, k, x, y)) at = [x, y]; S.berries = 5000; const a = place(S, k, ...at); assert.ok(upgrade(S, a.id)); assert.ok(upgrade(S, a.id, br)); assert.ok(upgrade(S, a.id)); assert.equal(steps(a).length, 0); assert.equal(a.spent, ANIMALS[k].cost + ANIMALS[k].up.reduce((x, y) => x + y)); }
  const mark = bookmark(S), was = JSON.stringify(mark);
  callWave(S); for (let i = 0; i < 600; i++) step(S);
  goBack(S, mark); assert.equal(JSON.stringify(bookmark(S)), was); assert.equal(S.phase, 'build');
});

test('a tongue can’t hold a bug back for ever', () => {
  const S = newGame('cross', 'medium', 3); S.berries = 9000;
  for (const [x, y] of [[2, 1], [2, 3]]) { const t = place(S, 'frog', x, y); upgrade(S, t.id); upgrade(S, t.id, 'b'); t.lv = 4; }
  S.wave = 12; callWave(S);
  for (const q of S.queue) { q.k = 'ladybird'; q.w = 30; }
  let n = 0; while (S.phase === 'wave' && !S.over) { step(S); assert.ok(++n < 60 * 240); }
});

test('waves are made of known bugs, in numbers a phone can draw', () => {
  for (const m of MAPS) for (const level of Object.keys(LEVELS)) for (const seed of [1, 77]) for (let n = 1; n <= 60; n++) {
    const list = wave(newGame(m.id, level, seed), n);
    assert.ok(list.length); for (const g of list) assert.ok(BUGS[g.k] && g.n >= 1);
    assert.ok(list.reduce((s, g) => s + g.n, 0) <= 90, `${m.id} wave ${n}`);
  }
});
