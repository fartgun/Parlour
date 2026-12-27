// Can every word be read? Opens each game on small and large phones, plays at
// it a little, presses every button, and looks for words that are cut off,
// covered up, spilling out of their box or printed over each other (look.mjs).
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, phone, gameIds } from './helpers.mjs';
import { look } from './look.mjs';

let site, browser;
before(async () => { site = await serve(); browser = await launch(); });
after(async () => { await browser?.close(); await site?.close(); });

// Things pass over each other while they move, so a fault has to stay put.
async function unreadable(page) {
  let last = null;
  for (let i = 0; i < 9; i++) {
    const now = await page.evaluate(look);
    last = last ? last.filter(x => now.includes(x)) : now;
    if (!last.length) return [];
    await page.waitForTimeout(350);
  }
  return last;
}
const resize = async (page, [width, height]) => { await page.setViewportSize({ width, height }); await page.waitForTimeout(250); };
async function inBatches(list, n, fn) {
  const queue = [...list];
  await Promise.all(Array.from({ length: n }, async () => { while (queue.length) await fn(queue.shift()); }));
}

test('the check itself', async () => {
  const { ctx, page } = await phone(browser);
  const see = async (html) => { await page.setContent(`<meta name="viewport" content="width=device-width"><body style="margin:0;font:16px/1.2 sans-serif">${html}</body>`); return (await page.evaluate(look)).map(x => x.split(':')[0]); };
  assert.deepEqual(await see('<button style="padding:8px">Fine</button><p>Also fine</p>'), []);
  assert.deepEqual(await see('<div style="width:40px;overflow:hidden;white-space:nowrap">Far too long for this</div>'), ['cut']);
  assert.deepEqual(await see('<div style="width:60px;height:20px;border:1px solid red">Far too long for this</div>'), ['spills']);
  assert.deepEqual(await see('<b>+2</b><div style="position:absolute;left:0;top:8px;width:50px;height:50px;background:#fff"></div>'), ['covered']);
  assert.deepEqual(await see('<b style="position:absolute;left:0;top:0">One</b><i style="position:absolute;left:6px;top:4px">Two</i>'), ['overlaps']);
  assert.deepEqual(await see('<p style="position:absolute;left:380px;white-space:nowrap">Off the edge</p>'), ['cut']);
  await ctx.close();
});

test('games', { concurrency: 4 }, async (t) => {
  await inBatches(gameIds(), 4, (id) => t.test(id, async () => {
    const { ctx, page, errors } = await phone(browser);
    const small = [320, 568], usual = [411, 891];
    const bad = async (where) => { for (const size of [small, [360, 640], usual]) { await resize(page, size); assert.deepEqual(await unreadable(page), [], `${where}, ${size.join('x')}`); } };
    try {
      await resize(page, small);
      await page.goto(site.url + '#/' + id);
      await page.waitForSelector('.play-bar'); await page.waitForTimeout(900);
      await bad('first visit');
      await page.evaluate((id) => localStorage.setItem('pp.seen.' + id, '1'), id);
      await page.reload(); await page.waitForSelector('.play-bar'); await page.waitForTimeout(900);
      // the same taps every time, all over the board
      const box = await page.evaluate(() => { const a = document.querySelector('.bar').getBoundingClientRect().bottom, b = document.querySelector('.play-bar').getBoundingClientRect().top; return [a, b]; });
      for (let i = 1; i <= 24; i++) {
        if (await page.locator('.modal-wrap').count()) break;
        await page.touchscreen.tap(12 + (i * 97) % 296, box[0] + 10 + (i * 61) % Math.max(1, box[1] - box[0] - 20));
        await page.waitForTimeout(60);
      }
      await bad('mid-game');
      const buttons = page.locator('.bar-actions .btn, .play-btn');
      for (let i = 0, n = await buttons.count(); i < n; i++) {
        await resize(page, small);
        await page.reload(); await page.waitForSelector('.play-bar'); await page.waitForTimeout(600);
        const b = buttons.nth(i), name = await b.getAttribute('aria-label');
        if (!await b.isVisible() || await b.isDisabled()) continue;
        await b.evaluate(el => el.click()); await page.waitForTimeout(350);
        assert.deepEqual(await unreadable(page), [], `after ${name}, ${small.join('x')}`);
      }
      assert.deepEqual(errors, []);
    } finally { await ctx.close(); }
  }));
});

