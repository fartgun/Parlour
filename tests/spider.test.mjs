// Spider's deals and solver.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { openingPiles, seeded, wins } from '../src/games/spider/replay.js';
import { DEALS } from '../src/games/spider/won-deals.js';
import { bestLine, isDead } from '../src/games/spider/hint.js';
import { facesFor, COLS } from '../src/games/spider/replay.js';
import { solve } from '../tools/spider-deals.mjs';
import { serve, launch, phone, saved } from './helpers.mjs';

const opening = (seed) => openingPiles(seeded(seed));

test('a seed always deals the same cards (won deals depend on it)', () => {
  const print = createHash('sha256').update(JSON.stringify([opening(1000), opening(2000), opening(400000)])).digest('hex').slice(0, 16);
  assert.equal(print, '65a9e485fab410f0');
});

test('winnable deals can be won, on every level', () => {
  for (const suits of [1, 2, 3, 4]) {
    const { first, count, skip } = DEALS[suits], out = new Set(skip);
    assert.equal(out.size, skip.length);
    assert.ok(skip.every(i => i >= 0 && i < count));
    const seed = first + [...Array(count).keys()].find(i => !out.has(i)), start = opening(seed);
    const log = solve(start, suits);
    assert.ok(log && wins({ suits, start, log }), `${suits} suits, seed ${seed}`);
  }
});

test('hints give a legal move and stuck tables are recognised', () => {
  const piles = opening(400000), up = Array(104).fill(false), faces = facesFor(4);
  for (const k of COLS) up[piles[k].at(-1)] = true;
  const [m] = bestLine({ piles, up, faces });
  const card = faces[piles[m.from][m.idx]], onto = piles[m.to].at(-1);
  assert.ok(up[piles[m.from][m.idx]] && faces[onto] % 13 === card % 13 + 1);
  // ten columns of one face-up card each, none a rank apart, then two that are
  const table = (ranks) => { const p = { s: [], done: [] }; COLS.forEach((k, i) => p[k] = [i, 20 + i]); const u = Array(104).fill(false), f = Array(104).fill(0); COLS.forEach((k, i) => { u[20 + i] = true; f[20 + i] = ranks[i]; }); return { piles: p, up: u, faces: f }; };
  assert.equal(isDead(table([0, 0, 2, 2, 4, 4, 6, 6, 8, 8])), true);
  assert.equal(isDead(table([0, 1, 2, 2, 4, 4, 6, 6, 8, 8])), false);
});

// The weekly race was removed on 2026-12-25; what people did in it stays.
test('finished races still count in the forest, and old race links open the hub', async () => {
  const site = await serve(), browser = await launch();
  try {
    const log = { '2026-12-21': { time: 300, moves: 120 } };
    const { ctx, page, errors } = await phone(browser, { saved: { 'race.log': log } });
    await page.goto(site.url + '#/race');
    await page.waitForSelector('.hub-title');
    assert.equal(await page.evaluate(async () => (await import('./src/core/forest.js')).totalWins()), 1);
    assert.deepEqual(await saved(page, 'race.log'), log);
    assert.deepEqual(errors, []);
    await ctx.close();
  } finally { await browser.close(); await site.close(); }
});
