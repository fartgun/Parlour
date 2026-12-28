// Weekly quests: the same for everyone, always possible, and never undone.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { ROOT, serve, launch, phone, saved } from './helpers.mjs';
import { SEASONS, SPOTLIGHT, weekOf, daysOf, daysLeft, questsFor, seasonOf, printsIn, movedIn } from '../src/core/quest-rules.js';
import { mergeKey, isSynced } from '../src/core/sync-merge.js';

const GAMES = [...fs.readFileSync(path.join(ROOT, 'src/app.js'), 'utf8').matchAll(/^ {2}\{ id: '(\w+)'.*?kind: '(\w+)'/gm)].map(m => ({ game: m[1], kind: m[2] }));
const weeks = Array.from({ length: 130 }, (_, i) => weekOf(new Date(2026, 11, 21 + i * 7)));

test('weeks run Monday to Sunday, across New Year and clock changes', () => {
  assert.equal(weekOf(new Date(2026, 11, 27, 23, 59)), '2026-12-21');
  assert.equal(weekOf(new Date(2026, 11, 28)), '2026-12-28');
  assert.equal(weekOf(new Date(2027, 0, 3)), '2026-12-28');
  assert.deepEqual(daysOf('2026-12-28').slice(-3), ['2027-01-01', '2027-01-02', '2027-01-03']);
  assert.equal(daysLeft('2026-12-28', '2027-01-03'), 0);
  assert.equal(new Set(weeks).size, 130);
});
test('every game on the hub gets a turn in SPOTLIGHT (add new ones in a row at the end)', () => {
  assert.deepEqual(GAMES.map(g => g.game).filter(id => !SPOTLIGHT.flat().includes(id)), []);
  assert.deepEqual(SPOTLIGHT.flat().filter(id => !GAMES.some(g => g.game === id)), []);
  assert.ok(SPOTLIGHT.every(row => new Set(row).size === 3));
});
test('every week can be finished, and starts unfinished', () => {
  const none = { wins: [], dailies: 0 };
  const all = { wins: daysOf('2026-12-28').flatMap(day => GAMES.map(g => ({ ...g, rank: 1, day }))), dailies: 7 };
  for (const w of weeks) {
    const list = questsFor(w);
    assert.equal(list.length, 3);
    for (const q of list) {
      assert.equal(q.count(none), 0, q.text); assert.ok(q.count(all) >= q.goal, q.text);
      for (const p of q.parts?.(all) || []) assert.ok(p.done, `${q.text}: ${p.label}`);
    }
  }
});
test('each season has time for all its animals, and prints add up over the years', () => {
  for (const s of SEASONS) assert.ok(weeks.slice(0, 52).filter(w => seasonOf(w) === s).length * 3 >= s.animals.at(-1).at + 12, s.id);
  const [winter, spring] = SEASONS;
  const done = { '2026-12-28/0': 'x', '2027-02-22/1': 'x', '2027-12-06/2': 'x', '2027-03-01/0': 'x' };
  assert.equal(printsIn(winter, done), 3); assert.equal(printsIn(spring, done), 1);
  assert.deepEqual(movedIn(winter, 3).map(a => a.id), ['penguin']);
});
test('two devices keep every win, print and look', () => {
  const merge = (k, m, t) => JSON.parse(mergeKey(k, '{}', JSON.stringify(m), JSON.stringify(t), 1, 2).value);
  assert.deepEqual(merge('quest.wins.2026-12-28', { a: 'caps easy' }, { b: 'caps easy' }), { a: 'caps easy', b: 'caps easy' });
  assert.deepEqual(merge('quest.done', { 'w/0': '1', 'w/1': '5' }, { 'w/1': '3', 'w/2': '4' }), { 'w/0': '1', 'w/1': '3', 'w/2': '4' });
  assert.deepEqual(merge('quest.seen', { winter: 3 }, { winter: 8 }), { winter: 8 });
  assert.ok(['quest.wins.2026-12-28', 'quest.done', 'quest.seen'].every(isSynced));
});

let site, browser;
before(async () => { site = await serve(); browser = await launch(); });
after(async () => { await browser?.close(); await site?.close(); });
test('a win is counted, a finished quest says so and brings the penguin', async () => {
  const { ctx, page, errors } = await phone(browser, { saved: { 'quest.done': { '2027-12-06/0': 'x', '2027-12-06/1': 'x' }, 'ach.feats': { 'quests.done': 2 } } });
  await page.clock.install({ time: new Date(2026, 11, 29, 12) });
  await page.goto(site.url); await page.waitForSelector('.qs-banner');
  const win = (game, level) => page.evaluate(async ([g, l]) => { (await import('/Parlour/src/core/stats.js')).recordWin(g, l, {}, { time: 60 }); }, [game, level]);
  await win('inkbelt', 'easy'); await page.clock.runFor(5);
  await win('inkbelt', 'easy'); await page.clock.runFor(5);
  assert.equal(Object.keys(await saved(page, 'quest.wins.2026-12-28')).length, 2);
  assert.equal(Object.keys(await saved(page, 'quest.done')).length, 2, 'the same game twice is one of the three');
  await win('hollow', 'hard');
  assert.ok((await saved(page, 'quest.done'))['2026-12-28/0']);
  const slips = [];
  // read in one go: the page's clock keeps running, so a slip seen in one call can be gone by the next
  for (let i = 0; i < 40; i++) { await page.clock.runFor(700); const up = await page.locator('.ach-slip').allInnerTexts(); assert.ok(up.length <= 1, 'one slip at a time'); slips.push(...up); }
  assert.ok(slips.some(s => /Penguin moved in/.test(s)), slips.join('|'));
  await page.evaluate(() => { location.hash = '#/quests'; }); await page.waitForSelector('.qs-quest');
  assert.match(await page.locator('.qs-says').innerText(), /Penguin moved in/);
  assert.equal(await page.locator('.qs-quest.is-done').count(), 1);
  assert.equal(await page.locator('.qs-animal').count(), 1);
  assert.deepEqual(await saved(page, 'quest.seen'), { winter: 3 });
  await page.evaluate(() => { location.hash = '#/forest'; }); await page.waitForSelector('.qs-plot');
  assert.equal(await page.locator('.qs-plot').count(), 4);
  // records cleared, and the next week: nothing earned is taken back
  await page.evaluate(async () => { (await import('/Parlour/src/core/stats.js')).clearRecords('hollow'); });
  await page.clock.setFixedTime(new Date(2027, 1, 20, 12)); await page.reload(); await page.waitForSelector('.qs-plot');
  assert.equal(await page.locator('.qs-animal').count(), 1);
  assert.equal(await saved(page, 'quest.wins.2026-12-28'), null, 'old lists of wins are tidied away');
  assert.deepEqual(errors, []);
  await ctx.close();
});
test('dailies finished this week count, whatever their game was dealt from', async () => {
  const { ctx, page } = await phone(browser, { saved: { 'daily.log': { '2026-12-21': { time: 50 }, '2026-12-22': { time: 50 }, '2026-12-26': { time: 50, late: true }, '2026-12-20': { time: 9 } } } });
  await page.clock.setFixedTime(new Date(2026, 11, 27, 12));
  await page.goto(site.url + '#/quests'); await page.waitForSelector('.qs-quest');
  assert.ok((await saved(page, 'quest.done'))['2026-12-21/2']);
  assert.match(await page.locator('.qs-week-head').innerText(), /last day/);
  await ctx.close();
});
