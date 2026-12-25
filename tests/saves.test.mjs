// Saving when storage is full, and backup and restore.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, phone, saved } from './helpers.mjs';

let site, browser;
before(async () => { site = await serve(); browser = await launch(); });
after(async () => { await browser?.close(); await site?.close(); });

const fill = (page, key) => page.evaluate((key) => {
  let n = 4 << 20;
  while (n >= 1) { try { localStorage.setItem(key, (localStorage.getItem(key) || '') + 'x'.repeat(n)); } catch { n >>= 1; } }
}, key);

test('a full device drops undo history before it drops a save', async () => {
  const { ctx, page } = await phone(browser);
  await page.goto(site.url);
  await page.evaluate(() => localStorage.setItem('pp.save.mahjong.undo', JSON.stringify('u'.repeat(300000))));
  await fill(page, 'junk');
  await page.evaluate(async () => (await import('./src/core/store.js')).store.set('save.spider', { big: 'y'.repeat(200000) }));
  assert.equal((await saved(page, 'save.spider')).big.length, 200000);
  await ctx.close();
});

test('when nothing more fits, the player is told and old saves stay', async () => {
  const { ctx, page } = await phone(browser, { saved: { 'save.spider': { a: 1 } } });
  await page.goto(site.url);
  await fill(page, 'junk');
  await page.evaluate(async () => (await import('./src/core/store.js')).store.set('save.spider', { big: 'y'.repeat(200000) }));
  assert.match(await page.locator('.toast').innerText(), /out of storage/i);
  assert.deepEqual(await saved(page, 'save.spider'), { a: 1 });
  await ctx.close();
});

test('a backup code brings everything back, and one restore can be undone', async () => {
  const { ctx, page } = await phone(browser, { saved: { 'save.spider': { a: 1 }, 'save.spider.undo': [1, 2], 'daily.log': { '2026-12-24': { time: 60 } }, friends: [{ uid: 'f', name: '<3 Rosie' }] } });
  await page.goto(site.url);
  const out = await page.evaluate(async () => {
    const b = await import('./src/core/backup.js');
    const code = await b.backupCode();
    localStorage.setItem('pp.save.spider', '{"a":2}'); localStorage.removeItem('pp.daily.log');
    b.restore(await b.readBackup(code.replace(/(.{40})/g, '$1\n')));
    const back = { save: localStorage['pp.save.spider'], undo: localStorage['pp.save.spider.undo'], log: localStorage['pp.daily.log'], friends: localStorage['pp.friends'] };
    b.undoRestore();
    return { ...back, undone: localStorage['pp.save.spider'], undoneLog: localStorage['pp.daily.log'] ?? null };
  });
  assert.deepEqual(out, { save: '{"a":1}', undo: '[1,2]', log: '{"2026-12-24":{"time":60}}', friends: '[{"uid":"f","name":"<3 Rosie"}]', undone: '{"a":2}', undoneLog: null });
  await ctx.close();
});

test('broken or tampered backups are refused', async () => {
  const { ctx, page } = await phone(browser);
  await page.goto(site.url);
  const tries = ['hello', '{"parlour":1}', '{"parlour":1,"data":{"x":"{oops"}}', 'PARLOUR1.abc', JSON.stringify({ parlour: 1, data: { 'record.spider': '{"1":{"streak":"\\u003cimg src=x onerror=alert(1)>"}}' } })];
  const said = await page.evaluate(async (tries) => {
    const { readBackup } = await import('./src/core/backup.js');
    return Promise.all(tries.map(t => readBackup(t).then(() => 'accepted', e => e.message)));
  }, tries);
  assert.ok(said.every(s => s !== 'accepted'), said.join(' | '));
  await ctx.close();
});
