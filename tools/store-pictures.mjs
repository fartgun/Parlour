// Takes the Play Store screenshots (1080x1920) and draws the feature graphic
// (1024x500) from the running app, so they can be redone after any change:
//   python3 -m http.server 8000 &   (cd tests && npm install)
//   node tools/store-pictures.mjs http://localhost:8000/ <out folder>
import { createRequire } from 'node:module';
import fs from 'node:fs';
import path from 'node:path';
const { chromium } = createRequire(new URL('../tests/package.json', import.meta.url))('playwright');
const [url = 'http://localhost:8000/', out = 'store-pictures', only] = process.argv.slice(2);
fs.mkdirSync(out, { recursive: true });
const browser = await chromium.launch();

const rec = (played, won, bestTime) => ({ played, won, streak: 3, bestStreak: 7, bestTime, fewest: null });
const played = {}; // a few weeks of play, so the bars and the forest aren't empty
for (const [g, n] of Object.entries({ spider: 24, solitaire: 12, hearts: 9, crossword: 16, wordsearch: 6, mahjong: 21, smash: 8, sudoku: 18, inkbelt: 14, jars: 12, dens: 15, trails: 11, ember: 13, larder: 9, thicket: 12, ludo: 8, checkers: 10, pool: 9, darts: 7 })) {
  played['record.' + g] = g === 'spider' ? { 2: rec(Math.round(n * 1.4), n, 214) } : { easy: rec(Math.round(n * 1.4), n, 214), medium: rec(Math.round(n * 1.4), n, 341) };
}
async function open(name, keys = {}) {
  const ctx = await browser.newContext({ viewport: { width: 360, height: 640 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true, serviceWorkers: 'block' });
  const page = await ctx.newPage();
  await page.goto(url);
  await page.evaluate((all) => { localStorage.clear(); for (const [k, v] of Object.entries(all)) localStorage.setItem('pp.' + k, JSON.stringify(v)); }, { theme: 'paper', sound: false, 'install.hidden': true, ...played, ...keys });
  await page.goto(url + '#/' + name); await page.reload(); await page.waitForTimeout(1200);
  for (let i = 0; i < 4 && await page.locator('.modal-wrap button').count(); i++) { await page.locator('.modal-wrap button').last().click(); await page.waitForTimeout(350); }
  page.done = async (file) => { await page.waitForTimeout(500); await page.screenshot({ path: path.join(out, file + '.png') }); await ctx.close(); };
  page.save = () => page.evaluate(g => JSON.parse(localStorage.getItem('pp.save.' + g)), name);
  return page;
}
const level = (p, label) => p.locator('button', { hasText: label }).first().click().then(() => p.waitForTimeout(1500));

const shots = {
  async '1-home'() {
    const now = Date.now(), p = await open('', { favs: ['spider', 'larder', 'crossword', 'mahjong'], recent: { hearts: now, dens: now - 1e6, inkbelt: now - 2e6, ludo: now - 3e6 } });
    await p.done('1-home');
  },
  async '2-spider'() {
    const p = await open('spider'); await level(p, 'Medium');
    for (let i = 0; i < 9; i++) { // follow the hints for a while
      const before = JSON.stringify((await p.save())?.moves ?? i);
      const cards = p.locator('.card[data-id]'), n = await cards.count();
      for (let k = n - 1 - (i * 7) % 20; k >= 0; k -= 3) { await cards.nth(k).click({ timeout: 300, force: true }).catch(() => {}); if (JSON.stringify((await p.save())?.moves) !== before) break; }
      await p.waitForTimeout(350);
    }
    await p.done('2-spider');
  },
  async '3-larder'() {
    const p = await open('larder');
    await p.locator('.ld-card[data-k="squirrel"]').click();
    const b = await p.locator('.ld-canvas[role]').boundingBox();
    await p.touchscreen.tap(b.x + 6.5 * b.width / 9, b.y + 2.5 * b.height / 11); await p.waitForTimeout(400);
    const g = await p.save(), one = g.S.animals[0];
    g.S.wave = 7; g.S.berries = 165; g.S.acorns = 22; g.time = 402; g.state = 'playing';
    g.S.animals = [['squirrel', 6, 2, 3], ['bear', 6, 3, 2], ['owl', 3, 5, 3], ['frog', 5, 5, 2], ['fox', 2, 3, 2], ['bunny', 4, 8, 2]].map(([k, x, y, lv], i) => ({ ...one, id: 900 + i, k, x, y, lv }));
    await p.evaluate(v => localStorage.setItem('pp.save.larder', JSON.stringify(v)), g); await p.reload(); await p.waitForTimeout(1000);
    await p.locator('.play-btn[data-id="go"]').click(); await p.waitForTimeout(17000);
    await p.done('3-larder');
  },
  async '4-crossword'() {
    const p = await open('crossword'); await p.keyboard.press('ArrowRight'); await p.waitForTimeout(300);
    await p.evaluate(async () => { // most of it filled in
      const { PUZZLES } = await import('./src/games/crossword/puzzles.js'), k = 'pp.save.crossword', G = JSON.parse(localStorage.getItem(k));
      const grid = PUZZLES[G.level][G.number - 1].split(' ')[0].replaceAll('/', '');
      G.vals = [...grid].map((c, i) => (c === '#' ? '#' : i < 28 ? c.toUpperCase() : '.')).join(''); G.sel = 28; G.time = 97; G.state = 'playing';
      localStorage.setItem(k, JSON.stringify(G));
    });
    await p.reload(); await p.waitForTimeout(1000); await p.done('4-crossword');
  },
  async '5-forest'() { const p = await open('forest'); await p.waitForTimeout(1200); await p.done('5-forest'); },
  async '6-hearts'() {
    const p = await open('hearts');
    const tap = (i) => p.evaluate(n => { const c = [...document.querySelectorAll('.card[data-id]')].filter(c => c.getBoundingClientRect().top > 380); c[n % c.length].dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true })); }, i);
    for (const i of [1, 6, 11]) { await tap(i); await p.waitForTimeout(250); }
    await p.locator('button', { hasText: /Pass to/ }).click(); await p.waitForTimeout(4500);
    for (let i = 0; i < 13; i++) { await tap(i); await p.waitForTimeout(60); }
    await p.waitForTimeout(900);
    await p.done('6-hearts');
  },
  async '7-ink-belt'() {
    const p = await open('inkbelt');
    await p.touchscreen.tap(110, 430); await p.waitForTimeout(500); await p.touchscreen.tap(180, 430); await p.waitForTimeout(2300);
    await p.done('7-ink-belt');
  },
  async '8-mahjong'() { const p = await open('mahjong'); await level(p, 'Medium'); await p.done('8-mahjong'); },
};
await Promise.all([0, 1].map(async (k) => { const list = Object.keys(shots).filter(n => !only || n.includes(only)); for (let i = k; i < list.length; i += 2) await shots[list[i]]().catch(e => console.log(list[i], e.message.split('\n')[0])); }));

