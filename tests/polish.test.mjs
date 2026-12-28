// Faults in the way things look and move that have been fixed once already.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, phone } from './helpers.mjs';

let site, browser;
before(async () => { site = await serve(); browser = await launch(); });
after(async () => { await browser?.close(); await site?.close(); });

async function open(game) {
  const { ctx, page } = await phone(browser, { saved: { ['seen.' + game]: 1 } });
  await page.goto(site.url + '#/' + game);
  await page.locator('.stage .bar').waitFor();
  await page.waitForTimeout(600);
  return { ctx, page };
}

test('a pop-up message in a game stays on the top bar, clear of the board', async () => {
  const { ctx, page } = await open('dominoes');
  const [slip, bar] = await page.evaluate(async () => {
    (await import('./src/core/ui.js')).toast('Every square is full, but three letters aren’t right');
    await new Promise(r => setTimeout(r, 500));
    return ['.toast', '.stage > .bar'].map(s => document.querySelector(s).getBoundingClientRect().toJSON());
  });
  assert.ok(slip.top >= 0 && slip.bottom <= bar.bottom + 8, `message ${slip.top} to ${slip.bottom}, bar ends at ${bar.bottom}`);
  await ctx.close();
});

test('confetti falls behind the win card, whichever comes first', async () => {
  const { ctx, page } = await open('freecell');
  const cut = await page.evaluate(async () => {
    const ui = await import('./src/core/ui.js'), look = () => document.querySelector('.confetti').style.clipPath;
    ui.confetti(5); const none = look();
    const close = ui.modal({ title: 'Done', buttons: [{ label: 'Menu' }] }), after = look();
    document.querySelector('.confetti').remove();
    ui.confetti(5); const before = look();
    close(); await new Promise(r => setTimeout(r, 300));
    return { none, after, before, gone: look() };
  });
  assert.equal(cut.none, ''); assert.match(cut.after, /^path\(evenodd/); assert.match(cut.before, /^path\(evenodd/); assert.equal(cut.gone, '');
  await ctx.close();
});

test('the top bar has its full height before the board is measured', async () => {
  const { ctx, page } = await phone(browser, { saved: { 'seen.words': 1 } });
  await page.goto(site.url);
  await page.locator('.hub').first().waitFor();
  const tops = await page.evaluate(() => new Promise(done => {
    const seen = [];
    new MutationObserver(() => { const f = document.querySelector('.ws-field'); if (f) seen.push(Math.round(f.getBoundingClientRect().top)); }).observe(document.body, { childList: true, subtree: true });
    location.hash = '#/words'; setTimeout(() => done(seen), 1200);
  }));
  assert.ok(tops.length, 'the game opened'); assert.equal(new Set(tops).size, 1, `the board's top moved: ${tops}`);
  await ctx.close();
});

test('a dropping disc is behind the front of every hole it passes', async () => {
  const { ctx, page } = await open('fourrow');
  const z = await page.evaluate(() => {
    const cell = document.querySelector('.ff-cell'), css = getComputedStyle(cell);
    return { own: css.clipPath !== 'none' || css.zIndex !== 'auto', front: +getComputedStyle(cell, '::after').zIndex };
  });
  assert.equal(z.own, false, 'a hole with a layer of its own can’t cover a disc from another'); assert.ok(z.front > 1);
  await ctx.close();
});
