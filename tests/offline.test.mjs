// The offline copy (sw.js), updates, and screens that fail to open.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, phone, saved, gameIds } from './helpers.mjs';

let site, browser;
before(async () => { site = await serve(); browser = await launch(); });
after(async () => { await browser?.close(); await site?.close(); });

const installed = (page) => page.waitForFunction(() => navigator.serviceWorker.controller);
const open = async (page, id) => { await page.goto(site.url + '#/' + id); await page.waitForSelector('.play-bar'); };

test('after one visit, everything opens with no connection', async () => {
  const { ctx, page, errors } = await phone(browser, { sw: true });
  await page.goto(site.url); await installed(page);
  await ctx.setOffline(true);
  await page.goto(site.url + '?from=home'); await page.waitForSelector('.shelf-door');
  for (const id of gameIds()) await open(page, id);
  for (const id of ['stats', 'settings', 'achievements', 'friends', 'daily', 'recap', 'forest', 'quests']) { await page.goto(site.url + '#/' + id); await page.waitForSelector('.bar-title'); }
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('a second visit downloads nothing but the update check', async () => {
  const { ctx, page } = await phone(browser, { sw: true });
  await page.goto(site.url); await installed(page); await page.waitForTimeout(500);
  site.hits.length = 0;
  await page.reload(); await page.waitForSelector('.shelf-door'); await page.waitForTimeout(1500);
  assert.deepEqual(site.hits.filter(f => f !== 'sw.js'), []);
  await ctx.close();
});

test('an update waits for the game to be left, then takes over', async () => {
  const { ctx, page, errors } = await phone(browser, { sw: true });
  await page.goto(site.url); await installed(page);
  await open(page, 'jars');
  const was = await saved(page, 'save.jars');
  site.edit = (file, text) => file === 'sw.js' ? text.replace(/parlour-v\d+/, 'parlour-v99999') : file === 'src/app.js' ? text.replace("'printed in inkpress'", "'a newer print'") : null;
  try {
    await page.evaluate(async () => {
      navigator.serviceWorker.addEventListener('controllerchange', () => { window.__updated = true; });
      await (await navigator.serviceWorker.getRegistration()).update();
    });
    await page.waitForFunction(async () => { const k = await caches.keys(); return k.length === 1 && k[0] === 'parlour-v99999'; });
    await page.waitForFunction(() => window.__updated);
    assert.ok(await page.locator('.play-bar').isVisible(), 'the game is still on screen');
    await page.locator('[aria-label="Back to games"]').click();
    await page.waitForFunction(() => document.querySelector('.hub-foot')?.textContent === 'a newer print');
    assert.deepEqual((await saved(page, 'save.jars')).jars, was.jars);
    assert.deepEqual(errors, []);
  } finally { site.edit = null; }
  await ctx.close();
});

test('a save the game cannot read is set aside, and a new game starts', async () => {
  const { ctx, page } = await phone(browser, { saved: { 'save.solitaire': { piles: 5 }, 'record.solitaire': { 1: { played: 3, won: 2, streak: 2, bestStreak: 2, bestTime: 90, fewest: null } } } });
  await page.goto(site.url + '#/solitaire');
  await page.getByRole('button', { name: 'New game' }).click();
  await page.waitForSelector('.play-bar');
  assert.equal(await page.evaluate(() => localStorage.getItem('parlour.unreadable.save.solitaire')), '{"piles":5}');
  assert.equal((await saved(page, 'record.solitaire'))[1].won, 2);
  await ctx.close();
});

test('going back before a game has loaded stays on the hub', async () => {
  const { ctx, page } = await phone(browser);
  await page.goto(site.url);
  await page.route('**/games/mahjong/*.js', async (r) => { await new Promise(ok => setTimeout(ok, 700)); await r.continue(); });
  await page.evaluate(() => { location.hash = '#/mahjong'; });
  await page.waitForTimeout(150);
  await page.evaluate(() => { location.hash = '#/'; });
  await page.waitForTimeout(1500);
  assert.ok(await page.locator('.hub-title').isVisible());
  await ctx.close();
});

test('a screen that will not download says so and offers another go', async () => {
  const { ctx, page } = await phone(browser);
  await page.goto(site.url);
  await page.route('**/stats-screen.js', r => r.abort());
  await page.evaluate(() => { location.hash = '#/stats'; });
  await page.getByRole('button', { name: 'Try again' }).waitFor();
  await ctx.close();
});

test('opening and closing games does not pile up memory or run down the battery', async () => {
  const { ctx, page } = await phone(browser);
  await page.addInitScript(() => {
    window.__contexts = [];
    const AC = window.AudioContext;
    window.AudioContext = class extends AC { constructor(...a) { super(...a); window.__contexts.push(this); } };
  });
  await page.goto(site.url); await page.waitForSelector('.shelf-door');
  const cdp = await ctx.newCDPSession(page);
  await cdp.send('Performance.enable'); await cdp.send('HeapProfiler.enable');
  const nodes = async () => {
    await cdp.send('HeapProfiler.collectGarbage');
    return (await cdp.send('Performance.getMetrics')).metrics.find(m => m.name === 'Nodes').value;
  };
  const visit = async (id) => { await page.evaluate(i => { location.hash = '#/' + i; }, id); await page.waitForTimeout(300); };
  const round = async () => { for (const id of ['dens', 'spider', 'stats', 'jars', 'daily']) { await visit(id); await visit(''); } await page.waitForTimeout(400); };
  await round();
  const was = await nodes();
  await round(); await round();
  const now = await nodes();
  assert.ok(now - was < 1500, `${now - was} page elements left behind`); // one hub is about this many
  // silence in the background: the audio hardware is let go
  await page.locator('.hub-stats').tap(); await page.waitForTimeout(100);
  assert.deepEqual(await page.evaluate(() => window.__contexts.map(c => c.state)), ['running']);
  await page.evaluate(() => { Object.defineProperty(document, 'hidden', { get: () => true }); document.dispatchEvent(new Event('visibilitychange')); });
  await page.waitForTimeout(2200);
  assert.deepEqual(await page.evaluate(() => window.__contexts.map(c => c.state)), ['suspended']);
  await ctx.close();
});
