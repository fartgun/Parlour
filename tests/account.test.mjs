// Deleting an account leaves nothing behind in the cloud, and can be retried.
import test from 'node:test';
import assert from 'node:assert/strict';
import { eraseAccount } from '../src/core/account.js';

function cloudWith(paths, fail) {
  const docs = new Map(Object.entries(paths)), log = [];
  return {
    docs, log,
    get: async (p) => docs.get(p) ?? null,
    del: async (p) => { if (p === fail) throw new Error('no'); docs.delete(p); log.push(p); },
    list: async (c) => [...docs.keys()].filter(p => p.startsWith(c + '/')).map(p => ({ id: p.slice(c.length + 1) })),
    where: async (c, field, op, v) => [...docs].filter(([p, d]) => p.startsWith(c + '/') && (op === '==' ? d[field] === v : d[field].includes(v))).map(([p]) => ({ id: p.slice(c.length + 1) })),
    deleteUser: async () => log.push('user'),
  };
}
const world = () => ({
  'users/me': { keys: { friends: { j: '[{"uid":"pal","name":"Pal"}]' } } }, 'users/pal': {},
  'profiles/me': {}, 'profiles/pal': {}, 'profiles/pal/inbox/me': {}, 'profiles/me/inbox/x': {},
  'codes/AAAA': { uid: 'me' }, 'codes/BBBB': { uid: 'pal' },
  'matches/me_pal_dots': { players: ['me', 'pal'] }, 'matches/pal_x_dots': { players: ['pal', 'x'] },
});

test('everything about the player goes, and nobody else’s', async () => {
  const c = cloudWith(world());
  await eraseAccount(c, 'me');
  assert.deepEqual([...c.docs.keys()], ['users/pal', 'profiles/pal', 'codes/BBBB', 'matches/pal_x_dots']);
  assert.equal(c.log.at(-1), 'user');
});
test('if a step fails the sign-in and friend list stay, so it can be tried again', async () => {
  const c = cloudWith(world(), 'codes/AAAA');
  await assert.rejects(eraseAccount(c, 'me'));
  assert.ok(c.docs.has('users/me') && !c.log.includes('user'));
});
