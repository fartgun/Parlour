// Every game and screen opens on a small and a large phone, fits the screen,
// saves, and comes back the same after a reload.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, phone, gameIds } from './helpers.mjs';

let site, browser;
before(async () => { site = await serve(); browser = await launch(); });
after(async () => { await browser?.close(); await site?.close(); });

const spills = (page) => page.evaluate(() => {
  const wide = document.documentElement.scrollWidth - innerWidth;
  const off = [...document.querySelectorAll('.play-btn, .bar .btn')].filter(b => { const r = b.getBoundingClientRect(); return r.width && (r.left < -1 || r.right > innerWidth + 1 || r.bottom > innerHeight + 1); });
  return [wide > 1 ? `page ${wide}px too wide` : '', ...off.map(b => 'off screen: ' + b.getAttribute('aria-label'))].filter(Boolean);
});

async function inBatches(list, n, fn) {
  const queue = [...list];
  await Promise.all(Array.from({ length: n }, async () => { while (queue.length) await fn(queue.shift()); }));
}

test('games', { concurrency: 1 }, async (t) => {
  await inBatches(gameIds(), 4, (id) => t.test(id, async () => {
    const { ctx, page, errors } = await phone(browser);
    try {
      await page.goto(site.url + '#/' + id);
      await page.waitForSelector('.play-bar');
      await page.waitForTimeout(900);
      for (const [width, height] of [[320, 568], [430, 932]]) {
        await page.setViewportSize({ width, height }); await page.waitForTimeout(150);
        assert.deepEqual(await spills(page), [], `${width}x${height}`);
      }
      // the clock and small per-visit marks may move; the game itself may not
      const game = () => page.evaluate((id) => {
        const s = JSON.parse(localStorage.getItem('pp.save.' + id) || 'null');
        if (s) for (const k of ['time', 'started', 'state']) delete s[k];
        return JSON.stringify(s);
      }, id);
      const was = await game();
      await page.reload(); await page.waitForSelector('.play-bar'); await page.waitForTimeout(500);
      assert.equal(await game(), was);
      assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
  }));
});

test('screens', async () => {
  const { ctx, page, errors } = await phone(browser);
  for (const id of ['', 'stats', 'achievements', 'friends', 'settings', 'recap', 'forest', 'race', 'race/play', 'daily', 'daily/2026-12-20']) {
    await page.setViewportSize({ width: 320, height: 568 });
    await page.goto(site.url + '#/' + id); await page.waitForTimeout(500);
    assert.ok(await page.locator('h1').count(), id + ' has a title');
    assert.deepEqual(await spills(page), [], id);
  }
  assert.deepEqual(errors, []);
  await ctx.close();
});
