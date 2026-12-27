// Playing by keyboard or with a screen reader: names for everything, dialogs
// that hold the focus, and board games that work without a pointer.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import { serve, launch, phone, gameIds, saved } from './helpers.mjs';

const axe = fs.readFileSync(createRequire(import.meta.url).resolve('axe-core/axe.min.js'), 'utf8');
let site, browser;
test.before(async () => { site = await serve(); browser = await launch(); });
test.after(async () => { await browser.close(); await site.close(); });
const focused = (page) => page.evaluate(() => document.activeElement.getAttribute('aria-label') || document.activeElement.textContent.trim());
async function open(id, saves = {}) {
  const t = await phone(browser, { saved: saves });
  await t.page.goto(site.url + '#/' + id);
  await t.page.waitForSelector(id ? 'h1' : '.shelf-door');
  return t;
}

test('no screen has a control without a name or a wrong role', { timeout: 240000 }, async () => {
  const { ctx, page } = await open('');
  await page.close();
  const ids = ['', 'shelf/cards', 'shelf/all', 'settings', 'stats', 'achievements', 'friends', 'daily', 'forest', 'quests', 'recap', ...gameIds()], bad = [];
  await Promise.all([0, 1, 2].map(async (k) => {
    for (const id of ids.filter((_, i) => i % 3 === k)) {
      const p = await ctx.newPage();
      await p.goto(site.url + '#/' + id);
      await p.waitForSelector(id ? 'h1' : '.shelf-door');
      await p.waitForTimeout(500);
      await p.evaluate(axe);
      const found = await p.evaluate(async () => (await window.axe.run(document, { resultTypes: ['violations'] })).violations
        .filter(v => v.impact === 'critical').map(v => `${v.id} ${v.nodes[0].target}`));
      bad.push(...found.map(f => `${id || 'hub'}: ${f}`));
      await p.close();
    }
  }));
  await ctx.close();
  assert.deepEqual(bad, []);
});

test('the options sheet holds the focus and gives it back', async () => {
  const { ctx, page } = await open('jars');
  await page.focus('[data-options]');
  await page.keyboard.press('Enter');
  await page.waitForSelector('.sheet');
  assert.equal(await page.getAttribute('.sheet', 'aria-modal'), 'true');
  for (let i = 0; i < 8; i++) {
    await page.keyboard.press('Tab');
    assert.ok(await page.evaluate(() => !!document.activeElement.closest('.sheet')), 'Tab left the sheet');
  }
  await page.keyboard.press('Escape');
  await page.waitForSelector('.sheet', { state: 'detached' });
  assert.ok(await page.evaluate(() => document.activeElement.matches('[data-options]')));
  await ctx.close();
});

test('leaving a game lands back on its tile, where the shelf was scrolled to', async () => {
  const { ctx, page } = await open('');
  await page.click('[data-shelf="match"]');
  await page.waitForSelector('.tile-wrap');
  assert.equal(await page.evaluate(() => scrollY), 0);
  await page.locator('[data-id="jars"] .tile').scrollIntoViewIfNeeded();
  const y = await page.evaluate(() => scrollY);
  await page.click('[data-id="jars"] .tile');
  await page.waitForSelector('.jr-jar');
  assert.equal(await focused(page), 'Ink Jars');
  await page.click('[aria-label="Back to games"]');
  await page.waitForSelector('.tile-wrap');
  assert.equal(await page.evaluate(() => document.activeElement.closest('[data-id]')?.dataset.id), 'jars');
  assert.ok(Math.abs(await page.evaluate(() => scrollY) - y) < 3);
  await page.click('[aria-label="Back to games"]');
  await page.waitForSelector('.shelf-door');
  assert.equal(await page.evaluate(() => document.activeElement.dataset.shelf), 'match');
  await ctx.close();
});

for (const id of ['spider', 'solitaire', 'peaks', 'pyramid', 'freecell', 'rummy']) {
  test(`${id} can be played from the keyboard`, async () => {
    const { ctx, page, errors } = await open(id, { ['seen.' + id]: 1 });
    await page.waitForTimeout(1500); // the deal
    const names = new Set(), before = JSON.stringify(await saved(page, 'save.' + id));
    // walk the table, pressing everything on the way, until something moves
    let moved = false;
    // (in FreeCell only the bottom card of a column is sure to go somewhere)
    for (const key of [...(id === 'freecell' ? 'DDDDDDDDDDRRRR' : 'DDRDLDRRDRURDRRULLLDLLLURRRDRRR')]) {
      await page.keyboard.press({ D: 'ArrowDown', U: 'ArrowUp', L: 'ArrowLeft', R: 'ArrowRight' }[key]);
      names.add(await focused(page));
      await page.keyboard.press('Enter');
      await page.waitForTimeout(450);
      if (JSON.stringify(await saved(page, 'save.' + id)) !== before && names.size > 3) { moved = true; break; }
    }
    assert.ok(moved, 'nothing moved; visited ' + [...names].join(', '));
    assert.ok([...names].every(n => /^(Stock|\w+ of (spades|hearts|diamonds|clubs))$/.test(n)), [...names].join(', '));
    assert.deepEqual(errors, []);
    await ctx.close();
  });
}

test('tiles, pipes, pots and mines answer to Enter', async () => {
  for (const [id, piece, sign] of [['mahjong', '.mj-tile:not(.blocked)', '.mj-tile.sel'], ['minesweeper', '.ms-cell', '.ms-cell.is-open'], ['sudoku', '.sd-cell[data-i="40"]', '.sd-cell.sel[data-i="40"]'], ['inkbelt', '.ib-pot.front', '.ib-pot.on-belt']]) {
    const { ctx, page } = await open(id);
    await page.waitForSelector(piece);
    await page.waitForTimeout(700);
    await page.focus(piece);
    await page.keyboard.press('Enter');
    await page.waitForSelector(sign, { timeout: 4000 });
    await ctx.close();
  }
});

test('shapes on colours can be switched on in Ink Jars', async () => {
  const { ctx, page } = await open('jars');
  await page.waitForSelector('.jr-seg');
  const mark = () => page.evaluate(() => getComputedStyle(document.querySelector('.jr-seg'), '::after').clipPath);
  assert.equal(await mark(), 'none');
  await page.click('[data-options]');
  await page.click('.switch[aria-label="Shapes on colours"]');
  assert.match(await mark(), /polygon/);
  await ctx.close();
});
