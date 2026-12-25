// Ink Jars and Ink Belt: the original levels and every daily are dealt
// exactly as they always were, the newer levels can all be won, and they
// start just past wherever a player had got to.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { serve, launch, phone, saved } from './helpers.mjs';
import * as jars from '../src/games/jars/rules.js';
import * as belt from '../src/games/inkbelt/belt.js';
import { rng, sceneFor } from '../src/games/inkbelt/scenes.js';
import { pictureGrid } from '../src/games/inkbelt/pictures.js';

const LEVELS = ['easy', 'medium', 'hard'];
const print = (x) => createHash('md5').update(JSON.stringify(x)).digest('hex').slice(0, 10);
const range = (n, from = 1) => Array.from({ length: n }, (_, i) => from + i);
function seeded(seed, fn) { const was = Math.random; Math.random = rng(seed); try { return fn(); } finally { Math.random = was; } }

// Made with the code as it was before the newer levels. If one of these
// changes, levels people have already played (or a dated daily) have changed.
test('original levels never change', () => {
  const now = {
    jars: LEVELS.map(lv => print([...range(60), 1000, 1355, 1380].map(n => jars.newGame(lv, n)))),
    belt: LEVELS.map(lv => print([1, 9, 30, 1000, 1355, 1377].map(n => seeded(n * 7919, () => belt.newGame(lv, n))))),
    pictures: print(range(1500).map(n => pictureGrid(sceneFor(n), 16, true))),
  };
  assert.deepEqual(now, GOLDEN);
});
const GOLDEN = { jars: ['f87ce17300', '87fccb83ca', '238e5af304'], belt: ['3dc031c408', '7a8f5c7c8b', '761314126b'], pictures: '6f374916e3' };

test('every newer Ink Jars level can be finished', () => {
  for (const lv of LEVELS) for (const from of [1, 42]) for (const n of range(60, from)) {
    const g = jars.twistGame(lv, n, from), want = jars.twistsFor(lv, n, from);
    assert.deepEqual(g.twists || [], want, `${lv} ${n}`);
    let s = g.jars;
    for (const [a, b] of jars.solve(s, g.X)) { assert.ok(jars.canPour(s, a, b, g.X)); s = jars.pour(s, a, b, g.X).jars; }
    assert.ok(jars.solved(s), `${lv} ${n}`);
  }
});

test('every newer Ink Belt level can be won', () => {
  for (const lv of LEVELS) for (const from of [1, 42]) for (const n of range(20, from)) {
    const g = belt.newGame(lv, n, from);
    assert.ok(belt.botPlay(belt.clone(g)).won, `${lv} ${n} ${g.twists}`);
  }
});

let site, browser;
before(async () => { site = await serve(); browser = await launch(); });
after(async () => { await browser?.close(); await site?.close(); });
async function open(id, saves) {
  const { ctx, page } = await phone(browser, { saved: saves });
  await page.goto(site.url + '#/' + id);
  await page.waitForSelector('.play-bar'); await page.waitForTimeout(700);
  return { ctx, page };
}

test('newer levels start past where the player had got to', async () => {
  for (const id of ['jars', 'inkbelt']) {
    let { ctx, page } = await open(id, { [id + '.next.easy']: 41 });
    assert.equal(await saved(page, id + '.from.easy'), 42);
    const s = await saved(page, 'save.' + id);
    assert.equal(s.number, 41);
    if (id === 'jars') assert.deepEqual(s.jars, jars.newGame('easy', 41).jars);
    else assert.deepEqual(s.grid, belt.newGame('easy', 41).grid);
    await ctx.close();
    ({ ctx, page } = await open(id, {}));
    assert.equal((await saved(page, 'save.' + id)).from, 1, 'a new player starts on them');
    assert.equal(await saved(page, id + '.from.easy'), null, 'but nothing is settled until they play');
    await ctx.close();
  }
});

test('a daily tried again is the same deal', async () => {
  // Ink Belt after a full tray, and Ink Jars one pour from the end
  for (const [id, end, button] of [
    ['inkbelt', s => ({ ...s, started: true, over: true, tray: s.queues.map(q => q[0]).slice(0, s.tray.length), lostPot: s.queues.flat().at(-1) }), null],
    ['jars', s => ({ ...s, state: 'playing', moves: 9, jars: [[0, 0, 0], [0], ...s.jars.slice(2).map((_, k) => (k < Math.max(...s.jars.flat()) ? Array(4).fill(k + 1) : []))] }), [1, 0]],
  ]) {
    const { ctx, page } = await open(id, {});
    const day = await page.evaluate(async (id) => {
      const { challengeFor } = await import('./src/daily.js');
      for (let d = 1; ; d++) { const key = `2026-11-${String(d).padStart(2, '0')}`; if (challengeFor(key).game === id) return key; }
    }, id);
    const save = `daily.${day}.save.${id}`, address = site.url + '#/daily/' + day;
    await page.goto(address); await page.waitForSelector('.is-daily .play-bar'); await page.waitForTimeout(700);
    const dealt = await saved(page, save);
    await page.goto(site.url + '#/daily'); await page.waitForSelector('.dl-card');
    await page.evaluate(([k, v]) => localStorage.setItem('pp.' + k, JSON.stringify(v)), [save, end(dealt)]);
    await page.goto(address); await page.waitForSelector('.is-daily .play-bar'); await page.waitForTimeout(700);
    if (button) for (const i of button) await page.click(`.jr-jar[data-i="${i}"]`);
    await page.locator('.modal button', { hasText: 'Same deal again' }).click();
    await page.waitForFunction(k => { const s = JSON.parse(localStorage.getItem('pp.' + k)); return s && !s.over && !s.moves; }, save);
    const again = await saved(page, save);
    assert.deepEqual(id === 'jars' ? again.jars : [again.grid, again.queues], id === 'jars' ? dealt.jars : [dealt.grid, dealt.queues], id);
    await ctx.close();
  }
});

test('a daily keeps the original levels', async () => {
  // the first of this year's dates that fall on each game
  const { ctx, page } = await open('jars', {});
  const days = await page.evaluate(async () => {
    const { challengeFor } = await import('./src/daily.js');
    const out = {};
    for (let d = 1; d < 29; d++) { const c = challengeFor(`2026-11-${String(d).padStart(2, '0')}`); out[c.game] ??= { key: c.key, level: c.level, number: c.number }; }
    return { jars: out.jars, inkbelt: out.inkbelt };
  });
  await ctx.close();
  for (const [id, c] of Object.entries(days)) {
    const { ctx, page } = await open('daily/' + c.key, { [`${id}.from.${c.level}`]: 5 });
    const s = await saved(page, `daily.${c.key}.save.${id}`);
    assert.equal(s.number, c.number); assert.equal(s.from, null);
    if (id === 'jars') assert.deepEqual(s.jars, jars.newGame(c.level, c.number).jars);
    else assert.deepEqual(s.grid, belt.newGame(c.level, c.number).grid);
    await ctx.close();
  }
});
