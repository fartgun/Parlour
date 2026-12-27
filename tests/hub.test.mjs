// The home screen: every game can be found, and yours come first.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, phone, saved, gameIds } from './helpers.mjs';

let site, browser;
before(async () => { site = await serve(); browser = await launch(); });
after(async () => { await browser?.close(); await site?.close(); });
const names = (page, title) => page.locator('.hub-part', { hasText: title }).locator('.tile-name').allTextContents();

test('every game is on one shelf, and all of them are under All games', { skip: !!process.env.ONLY }, async () => {
  const { ctx, page, errors } = await phone(browser);
  await page.goto(site.url); await page.waitForSelector('.shelf-door');
  const shelves = await page.locator('.shelf-door').evaluateAll(all => all.map(d => [d.dataset.shelf, +d.textContent.match(/(\d+)( games)?$/)[1]]));
  const seen = [];
  for (const [id, count] of shelves) {
    await page.goto(site.url + '#/shelf/' + id); await page.waitForSelector('.tile-wrap');
    const on = await page.locator('.tile-wrap').evaluateAll(all => all.map(t => t.dataset.id));
    assert.equal(on.length, count, id);
    if (id === 'all') assert.deepEqual([...on].sort(), gameIds().sort());
    else if (id !== 'two') seen.push(...on);
    await page.goto(site.url + '#/'); await page.waitForSelector('.shelf-door');
  }
  assert.deepEqual(seen.sort(), gameIds().sort());
  assert.deepEqual(errors, []);
  await ctx.close();
});

test('games played lately come up on the home screen, favourites above them', async () => {
  const { ctx, page } = await phone(browser, { saved: { favs: ['spider'], recent: { chess: 5, spider: 9, dens: 7 } } });
  await page.goto(site.url + '#/shelf/match'); await page.waitForSelector('.tile-wrap');
  await page.click('[data-id="caps"] .tile'); await page.waitForSelector('.play-bar');
  assert.ok((await saved(page, 'recent')).caps > 9);
  await page.goBack(); await page.waitForSelector('.hub--shelf');
  await page.click('[data-id="jars"] .tile-fav');
  await page.goto(site.url + '#/'); await page.waitForSelector('.shelf-door');
  assert.deepEqual(await names(page, 'Favourites'), ['Spider', 'Ink Jars']);
  assert.deepEqual(await names(page, 'Played lately'), ['Caps', 'Dens', 'Chess']);
  await ctx.close();
});

test('search finds a game from any shelf and is still there after playing it', async () => {
  const { ctx, page } = await phone(browser);
  await page.goto(site.url); await page.fill('.hub-search-input', 'nonogram');
  assert.deepEqual(await page.locator('.tile-name:visible').allTextContents(), ['Inkgram']);
  assert.ok(!await page.locator('.hub-home').isVisible());
  await page.press('.hub-search-input', 'Enter'); await page.waitForSelector('.play-bar');
  await page.click('[aria-label="Back to games"]'); await page.waitForSelector('.hub-search');
  assert.equal(await page.inputValue('.hub-search-input'), 'nonogram');
  await page.click('[aria-label="Clear search"]');
  assert.ok(await page.locator('.hub-home').isVisible());
  await page.fill('.hub-search-input', 'snake');
  assert.equal(await page.locator('.tile-name:visible').first().textContent(), 'Snake');
  await page.fill('.hub-search-input', 'zzz');
  assert.match(await page.locator('.hub-empty').textContent(), /No game matches “zzz”/);
  await ctx.close();
});
