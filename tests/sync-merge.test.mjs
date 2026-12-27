// Two copies of a player's progress become one (src/core/sync-merge.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { mergeAll, advanceBase, hash, isSynced } from '../src/core/sync-merge.js';

const J = JSON.stringify;
const map = (o, fn) => Object.fromEntries(Object.entries(o).map(([k, v]) => [k, fn(v)]));
const base = (o) => map(o, v => ({ h: hash(J(v)), j: J(v) }));
const cloud = (o, t = 10) => map(o, v => ({ j: v === null ? null : J(v), t }));
const local = (o) => map(o, J);
const merge = (key, { was, mine, theirs, t = 20 }) => {
  const r = mergeAll({ local: local({ [key]: mine }), base: was === undefined ? {} : base({ [key]: was }), remote: cloud({ [key]: theirs }), touched: { [key]: t } });
  return JSON.parse(r.remote[key].j);
};
const rec = (played, won, streak = 0, bestTime = null) => ({ easy: { played, won, streak, bestStreak: streak, bestTime, fewest: null } });

test('first sync uploads everything that travels, and nothing else', () => {
  const r = mergeAll({ local: local({ 'save.spider': { a: 1 }, sound: true, 'save.spider.undo': [], 'sync.base': 1, 'install.done': true }), base: {}, remote: {} });
  assert.deepEqual(Object.keys(r.remote), ['save.spider']);
  assert.deepEqual(r.writes, {});
  assert.ok(isSynced('record.spider') && !isSynced('theme'));
});
test('two devices that never synced add their records up', () => {
  const m = merge('record.spider', { mine: rec(5, 4, 3, 250), theirs: rec(10, 6, 2, 300) });
  assert.deepEqual([m.easy.played, m.easy.won, m.easy.bestTime], [15, 10, 250]);
});
test('after a sync only new games are added', () => {
  const m = merge('record.spider', { was: rec(10, 6), mine: rec(12, 8, 4), theirs: rec(11, 6) });
  assert.deepEqual([m.easy.played, m.easy.won, m.easy.streak], [13, 8, 4]);
});
test('the same win on both devices still counts twice', () => {
  assert.equal(merge('record.x', { was: rec(3, 2), mine: rec(4, 3), theirs: rec(4, 3) }).easy.won, 4);
});
test('a game in play goes to whoever played last', () => {
  assert.deepEqual(merge('save.spider', { was: 1, mine: 2, theirs: 3, t: 5 }), 3);
  assert.deepEqual(merge('save.spider', { was: 1, mine: 2, theirs: 3, t: 50 }), 2);
});
test('levels reached and high scores never go down', () => {
  assert.equal(merge('jars.next.easy', { was: 4, mine: 5, theirs: 9, t: 50 }), 9);
  assert.equal(merge('jars.from.easy', { was: undefined, mine: 11, theirs: 42, t: 50 }), 42);
  assert.equal(merge('blocks.best.hard', { was: 100, mine: 300, theirs: 200, t: 5 }), 300);
});
test('friends added on either device are kept, and removed ones stay removed', () => {
  const a = { uid: 'a', name: 'A' }, b = { uid: 'b', name: 'B' }, c = { uid: 'c', name: 'C' };
  assert.deepEqual(merge('friends', { was: [a], mine: [a, b], theirs: [c, a] }).map(f => f.uid).sort(), ['a', 'b', 'c']);
  assert.deepEqual(merge('friends', { was: [a, b], mine: [b], theirs: [a, b, c] }).map(f => f.uid).sort(), ['b', 'c']);
});
test('head to head results from both devices are kept', () => {
  assert.deepEqual(merge('h2h', { was: {}, mine: { a: { d1: 'w' } }, theirs: { a: { d2: 'l' }, b: { d1: 't' } } }), { a: { d1: 'w', d2: 'l' }, b: { d1: 't' } });
});
test('badges, favourites and dailies from both devices are kept', () => {
  assert.deepEqual(merge('ach', { was: {}, mine: { a: '2', b: '5' }, theirs: { a: '1', c: '3' } }), { a: '1', b: '5', c: '3' });
  assert.deepEqual(merge('favs', { was: ['x', 'y'], mine: ['x', 'z'], theirs: ['x', 'y', 'w'] }).sort(), ['w', 'x', 'z']);
  assert.deepEqual(merge('daily.log', { was: {}, mine: { d1: { time: 9, late: true } }, theirs: { d1: { time: 20 }, d2: { time: 5 } } }), { d1: { time: 20 }, d2: { time: 5 } });
});
test('games played lately on both devices are kept, with the later time', () => {
  assert.deepEqual(merge('recent', { was: { a: 1 }, mine: { a: 5, b: 2 }, theirs: { a: 3, c: 4 } }), { a: 5, b: 2, c: 4 });
});
test('a deleted key is deleted everywhere, and its marker expires', () => {
  let r = mergeAll({ local: {}, base: base({ x: 1 }), remote: cloud({ x: 1 }) });
  assert.equal(r.remote.x.j, null);
  r = mergeAll({ local: local({ x: 1 }), base: base({ x: 1 }), remote: cloud({ x: null }) });
  assert.ok('x' in r.writes && r.writes.x === undefined);
  r = mergeAll({ local: {}, base: {}, remote: cloud({ x: null }, 0), now: 100 * 864e5 });
  assert.ok(!('x' in r.remote));
});
test('nothing changed means nothing is uploaded', () => {
  const r = mergeAll({ local: local({ x: 1 }), base: base({ x: 1 }), remote: cloud({ x: 1 }) });
  assert.equal(r.remoteChanged, false);
  assert.deepEqual(r.writes, {});
});
test('a skipped key is left alone on both sides', () => {
  const r = mergeAll({ local: local({ a: 2, b: 2 }), base: base({ a: 1, b: 1 }), remote: cloud({ a: 1, b: 1 }), skip: new Set(['a']) });
  assert.equal(r.remote.a.j, '1'); assert.equal(r.remote.b.j, '2');
  assert.equal(r.base.a.h, hash('1'));
});
test('a write that could not be applied is merged again, not overwritten', () => {
  // the other device won 5; a win lands here while the upload is in flight
  const read = local({ 'record.x': rec(1, 1) });
  const r = mergeAll({ local: read, base: base({ 'record.x': rec(1, 1) }), remote: cloud({ 'record.x': rec(6, 6) }) });
  const next = advanceBase(r.base, read, ['record.x']);
  const r2 = mergeAll({ local: local({ 'record.x': rec(2, 2) }), base: next, remote: r.remote });
  assert.equal(JSON.parse(r2.remote['record.x'].j).easy.won, 7);
});
test('finished crosswords from both devices are kept, with the better time', () => {
  assert.deepEqual(merge('crossword.done.easy', { was: { 1: 90 }, mine: { 1: 90, 2: 40 }, theirs: { 1: 70, 3: 55 }, t: 50 }), { 1: 70, 2: 40, 3: 55 });
  assert.deepEqual(merge('crossword.done.easy', { was: undefined, mine: { 4: 10 }, theirs: {} }), { 4: 10 });
});
