// The sync engine in the real app, against a stand-in for the cloud.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, phone, saved } from './helpers.mjs';

let site, browser;
before(async () => { site = await serve(); browser = await launch(); });
after(async () => { await browser?.close(); await site?.close(); });

const rec = (played, won) => ({ 1: { played, won, streak: won, bestStreak: won, bestTime: 100, fewest: null } });

// One cloud document, kept by the test, shared by any number of devices.
function makeCloud() {
  const cloud = { doc: null, writes: 0, pages: [], lose: false };
  cloud.join = async (ctx, page) => {
    cloud.pages.push(page);
    await ctx.exposeFunction('__cloudGet', () => cloud.doc);
    await ctx.exposeFunction('__cloudSet', (seen, next) => {
      if (JSON.stringify(cloud.doc) !== seen) return 'retry';
      cloud.doc = JSON.parse(next); cloud.writes++;
      if (cloud.lose) return 'lost';
      for (const p of cloud.pages) p.evaluate(d => window.__watch?.(d), cloud.doc).catch(() => {});
      return 'ok';
    });
    await ctx.addInitScript(() => {
      const user = { uid: 'u1', email: 'player@example.com', name: 'Player' };
      window.__parlourSyncBackend = {
        onUser: (cb) => setTimeout(() => cb(user), 0),
        signIn: async () => {}, signOut: async () => {},
        async transact(uid, fn) {
          for (;;) {
            const doc = await window.__cloudGet();
            const next = fn(doc && structuredClone(doc));
            await window.__midway?.();
            if (!next) return;
            const r = await window.__cloudSet(JSON.stringify(doc), JSON.stringify(next));
            if (r === 'lost') await new Promise(() => {}); // the page never hears back
            if (r === 'ok') return;
          }
        },
        watch: (uid, cb) => { window.__watch = cb; setTimeout(() => cb(null), 0); return () => {}; },
        get: async () => null, put: async () => {}, del: async () => {}, list: async () => [],
      };
    });
  };
  return cloud;
}
async function device(cloud, keys = {}) {
  const d = await phone(browser, { saved: { 'sync.on': true, ...keys } });
  await cloud.join(d.ctx, d.page);
  await d.page.goto(site.url);
  return d;
}
const synced = (d) => d.page.waitForFunction(() => +localStorage.getItem('pp.sync.last') > 0);
const syncNow = (d) => d.page.evaluate(async () => (await import('./src/core/sync.js')).syncNow());
const write = (d, k, v) => d.page.evaluate(async ([k, v]) => (await import('./src/core/store.js')).store.set(k, v), [k, v]);
const cloudRec = (cloud) => JSON.parse(cloud.doc.keys['record.spider'].j)[1];

test('wins on two devices add up on both', async () => {
  const cloud = makeCloud();
  const a = await device(cloud, { 'record.spider': rec(3, 3) }); await synced(a);
  const b = await device(cloud, { 'record.spider': rec(2, 2) }); await synced(b);
  await a.page.waitForFunction(() => JSON.parse(localStorage.getItem('pp.record.spider'))[1].won === 5);
  assert.equal((await saved(b.page, 'record.spider'))[1].won, 5);
  assert.deepEqual([...a.errors, ...b.errors], []);
  await a.ctx.close(); await b.ctx.close();
});

test('closing the app mid-upload does not count wins twice', async () => {
  const cloud = makeCloud();
  const a = await device(cloud, { 'record.spider': rec(1, 1) }); await synced(a);
  await write(a, 'record.spider', rec(2, 2));
  cloud.lose = true;
  a.page.evaluate(async () => { (await import('./src/core/sync.js')).syncNow(); }).catch(() => {});
  while (cloudRec(cloud).won !== 2) await a.page.waitForTimeout(30);
  cloud.lose = false;
  await a.page.evaluate(() => localStorage.setItem('pp.sync.last', '0'));
  await a.page.reload(); await synced(a); await syncNow(a);
  assert.equal(cloudRec(cloud).won, 2);
  // and a win made after the lost reply is still added
  await write(a, 'record.spider', rec(3, 3)); await syncNow(a);
  assert.equal(cloudRec(cloud).won, 3);
  await a.ctx.close();
});

