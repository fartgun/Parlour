// The arcade games: their rules repeat exactly from a seed (dailies and saves
// depend on it), a saved game carries on where it was, and one that moves by
// itself stops when you look away.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, phone, saved } from './helpers.mjs';

const rules = (id) => import(`../src/games/${id}/rules.js`);
const again = (S) => JSON.parse(JSON.stringify(S));
// plays `n` ticks, prodding the game now and then, always the same way
const PLAY = {
  snake: (m, S, n) => { for (let i = 0; i < n; i++) { if (i % 90 === 0) m.turn(S, (S.dir + 1) % 4); m.step(S, 1 / 120); } },
  treehouse: (m, S, n) => { for (let i = 0; i < n; i++) { m.step(S, 1 / 120); if (S.cur && Math.abs(S.cur[S.cur.along] - S.rooms.at(-1)[S.cur.along]) < 1.5) m.drop(S); } },
  flutter: (m, S, n) => { for (let i = 0; i < n; i++) { if (S.y > 70) m.flap(S); m.step(S, 1 / 120); } },
  woodpile: (m, S, n) => { for (let i = 0; i < n; i++) { if (i % 60 === 0) m.side(S, i % 120 ? 1 : -1); if (i % 200 === 0) m.spin(S); m.step(S, 1 / 120, i % 300 > 150); } },
  hollow: (m, S, n) => { for (let i = 0; i < n; i++) { S.turn += .01; m.step(S, 1 / 120); } },
  rollaway: (m, S, n) => { for (let i = 0; i < n; i++) { S.to = Math.sin(i / 200) * 3; m.step(S, 1 / 120); } },
  tangle: (m, S, n) => { for (let i = 0; i < n; i++) { S.me.to = i / 90; m.step(S, 1 / 60); } },
  pingpong: (m, S, n) => { for (let i = 0; i < n; i++) { if (S.b) S.bats[0].to = S.b.x1 + 3; m.step(S, 1 / 120); } },
  darts: (m, S, n) => { for (let i = 0; i < n; i++) { if (S.phase === 'aim') m.toss(S, 50 + i % 7, 30); m.step(S); } },
  archery: (m, S, n) => { for (let i = 0; i < n; i++) { if (S.phase === 'aim') m.loose(S, i % 5, 2); m.step(S); } },
  pool: (m, S, n) => { for (let i = 0; i < n; i++) { if (S.phase === 'aim') m.shoot(S, S.aim + .02, .9); m.step(S); } },
  kickabout: (m, S, n) => { for (let i = 0; i < n; i++) { if (S.phase === 'aim') m.flick(S, 4, -Math.PI / 2, .7); m.step(S); } },
};
for (const [id, play] of Object.entries(PLAY)) test(`${id}: the same seed plays out the same, saved or not`, async () => {
  const m = await rules(id);
  for (const level of ['easy', 'medium', 'hard']) {
    const a = m.newGame(level, 12345), b = again(m.newGame(level, 12345));
    play(m, a, 900); play(m, b, 900);
    assert.deepEqual(again(a), again(b));
    const c = again(a); play(m, a, 600); play(m, c, 600);
    assert.deepEqual(again(a), again(c), level + ', after a reload');
    assert.notDeepEqual(again(m.newGame(level, 1)), again(m.newGame(level, 2)));
  }
});
test('Sandfall: no grain is lost, and the box survives being saved', async () => {
  const m = await rules('sandfall'), S = m.newGame('hard', 7), g = m.unpack(S.sand); let put = 0;
  for (let i = 0; i < 5; i++) { put += (await rules('woodpile')).shape(S.cur.k, 0).length * m.FINE ** 2; m.side(S, g, i % 2 ? 1 : -1); m.drop(S, g); for (let n = 0; n < 60; n++) m.flow(g, n % 2); }
  assert.equal(g.reduce((n, v) => n + (v > 0), 0), put);
  assert.deepEqual([...m.unpack(m.pack(g))], [...g]);
});
test('Totter: a straight pile stands still, a block off the end falls', async () => {
  const m = await rules('totter'), S = m.newGame('easy', 3);
  const settle = () => { for (let i = 0; i < 1400; i++) { const o = m.step(S, 1 / 120); if (o && o.e !== 'thud') return o.e; } return 'never'; };
  for (let i = 0; i < 4; i++) { S.held.k = 'bear'; S.held.x = 50; m.drop(S); assert.equal(settle(), 'settled'); }
  assert.ok(S.done.every(b => Math.abs(b.x - 50) < 1 && Math.abs(b.a) < .02), JSON.stringify(S.done));
  S.held.x = 50 + m.LEVELS.easy.log + 6; m.drop(S); assert.equal(settle(), 'lost');
});
test('Darts: what a dart scores, and going past nothing', async () => {
  const m = await rules('darts'), at = (n, t) => m.value(...m.bed(n, t)).score;
  assert.deepEqual([at(20, 3), at(6, 2), at(11, 1), m.value(m.CX, m.CY).score, m.value(1, 1).score], [60, 12, 11, 50, 0]);
  for (const level of ['easy', 'hard']) for (let n = level === 'hard' ? 2 : 1; n <= 170; n++) { const [b, t] = m.best(n, level === 'hard'), left = n - (b === 25 ? 25 * t : b * t); assert.ok(left === 0 ? level === 'easy' || t === 2 : left >= (level === 'hard' ? 2 : 1), `${level} ${n}: ${b} x${t}`); }
  const S = m.newGame('pair', 1); S.left[0] = S.start = 10; m.toss(S, ...m.bed(20, 1)); let o; while (!(o = m.step(S)));
  assert.equal(o.e, 'bust'); assert.equal(S.left[0], 10);
});
test('Pool: the animal finishes games, and every one ends on the black', async () => {
  const m = await rules('pool');
  for (let seed = 1; seed < 5; seed++) {
    const S = m.newGame('hard', seed); let t = 0;
    while (!S.over && t++ < 300000) { if (S.phase === 'aim') { const o = m.advise(S, 0); m.shoot(S, o.a, o.p); } m.step(S); }
    assert.ok(S.over); assert.ok(S.balls.find(b => b.k === 'black').out);
  }
});
test('Kickabout: a ball over the line is a goal for the right side', async () => {
  const m = await rules('kickabout'), S = m.newGame('pair', 1), b = m.ball(S);
  S.discs = [b, { ...S.discs[1], x: m.W / 2, y: 20 }]; b.y = 10; m.flick(S, 1, -Math.PI / 2, 1);
  let o; do o = m.step(S); while (o.e === 'roll');
  assert.equal(o.e, 'goal'); assert.deepEqual(S.score, [1, 0]);
});

let site, browser;
before(async () => { site = await serve(); browser = await launch(); });
after(async () => { await browser?.close(); await site?.close(); });
test('a moving game waits for a tap, pauses, and comes back paused', async () => {
  const { ctx, page, errors } = await phone(browser, { saved: { 'seen.flutter': 1 } });
  await page.goto(site.url + '#/flutter'); await page.waitForSelector('.ar-note:not([hidden])');
  const age = async () => { await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); return (await saved(page, 'save.flutter')).S.age; };
  assert.equal(await age(), 0);
  await page.locator('.ar-board').tap(); await page.waitForTimeout(500);
  assert.ok(await page.locator('.ar-note').isHidden());
  await page.locator('.play-btn[data-id="pause"]').click();
  const at = (await saved(page, 'save.flutter')).S.age; assert.ok(at > 0);
  await page.waitForTimeout(400);
  await page.reload(); await page.waitForSelector('.ar-note:not([hidden])');
  assert.match(await page.locator('.ar-note').innerText(), /Paused/);
  assert.equal((await saved(page, 'save.flutter')).S.age, at);
  assert.deepEqual(errors, []); await ctx.close();
});
