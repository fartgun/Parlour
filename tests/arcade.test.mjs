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
