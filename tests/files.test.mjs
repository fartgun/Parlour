// The offline file list in sw.js matches what's in the repo.
import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { execFileSync } from 'node:child_process';

const ROOT = path.resolve(import.meta.dirname, '..');
const read = (f) => fs.readFileSync(path.join(ROOT, f), 'utf8');
const sw = read('sw.js');
const listed = [...sw.split('];')[0].matchAll(/'((?:src|assets)\/[^']+)'/g)].map(m => m[1]);
const walk = (d) => fs.readdirSync(path.join(ROOT, d), { withFileTypes: true }).flatMap(e => e.isDirectory() ? walk(d + '/' + e.name) : [d + '/' + e.name]);

test('every file in the offline list exists', () => assert.deepEqual(listed.filter(f => !fs.existsSync(path.join(ROOT, f))), []));
test('no file is listed twice (that breaks the offline install)', () => assert.deepEqual(listed.filter((f, i) => listed.indexOf(f) !== i), []));
test('every script and stylesheet is in the offline list', () => assert.deepEqual(walk('src').filter(f => /\.(js|css)$/.test(f) && !listed.includes(f)), []));
test('every stylesheet is linked from index.html', () => {
  const html = read('index.html');
  assert.deepEqual(walk('src').filter(f => f.endsWith('.css') && !html.includes(`href="${f}"`)), []);
});

// Phones only fetch a change when VERSION goes up.
const base = process.env.BASE_REF;
test('sw.js VERSION goes up when the app changes', { skip: !base && 'only on pull requests' }, () => {
  const git = (...a) => execFileSync('git', a, { cwd: ROOT, encoding: 'utf8' });
  const changed = git('diff', '--name-only', base, 'HEAD').split('\n').filter(f => /^(src|assets)\/|^(index\.html|manifest\.webmanifest|sw\.js)$/.test(f));
  if (!changed.length) return;
  const v = (s) => +/parlour-v(\d+)/.exec(s)[1];
  assert.ok(v(sw) > v(git('show', `${base}:sw.js`)), `${changed.length} app files changed, so raise VERSION in sw.js`);
});