test('screens', async () => {
  const { ctx, page } = await phone(browser, { saved: { favs: ['spider', 'littlecross', 'dots', 'backgammon'], recent: { masquerade: 3, chesspuzzles: 2, spiderette: 1 }, 'save.masquerade': null } });
  for (const id of ['', 'shelf/cards', 'shelf/board', 'shelf/words', 'shelf/all', 'stats', 'achievements', 'friends', 'settings', 'recap', 'forest', 'quests', 'daily']) {
    for (const size of [[320, 568], [411, 891]]) {
      await resize(page, size);
      await page.goto(site.url + '#/' + id); await page.waitForTimeout(500);
      assert.deepEqual(await unreadable(page), [], `#/${id}, ${size.join('x')}`);
    }
  }
  await ctx.close();
});

test('Dominoes: a hand full of drawn tiles leaves the stock readable', async () => {
  const { newGame } = await import('../src/games/dominoes/rules.js');
  const { ctx, page } = await phone(browser, { saved: { 'seen.dominoes': 1 } });
  await resize(page, [320, 568]);
  const S = newGame(5, 'easy'); S.hands[1].push(...S.stock.splice(-12));
  await page.goto(site.url);
  await page.evaluate((S) => { localStorage.setItem('pp.save.dominoes', JSON.stringify({ level: 'easy', seed: 5, S, ply: 4, time: 9, state: 'playing', hintsUsed: 0, undosUsed: 0 })); location.hash = '#/dominoes'; }, S);
  await page.waitForSelector('.dm-back'); await page.waitForTimeout(300);
  assert.ok(await page.locator('.dm-back').count() > 15);
  assert.deepEqual(await unreadable(page), []);
  await ctx.close();
});

test('arcade guides draw their dark lines on pale paper in a dark theme', async () => {
  const { ctx, page } = await phone(browser, { saved: { theme: 'night' } });
  await page.goto(site.url + '#/darts'); await page.waitForSelector('.intro-art');
  const { paper, line } = await page.evaluate(() => { const el = document.querySelector('.intro-art'), sum = (c) => c.match(/[\d.]+/g).slice(0, 3).reduce((n, v) => n + +v, 0); return { paper: sum(getComputedStyle(el).backgroundColor), line: sum(getComputedStyle(el).color) }; });
  assert.ok(paper - line > 350, `${paper} against ${line}`);
  await ctx.close();
});

test('Larder: every animal and every step up fits its panel', { concurrency: 4 }, async (t) => {
  const { ANIMALS, newGame, place } = await import('../src/games/larder/rules.js');
  const { COLS, ROWS } = await import('../src/games/larder/maps.js');
  await inBatches([[320, 568], [360, 640], [375, 667], [411, 891]], 4, (size) => t.test(size.join('x'), async () => {
    const { ctx, page } = await phone(browser, { saved: { 'seen.larder': 1 } });
    await resize(page, size); await page.goto(site.url);
    for (const k of Object.keys(ANIMALS)) for (const [lv, br] of [[1, null], [2, null], [3, 'a'], [3, 'b'], [4, 'a'], [4, 'b']]) {
      const S = newGame('oak', 'easy', 5); S.berries = 9999;
      let a = null;
      for (let y = 0; y < ROWS && !a; y++) for (let x = 0; x < COLS && !a; x++) a = place(S, k, x, y);
      Object.assign(a, { lv, br, spent: 1890, fresh: 0, kills: 1234, mode: 'strong' });
      await page.evaluate(() => { location.hash = '#/'; }); await page.waitForSelector('.hub');
      await page.evaluate((G) => { localStorage.setItem('pp.save.larder', JSON.stringify(G)); location.hash = '#/larder'; }, { level: 'easy', S, marks: [], back: 0, time: 10, state: 'playing', hintsUsed: 0, undosUsed: 0 });
      await page.waitForSelector('.ld-canvas'); await page.waitForTimeout(250);
      const wood = await page.locator('.ld-canvas[role]').boundingBox();
      await page.mouse.click(wood.x + wood.width * (a.x + .5) / COLS, wood.y + wood.height * (a.y + .5) / ROWS);
      await page.waitForSelector('.ld-panel:not([hidden])');
      assert.deepEqual(await unreadable(page), [], `${k} ${lv}${br || ''}`);
    }
    await ctx.close();
  }));
});