// The feature graphic: a print sheet of the app's own tile pictures.
if (!only || only === 'feature') {
  const page = await browser.newPage({ viewport: { width: 1024, height: 500 } });
  await page.goto(url + '#/shelf/all'); await page.waitForTimeout(1500);
  await page.evaluate((names) => {
    const art = names.map((n) => { const w = document.querySelector(`.tile-wrap[data-id="${n}"]`); return `<div class="cell" style="${w.getAttribute('style') || ''}">${w.querySelector('.tile-art').outerHTML}</div>`; });
    document.body.replaceWith(document.createElement('body'));
    document.body.innerHTML = `<style>
      html, body { all: unset; display: block; } .page { position: fixed; inset: 0; overflow: hidden; background: var(--teal); }
      .printed { position: absolute; left: -36px; top: -52px; width: 1096px; display: grid; grid-template-columns: repeat(5, 1fr); gap: 16px; }
      .cell { height: 138px; border: 3px solid var(--ink); border-radius: 14px; background: var(--paper); box-shadow: 5px 5px 0 var(--ink); overflow: hidden; display: grid; }
      .cell .tile-art { width: 100%; height: 100%; margin: 0; border: 0; border-radius: 0; } .cell svg { width: 100%; height: 100%; }
      .plate { position: absolute; left: 50%; top: 50%; translate: -50% -50%; padding: 20px 54px 30px; background: var(--paper); border: 5px solid var(--ink); border-radius: 22px; box-shadow: 9px 9px 0 var(--ink); }
      .plate h1 { font: 800 118px/1 var(--font-display); letter-spacing: -4px; margin: 0; color: var(--ink); }
    </style><div class="page"><div class="printed">${art.join('')}</div><div class="plate"><h1 class="ink-title">Parlour</h1></div></div>`;
  }, ['larder', 'spider', 'dens', 'crossword', 'ember', 'mahjong', 'ludo', 'solitaire', 'hearts', 'chess', 'thicket', 'pool', 'jars', 'inkbelt', 'clutch', 'sudoku', 'peekaboo', 'darts', 'dominoes', 'snake']);
  await page.waitForTimeout(500);
  await page.screenshot({ path: path.join(out, 'feature-1024x500.jpg'), type: 'jpeg', quality: 95 });
}
await browser.close();