test('a win that lands during a sync keeps the other device\'s wins', async () => {
  const cloud = makeCloud();
  const a = await device(cloud, { 'record.spider': rec(1, 1) }); await synced(a);
  cloud.doc.keys['record.spider'] = { j: JSON.stringify(rec(6, 6)), t: Date.now() }; cloud.doc.by = 'other';
  await a.page.evaluate((r) => { window.__midway = async () => { window.__midway = null; (await import('./src/core/store.js')).store.set('record.spider', r); }; }, rec(2, 2));
  await syncNow(a); await syncNow(a);
  assert.equal(cloudRec(cloud).won, 7);
  assert.equal((await saved(a.page, 'record.spider'))[1].won, 7);
  await a.ctx.close();
});

test('two tabs do not double a win', async () => {
  const cloud = makeCloud();
  const a = await device(cloud, { 'record.spider': rec(1, 1) }); await synced(a);
  const tab = await a.ctx.newPage(); await tab.goto(site.url); await tab.waitForTimeout(500);
  await write(a, 'record.spider', rec(2, 2));
  await Promise.all([a.page, tab].map(p => p.evaluate(async () => (await import('./src/core/sync.js')).syncNow())));
  await syncNow(a);
  assert.equal(cloudRec(cloud).won, 2);
  await a.ctx.close();
});

test('a game left open picks up what the other device played', async () => {
  const cloud = makeCloud();
  const a = await device(cloud); await synced(a);
  await a.page.goto(site.url + '#/dens'); await a.page.waitForSelector('.play-bar'); await a.page.waitForTimeout(600);
  await syncNow(a);
  const game = await saved(a.page, 'save.dens');
  cloud.doc.keys['save.dens'] = { j: JSON.stringify({ ...game, time: 777, state: 'playing' }), t: Date.now() }; cloud.doc.by = 'other';
  await syncNow(a);
  await a.page.waitForFunction(() => /12:5[78]/.test(document.querySelector('.bar-stats')?.textContent));
  assert.ok((await saved(a.page, 'save.dens')).time >= 777);
  assert.deepEqual(a.errors, []);
  await a.ctx.close();
});

test('an idle clock never beats real moves on the other device', async () => {
  const cloud = makeCloud();
  const a = await device(cloud); await synced(a);
  await write(a, 'save.spider', { time: 5 }); // no one has touched this device
  cloud.doc.keys['save.spider'] = { j: JSON.stringify({ time: 60 }), t: Date.now() - 60000 }; cloud.doc.by = 'other';
  await syncNow(a);
  assert.equal((await saved(a.page, 'save.spider')).time, 60);
  await a.ctx.close();
});

test('a game in play is not uploaded over and over', async () => {
  const cloud = makeCloud();
  const a = await device(cloud); await synced(a); await syncNow(a);
  const before = cloud.writes;
  for (let i = 0; i < 3; i++) { await write(a, 'save.spider', { time: i }); await a.page.waitForTimeout(5000); }
  assert.equal(cloud.writes, before);
  await write(a, 'favs', ['spider']); await a.page.waitForTimeout(5000);
  assert.equal(cloud.writes, before + 1);
  await a.ctx.close();
});

test('too big to upload: records still travel', async () => {
  const cloud = makeCloud();
  const a = await device(cloud, { 'record.spider': rec(4, 4), 'save.spider': { log: 'x'.repeat(980000) } }); await synced(a);
  assert.equal(cloudRec(cloud).won, 4);
  assert.ok(!cloud.doc.keys['save.spider']);
  assert.equal((await saved(a.page, 'save.spider')).log.length, 980000);
  await a.ctx.close();
});

test('an account deleted on another device signs this one out, and nothing goes back up', async () => {
  const cloud = makeCloud();
  const d = await device(cloud, { 'record.spider': rec(3, 2), friends: [{ uid: 'u2', name: 'Pal' }] });
  await synced(d);
  assert.ok(cloud.doc);
  cloud.doc = null; const writes = cloud.writes;
  await d.page.evaluate(() => window.__watch(undefined));
  await d.page.waitForFunction(() => !localStorage.getItem('pp.sync.on'));
  await write(d, 'spider.suits', 4); await syncNow(d);
  assert.equal(cloud.writes, writes);
  assert.equal(cloud.doc, null);
  assert.equal((await saved(d.page, 'record.spider'))[1].won, 2); // the games stay
  assert.equal(await saved(d.page, 'friends'), null);
  await d.ctx.close();
});
