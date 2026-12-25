// Shared by the browser tests: serves the repo under /Parlour/ (as GitHub
// Pages does) and opens it in Chromium as a phone.
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { chromium, devices } from 'playwright';

export const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TYPES = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.webmanifest': 'application/manifest+json', '.svg': 'image/svg+xml', '.png': 'image/png', '.woff2': 'font/woff2' };

// `edit(file, text)` can change what's served, to stand in for a new release.
export async function serve() {
  const site = { edit: null, hits: [] };
  const server = http.createServer((req, res) => {
    const file = decodeURIComponent(new URL(req.url, 'http://x').pathname).replace(/^\/Parlour\//, '') || 'index.html';
    const full = path.join(ROOT, file);
    site.hits.push(file);
    if (!full.startsWith(ROOT + path.sep) || !fs.existsSync(full) || !fs.statSync(full).isFile()) { res.writeHead(404); return res.end(); }
    let body = fs.readFileSync(full);
    if (site.edit) body = site.edit(file, body.toString('utf8')) ?? body;
    res.writeHead(200, { 'content-type': TYPES[path.extname(full)] || 'application/octet-stream', 'cache-control': 'no-cache' });
    res.end(body);
  });
  await new Promise(r => server.listen(0, '127.0.0.1', r));
  site.url = `http://127.0.0.1:${server.address().port}/Parlour/`;
  site.close = () => { server.closeAllConnections(); return new Promise(r => server.close(r)); };
  return site;
}

export const launch = () => chromium.launch({ executablePath: process.env.CHROME || undefined });
export async function phone(browser, { sw = false, saved = {} } = {}) {
  const ctx = await browser.newContext({ ...devices['Pixel 7'], serviceWorkers: sw ? 'allow' : 'block' });
  await ctx.addInitScript((saved) => {
    if (localStorage.getItem('test.seeded')) return;
    localStorage.setItem('test.seeded', '1');
    for (const [k, v] of Object.entries(saved)) localStorage.setItem('pp.' + k, JSON.stringify(v));
  }, saved);
  const page = await ctx.newPage();
  const errors = [];
  page.on('pageerror', e => errors.push(e.message));
  return { ctx, page, errors };
}
export const saved = (page, key) => page.evaluate(k => JSON.parse(localStorage.getItem('pp.' + k)), key);
// ONLY=plots,trails npm test looks at just those games while you work on them
const only = process.env.ONLY?.split(',');
export const gameIds = () => [...fs.readFileSync(path.join(ROOT, 'src/app.js'), 'utf8').matchAll(/^ {2}\{ id: '(\w+)'/gm)].map(m => m[1]).filter(id => !only || only.includes(id));
