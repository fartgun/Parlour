// The daily challenge: everyone gets the same deal, however often they try it.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, phone, saved } from './helpers.mjs';

let site, browser;
before(async () => { site = await serve(); browser = await launch(); });
after(async () => { await browser?.close(); await site?.close(); });

test('a lost daily is tried again on the same deal', async () => {
  const { ctx, page, errors } = await phone(browser, { saved: { 'seen.rattle': 1 } });
  await page.clock.install({ time: new Date(2027, 2, 20, 12) });
  await page.goto(site.url);
  const day = await page.evaluate(async () => {
    const { challengeFor, todayKey } = await import('./src/daily.js');
    for (let d = 2; ; d++) { const key = todayKey(new Date(2027, 0, d, 12)); if (challengeFor(key).game === 'rattle') return key; }
  });
  const save = `daily.${day}.save.rattle`, address = site.url + '#/daily/' + day;
  await page.goto(address);
  await page.waitForSelector('.rt-die');
  const dealt = await saved(page, save);

  // come back to it with every box filled and the animal ahead
  await page.goto(site.url + '#/daily');
  await page.waitForSelector('.dl-card');
  const lost = { ...dealt, state: 'playing', D: { ...dealt.D, over: true, card: [Array(13).fill(0), Array(13).fill(5)] } };
  await page.evaluate(([k, v]) => localStorage.setItem('pp.' + k, JSON.stringify(v)), [save, lost]);
  await page.goto(address);
  await page.locator('.modal button', { hasText: 'Same deal again' }).click();
  await page.waitForSelector('.modal-wrap', { state: 'detached' });
  await page.waitForFunction(k => JSON.parse(localStorage.getItem('pp.' + k))?.state === 'ready', save);
  assert.equal((await saved(page, save)).seed, dealt.seed);

  // away from the daily, a new game is a new game again
  await page.goto(site.url + '#/rattle');
  await page.waitForSelector('.rt-die');
  const own = await saved(page, 'save.rattle');
  await page.click('[aria-label="New game"]');
  await page.waitForFunction(s => JSON.parse(localStorage.getItem('pp.save.rattle')).seed !== s, own.seed);
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('a won daily keeps its deal number when it is played again', async () => {
  for (const id of ['freecell', 'inkgram']) {
    const { ctx, page, errors } = await phone(browser, { saved: { [id + '.next.hard']: 7 } });
    await page.clock.install({ time: new Date(2027, 2, 20, 12) });
    await page.goto(site.url);
    const c = await page.evaluate(async (id) => {
      const { challengeFor, todayKey } = await import('./src/daily.js');
      for (let d = 2; ; d++) { const c = challengeFor(todayKey(new Date(2027, 0, d, 12))); if (c.game === id) return c; }
    }, id);
    // what a win leaves behind: no save, and the next number up
    await page.evaluate(([k, n]) => localStorage.setItem(k, n), [`pp.daily.${c.key}.${id}.next.${c.level}`, c.number + 1]);
    await page.goto(site.url + '#/daily/' + c.key);
    const save = `daily.${c.key}.save.${id}`;
    await page.waitForFunction(k => JSON.parse(localStorage.getItem('pp.' + k)), save);
    assert.equal((await saved(page, save)).number, c.number, id);
    assert.equal(await saved(page, id + '.next.hard'), 7, 'the player’s own numbers stay put');
    assert.deepEqual(errors, []);
    await ctx.close();
  }
});