test('Cribbage: only cards in your hand say what they would score', async () => {
  const { ctx, page } = await phone(browser, { saved: { 'seen.cribbage': 1, 'cribbage.level': 'easy', cribbageQuick: true } });
  await page.addInitScript(() => { const later = window.setTimeout; window.setTimeout = (fn, ms, ...a) => later(fn, ms / 6, ...a); });
  await page.goto(site.url + '#/cribbage'); await page.waitForSelector('.cb-table'); await page.waitForTimeout(500);
  let seen = 0;
  for (let i = 0; i < 400 && seen < 12; i++) {
    const got = await page.evaluate(() => {
      const G = JSON.parse(localStorage.getItem('pp.save.cribbage'));
      if (!G) return null;
      const badges = [...document.querySelectorAll('.cb-gain')].filter(b => b.offsetParent).map(b => +b.closest('.card').dataset.id);
      const tap = (c) => document.querySelector(`.card[data-id="${c}"]`).dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
      const stray = badges.filter(c => !G.D.left?.[0].includes(c));
      if (!document.querySelector('.cb-panel').hidden) document.querySelector('.cb-go').click();
      else if (G.D.phase === 'lay') { if (G.sel.length < 2) G.D.hands[0].slice(0, 2).forEach(tap); else document.querySelector('.cb-btn').click(); }
      else if (G.D.turn === 0) (badges.length ? badges.slice(0, 1) : G.D.left[0]).forEach(tap);
      return { n: badges.length, stray };
    });
    if (!got) break;
    assert.deepEqual(got.stray, []);
    if (got.n) seen++;
    await page.waitForTimeout(60);
  }
  assert.ok(seen, 'saw a badge');
  await ctx.close();
});

test('Quests: every kind of week and every season fits', async () => {
  const { SEASONS } = await import('../src/core/quest-rules.js');
  for (const [i, day] of [[0, 28], [1, 35], [2, 42], [3, 49], [1, 100], [2, 200], [3, 290], [0, 370]]) {
    // a third of the year has some prints, a third is full and a third is empty
    const done = {};
    for (let w = 0; w < 52; w++) if ((w + i) % 3) for (let q = 0; q < 3; q++) done[new Date(Date.UTC(2027, 11, 6 + w * 7)).toISOString().slice(0, 10) + '/' + q] = 'x';
    const { ctx, page } = await phone(browser, { saved: { 'quest.done': i === 3 ? {} : done, 'quest.seen': Object.fromEntries(SEASONS.map(s => [s.id, 99])), ach: { 'quests-first': 'x', 'quests-25': 'x', 'quests-dragon': 'x' } } });
    await page.clock.setFixedTime(new Date(2026, 11, day, 12));
    for (const size of [[320, 568], [411, 891]]) for (const id of ['', 'quests', 'forest']) {
      await resize(page, size);
      await page.goto(site.url + '#/' + id); await page.reload(); await page.waitForTimeout(500);
      assert.deepEqual(await unreadable(page), [], `#/${id}, day ${day}, ${size.join('x')}`);
    }
    await ctx.close();
  }
});
