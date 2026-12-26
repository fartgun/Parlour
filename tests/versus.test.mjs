// Games between two friends: the rules each game plays by, then two phones
// joined by a stand-in for the cloud.
import test, { before, after } from 'node:test';
import assert from 'node:assert/strict';
import { serve, launch, phone } from './helpers.mjs';
import { look } from './look.mjs';

globalThis.localStorage ??= { getItem: () => null, setItem() {}, removeItem() {}, key: () => null, length: 0 };
globalThis.window ??= { addEventListener() {}, matchMedia: () => ({ matches: false, addEventListener() {} }) };
globalThis.matchMedia ??= () => ({ matches: false, addEventListener() {} });
globalThis.document ??= { documentElement: { dataset: {} }, querySelector: () => null, addEventListener() {} };
const rules = (g) => import(`../src/games/${g}/rules.js`);
const engine = (g) => import(`../src/games/${g}/versus.js`);

// some move that's allowed, for the seat whose go it is
const PICK = {
  flipside: (R, S) => { const can = R.moves(S.board, S.turn + 1); return can[(S.ply * 7) % can.length]; },
  rummy: (R, S) => { if (S.D.phase === 'draw') return [R.wantsPile(S.D, 'hard') ? 'p' : 's']; const m = R.chooseDiscard(S.D, 'hard'); return [m.down ? 'k' : 'd', m.c]; },
  masquerade: (R, S) => { const m = R.think(S.B, S.turn, 'medium', R.rng(S.B.asked[S.turn].length + S.B.secret[0])); return 'name' in m ? ['n', m.name] : ['a', m.ask]; },
  cribbage: (R, S) => S.D.phase === 'lay' ? ['l', ...R.chooseThrow(S.D, S.turn, 'medium')] : ['c', R.choosePlay(S.D, 'medium').c],
  rattle: (R, S) => { const c = S.D.card[S.D.who]; return S.D.rolls < 2 ? ['r', S.D.rolls ? 5 : 0] : ['w', R.bestBox(c, S.D.dice)]; },
};
const isMirror = {
  masquerade: (E, S) => assert.deepEqual(E.mirror(E.mirror(S.B)), S.B),
  cribbage: (E, S) => { assert.deepEqual(E.mirror(E.mirror(S.D)), S.D); assert.equal(S.turn, S.D.phase === 'lay' ? (S.laid[0] ? 1 : 0) : S.D.turn); },
  flipside: () => {},
  rummy: (E, S) => { const M = E.mirror(S.D); assert.deepEqual(M.hands[0], S.D.hands[1]); assert.deepEqual(E.mirror(M), S.D); },
  rattle: (E, S) => { const M = E.mirror(S.D); assert.deepEqual(M.card[0], S.D.card[1]); assert.equal(M.who, 1 - S.D.who); },
};
for (const game of Object.keys(PICK)) {
  test(`${game}: a whole match replays to the same end, and nothing is changed in place`, async () => {
    const E = await engine(game), R = await rules(game);
    for (let seed = 1; seed <= 25; seed++) {
      let S = E.newGame(seed, {}); const log = [];
      for (let n = 0; !S.over; n++) {
        assert.ok(n < 2000, 'it ends');
        const was = JSON.stringify(S), m = PICK[game](R, S);
        const N = E.play(S, m);
        assert.equal(JSON.stringify(S), was);
        isMirror[game](E, S);
        log.push(JSON.stringify(m)); S = N;
      }
      assert.throws(() => E.play(S, JSON.parse(log[0])));
      let again = E.newGame(seed, {}); for (const m of log) again = E.play(again, JSON.parse(m));
      assert.deepEqual(again, S);
      assert.ok([0, 1, -1].includes(S.over.win));
    }
  });
}
test('rattle: both chairs see the same dice and rounds', async () => {
  const E = await engine('rattle'), R = await rules('rattle');
  let S = E.newGame(9, {}); const M = E.mirror(S.D);
  while (!S.over) {
    const m = PICK.rattle(R, S);
    if (m[0] === 'r') { M.keep = E.keepFrom(m[1]); R.roll(M, 9); } else R.write(M, m[1]);
    S = E.play(S, m);
    assert.deepEqual({ ...M }, E.mirror(S.D));
  }
});

// ---- two phones ----------------------------------------------------------------
let site, browser;
before(async () => { site = await serve(); browser = await launch(); });
after(async () => { await browser?.close(); await site?.close(); });

function makeCloud() {
  const cloud = { docs: {}, pages: [], shut: false };
  const tell = () => cloud.pages.forEach(p => p.evaluate(d => window.__tell?.(d), cloud.docs).catch(() => {}));
  cloud.join = async (uid, friend, friendName, extra = {}) => {
    const d = await phone(browser, { saved: { 'sync.on': true, 'sync.who': { uid, name: uid, email: '' }, friends: [{ uid: friend, name: friendName }], 'seen.flipside': 1, 'seen.rummy': 1, 'seen.rattle': 1, 'seen.masquerade': 1, 'seen.cribbage': 1, ...extra } });
    d.uid = uid; cloud.pages.push(d.page);
    await d.ctx.exposeFunction('__get', () => cloud.docs);
    await d.ctx.exposeFunction('__isShut', () => cloud.shut);
    await d.ctx.exposeFunction('__cas', (path, seen, next) => {
      if (JSON.stringify(cloud.docs[path] ?? null) !== seen) return false;
      cloud.docs[path] = JSON.parse(next); tell(); return true;
    });
    await d.ctx.addInitScript((uid) => {
      const denied = () => Object.assign(new Error('no'), { code: 'permission-denied' });
      window.__parlourSyncBackend = {
        onUser: (cb) => setTimeout(() => cb({ uid, email: '', name: uid }), 0),
        signIn: async () => {}, signOut: async () => {}, watch: () => () => {},
        transact: async (uid, fn) => { const k = 'test.cloud', next = fn(JSON.parse(localStorage.getItem(k))); if (next) localStorage.setItem(k, JSON.stringify(next)); },
        get: async () => null, put: async () => {}, del: async () => {}, list: async () => [], watchDoc: () => () => {},
        async transactDoc(path, fn) {
          for (;;) {
            if (window.__cut) throw Object.assign(new Error('offline'), { code: 'unavailable' });
            if (await window.__isShut()) throw denied();
            const doc = (await window.__get())[path] ?? null, next = fn(doc && structuredClone(doc));
            if (!next) return next;
            if (await window.__cas(path, JSON.stringify(doc), JSON.stringify({ ...next, at: Date.now() }))) return next;
          }
        },
        watchMine(coll, field, value, cb, fail) {
          const show = (docs) => cb(Object.entries(docs).filter(([, d]) => d[field].includes(value)).map(([p, d]) => ({ ...d, id: p.split('/')[1] })));
          window.__tell = (docs) => { if (!window.__cut) show(docs); };
          (async () => { if (await window.__isShut()) fail(denied()); else show(await window.__get()); })();
          return () => {};
        },
      };
    }, uid);
    return d;
  };
  return cloud;
}
const LONG = 'Maximilian Featherstonehaugh'.slice(0, 20);
const open = async (d, hash, size) => { if (size) await d.page.setViewportSize({ width: size[0], height: size[1] }); await d.page.goto(site.url + hash); };
const board = (d) => d.page.waitForSelector('.is-versus .play-bar');
// tap at a board game until this phone's go has passed to the other
const playBoard = (d) => d.page.evaluate(() => { for (let k = 0; k < 60; k++) { const o = [...document.querySelectorAll('.is-versus .vs-room button')].filter(b => !b.disabled); o[Math.floor(Math.random() * o.length)]?.click(); } });
async function readable(page, what) {
  let last = null;
  for (let i = 0; i < 9; i++) { const now = await page.evaluate(look); last = last ? last.filter(x => now.includes(x)) : now; if (!last.length) return; await page.waitForTimeout(300); }
  assert.deepEqual(last, [], what);
}
const playSquare = async (d) => { await d.page.waitForSelector('.fs-sq.is-open'); await d.page.locator('.fs-sq.is-open').first().click(); };
const only = (cloud) => Object.values(cloud.docs)[0];
const until = async (fn, what, tries = 80) => { for (let i = 0; i < tries; i++) { if (await fn()) return; await new Promise(r => setTimeout(r, 100)); } assert.fail('waited for ' + what); };

test('start from the 2 players button, take turns, lose signal, close the app, give up, play again', async () => {
  const cloud = makeCloud();
  const a = await cloud.join('aaa', 'bbb', 'Rosie'), b = await cloud.join('bbb', 'aaa', 'Griffin');
  await open(b, '#/'); await b.page.waitForSelector('.hub');
  await open(a, '#/flipside'); await a.page.locator('.seg-friend').click();
  await a.page.locator('.vs-pick', { hasText: 'Rosie' }).click(); await board(a);
  await playSquare(a);
  // B hears about it on the hub, and opens it from there
  await b.page.locator('.vs-banner', { hasText: 'Your go' }).click(); await board(b);
  await playSquare(b); await until(() => only(cloud).moves.length === 2, 'two moves');
  // A plays with no signal, closes the app, and the move goes up later
  await a.page.waitForSelector('.fs-sq.is-open');
  await a.page.evaluate(() => { window.__cut = true; }); await playSquare(a); await a.page.waitForTimeout(600);
  assert.equal(only(cloud).moves.length, 2);
  await open(a, '#/'); await a.page.reload(); await until(() => only(cloud).moves.length === 3, 'the move made offline');
  await playSquare(b); await until(() => only(cloud).moves.length === 4, 'the fourth move');
  await open(a, '#/vs/flipside/bbb'); await board(a); await a.page.waitForSelector('.fs-sq.is-open');
  // B gives up: A wins, on both phones
  await b.page.locator('.play-btn[data-id=quit]').click(); await b.page.locator('.modal .btn', { hasText: 'Give up' }).click();
  await a.page.locator('.modal .stamp', { hasText: 'You win' }).waitFor(); await b.page.locator('.modal .stamp', { hasText: 'Griffin wins' }).waitFor();
  assert.deepEqual(only(cloud).wins, { aaa: 1 });
  await a.page.waitForTimeout(300);
  await Promise.all([a, b].map(d => d.page.locator('.modal .btn', { hasText: 'Play again' }).evaluate(el => el.click()))); // both at once
  await until(() => only(cloud).round === 2, 'round two'); await a.page.waitForTimeout(700);
  assert.equal(only(cloud).round, 2); assert.equal(only(cloud).first, 'bbb');
  // stopped before both have had a go: nobody scores
  await a.page.locator('.play-btn[data-id=quit]').click(); await a.page.locator('.modal .btn', { hasText: 'Call it off' }).click();
  await until(() => only(cloud).how === 'off', 'called off'); assert.deepEqual(only(cloud).wins, { aaa: 1 });
  assert.deepEqual([...a.errors, ...b.errors], []);
  await a.ctx.close(); await b.ctx.close();
});

test('the same player on a phone and a PC sees one game', async () => {
  const cloud = makeCloud();
  const a = await cloud.join('aaa', 'bbb', 'Rosie'), pc = await cloud.join('aaa', 'bbb', 'Rosie'), b = await cloud.join('bbb', 'aaa', 'Griffin');
  await open(a, '#/vs/rattle/bbb'); await a.page.locator('.btn', { hasText: 'Start one' }).click(); await board(a);
  await open(pc, '#/vs/rattle/bbb'); await board(pc);
  await a.page.locator('.play-btn[data-id=roll]').click();
  await until(() => only(cloud).moves.length === 1, 'a roll'); await a.page.waitForTimeout(700);
  const dice = (d) => d.page.evaluate(() => [...document.querySelectorAll('.rt-die')].map(x => x.dataset.v).join(''));
  await until(async () => await dice(a) === await dice(pc), 'the same dice');
  await pc.page.locator('.rt-box.is-could').first().click(); await pc.page.locator('.play-btn[data-id=write]').click();
  await until(() => only(cloud).turn === 'bbb', 'their go'); await a.page.waitForSelector('.rt-side.is-foe.is-turn');
  await open(b, '#/vs/rattle/aaa'); await board(b); await b.page.locator('.play-btn[data-id=roll]:not(:disabled)').click();
  await a.page.waitForFunction(() => document.querySelector('.rt-tray.is-foe:not(.is-idle)'));
  assert.deepEqual([...a.errors, ...pc.errors, ...b.errors], []);
  for (const d of [a, pc, b]) await d.ctx.close();
});

test('board games: both phones follow the same game', { concurrency: 3 }, async (t) => {
  await Promise.all(['checkers', 'fourrow', 'mancala', 'dots', 'tictactoe', 'chess', 'backgammon', 'ludo', 'dominoes', 'peekaboo', 'whales'].map(game => t.test(game, async () => {
    const cloud = makeCloud(), a = await cloud.join('aaa', 'bbb', 'Rosie', { ['seen.' + game]: 1 }), b = await cloud.join('bbb', 'aaa', LONG, { ['seen.' + game]: 1 });
    await open(a, `#/vs/${game}/bbb`); await a.page.locator('.btn', { hasText: 'Start one' }).click(); await board(a);
    await open(b, `#/vs/${game}/aaa`, [320, 568]); await board(b);
    const went = new Set();
    await until(async () => {
      const m = only(cloud); if (m.state === 'over' || (m.moves.length >= 8 && went.size === 2)) return true;
      const d = m.turn === 'aaa' ? a : b, n = m.moves.length; await playBoard(d); await d.page.waitForTimeout(150); if (only(cloud).moves.length > n) went.add(d.uid); return false;
    }, 'eight moves');
    assert.equal(went.size, 2); await a.page.waitForTimeout(2500);
    const tidy = (d) => d.page.evaluate(() => [...document.querySelectorAll('.vs-side b')].map(x => +x.textContent).sort().join());
    assert.equal(await tidy(a), await tidy(b));
    await readable(b.page, game);
    assert.deepEqual([...a.errors, ...b.errors], []); await a.ctx.close(); await b.ctx.close();
  })));
});

test('dominoes: whoever is second reads the count before the next round is dealt', async () => {
  const R = await rules('dominoes'); let S = R.newGame(3, 'medium'); const moves = [];
  while (S.phase !== 'count') { const m = R.moves(S)[0]; moves.push(JSON.stringify(m)); S = R.play(S, m); }
  const last = moves.pop(), cloud = makeCloud(), b = await cloud.join('bbb', 'aaa', 'Griffin', { 'seen.dominoes': 1 });
  let P = R.newGame(3, 'medium'); for (const m of moves) P = R.play(P, JSON.parse(m));
  const uid = (s) => (s ? 'bbb' : 'aaa');
  cloud.docs['matches/aaa_bbb_dominoes'] = { v: 1, players: ['aaa', 'bbb'], game: 'dominoes', opts: {}, round: 1, seed: 3, first: 'aaa', turn: uid(P.turn), moves, state: 'play', winner: '', how: '', wins: {}, ties: 0, by: 'aaa', at: 1 };
  await open(b, '#/vs/dominoes/aaa', [320, 568]); await board(b); await b.page.waitForTimeout(600);
  cloud.docs['matches/aaa_bbb_dominoes'] = { ...cloud.docs['matches/aaa_bbb_dominoes'], turn: 'aaa', moves: [...moves, last, '{"next":1}'], by: 'aaa' };
  await b.page.evaluate(d => window.__tell(d), cloud.docs);
  await b.page.waitForSelector('.dm-count:not([hidden])', { timeout: 8000 }); await readable(b.page, 'the count');
  const { win, got } = S.result, text = await b.page.locator('.dm-count b').innerText();
  assert.equal(text, win < 0 ? 'A tie' : win === 1 ? `You score ${got}` : `Griffin scores ${got}`);
  await b.page.waitForFunction(() => document.querySelector('.dm-count').hidden);
  assert.deepEqual(b.errors, []); await b.ctx.close();
});

// one phone, two people: whoever holds it plays by tapping, and passes it on
const TAP = {
  flipside: '.fs-sq.is-open', dominoes: '.dm-tile.is-can, .dm-end, .vs-go:not([hidden])', whales: '.is-hiding .ww-setup .btn--teal, .ww-board:not(.is-hiding) .ww-sea--1 .ww-cell:not(.is-hit):not(.is-miss)',
  masquerade: '.mq-chip:not(:disabled), .play-btn[data-id=ask]:not(:disabled)', rattle: '.rt-box.is-could, .play-btn[data-id=roll]:not(:disabled), .play-btn[data-id=write]:not(:disabled)',
  rummy: '.rm-row.is-turn .rm-btn:not([hidden])', cribbage: '.cb-side--0.is-turn, .cb-row.is-turn .cb-btn:not([hidden]), .cb-go',
};
const HANDS = '.card, .dm-tile, .ww-pod, .mq-guest';
test('one phone: every shared game is played, passed over and kept', { concurrency: 3 }, async (t) => {
  await Promise.all(Object.keys(TAP).map(game => t.test(game, async () => {
    const a = await phone(browser, { saved: { ['seen.' + game]: 1, 'cribbage.quick': true } }), p = a.page;
    await open(a, '#/' + game, [320, 568]); await p.locator('.seg-friend').click(); await p.locator('.vs-pick', { hasText: 'On this phone' }).click();
    await p.waitForFunction(() => location.hash.startsWith('#/duo/')); const hides = !['flipside', 'rattle'].includes(game);
    const saved = () => p.evaluate(g => JSON.parse(localStorage.getItem('pp.duo.' + g)), game);
    let covers = 0, seats = new Set();
    await until(async () => {
      const go = p.locator('.duo-cover .btn');
      if (await go.count()) {
        assert.equal(await p.locator(HANDS).count(), 0, 'nothing shows while it’s passed');
        if (!covers || covers === 1) await readable(p, game + ' cover');
        seats.add(await go.innerText()); covers++; await go.click();
      }
      await p.evaluate(([sel, game]) => {
        const all = [...document.querySelectorAll(sel)], el = all[Math.floor(Math.random() * all.length)];
        const down = (c) => c?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
        const next = [...document.querySelectorAll('.modal .btn')].find(b => /Next hand/.test(b.textContent)); if (next) return next.click();
        if (game === 'rummy' || game === 'cribbage') { if (el?.matches('button')) return el.click(); const cs = [...document.querySelectorAll('.card.up:not(.is-gone):not(.is-off), .card.is-stock')]; return down(cs[Math.floor(Math.random() * cs.length)]); }
        // nothing left worth asking: time to name somebody
        if (game === 'masquerade' && document.querySelector('.mq-chip') && !document.querySelector('.mq-chip:not(:disabled)')) {
          document.querySelector('.modal .btn').click(); document.querySelector('.play-btn[data-id=name]').click(); return document.querySelector('.mq-guest:not(.is-out):not(.is-own)').click();
        }
        el?.click();
      }, [TAP[game], game]);
      await p.waitForTimeout(200);
      const { moves, done } = await saved(); return (done || moves.length >= 7) && (!hides || (covers >= 3 && seats.size === 2));
    }, 'both to have gone', 500);
    await p.waitForTimeout(300); await readable(p, game);
    if ((await saved()).done) { assert.deepEqual(a.errors, []); return a.ctx.close(); }
    const had = (await saved()).moves; await p.reload(); await p.waitForSelector(hides ? '.duo-cover .btn' : '.is-versus .play-bar');
    assert.deepEqual((await saved()).moves.slice(0, had.length), had);
    assert.equal(await p.evaluate(g => localStorage.getItem('pp.stats.' + g), game), null);
    assert.deepEqual(a.errors, []); await a.ctx.close();
  })));
});

test('masquerade and cribbage: moves arrive while both phones are open', { concurrency: 2 }, async (t) => {
  await Promise.all(['masquerade', 'cribbage'].map(game => t.test(game, async () => {
    const cloud = makeCloud(), a = await cloud.join('aaa', 'bbb', 'Rosie'), b = await cloud.join('bbb', 'aaa', 'Griffin');
    const R = await rules(game), E = await engine(game);
    await open(a, `#/vs/${game}/bbb`); await a.page.locator('.btn', { hasText: 'Start one' }).click(); await board(a);
    await open(b, `#/vs/${game}/aaa`, [320, 568]); await board(b);
    await until(async () => {
      const m = only(cloud); if (m.state === 'over' || m.moves.length >= 9) return true;
      let S = E.newGame(m.seed, m.opts); for (const x of m.moves) S = E.play(S, JSON.parse(x));
      for (const d of [a, b]) await d.page.evaluate(() => document.querySelector('.cb-panel:not([hidden]) .cb-go')?.click());
      const move = PICK[game](R, S), label = move[0] === 'a' && R.QUESTIONS.find(q => q.id === move[1]).text;
      await (m.turn === 'aaa' ? a : b).page.evaluate(([game, move, label]) => {
        const q = (s) => document.querySelector(s), down = (c) => q(`.card[data-id="${c}"]:not(.is-picked)`)?.dispatchEvent(new PointerEvent('pointerdown', { bubbles: true, cancelable: true }));
        if (game === 'cribbage') { move.slice(1).forEach(down); if (move[0] === 'l') q('.cb-btn:not([hidden])')?.click(); return; }
        const go = q(`.play-btn[data-id=${label ? 'ask' : 'name'}]:not(:disabled)`); if (!go) return; go.click();
        if (label) [...document.querySelectorAll('.mq-chip')].find(x => x.getAttribute('aria-label') === label)?.click(); else document.querySelectorAll('.mq-guest')[move[1]].click();
      }, [game, move, label]);
      await a.page.waitForTimeout(150); return false;
    }, 'nine moves', 300);
    await a.page.waitForTimeout(500); await readable(b.page, game);
    assert.deepEqual([...a.errors, ...b.errors], []); await a.ctx.close(); await b.ctx.close();
  })));
});

test('passing one phone round is on the 2 players sheet', async () => {
  const cloud = makeCloud(), a = await cloud.join('aaa', 'bbb', 'Rosie', { 'seen.fourrow': 1 });
  await open(a, '#/fourrow', [320, 568]); await a.page.locator('.seg-friend').click(); await a.page.locator('.vs-pick', { hasText: 'On this phone' }).click();
  await a.page.waitForFunction(() => document.querySelector('.seg-friend[aria-pressed=true]') && /to play/.test(document.querySelector('.vs-note').textContent));
  await readable(a.page, 'one phone'); assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('before the cloud allows it, everything says so and nothing breaks', async () => {
  const cloud = makeCloud(); cloud.shut = true;
  const a = await cloud.join('aaa', 'bbb', 'Rosie');
  await open(a, '#/flipside', [320, 568]); await a.page.waitForTimeout(500); await a.page.locator('.seg-friend').click();
  await a.page.locator('.vs-sheet', { hasText: 'aren’t switched on yet' }).waitFor(); await readable(a.page, 'sheet');
  assert.deepEqual(a.errors, []); await a.ctx.close();
});

test('every word can be read, with a long name', { concurrency: 3 }, async (t) => {
  await Promise.all(['flipside', 'rummy', 'rattle', 'masquerade', 'cribbage'].map(game => t.test(game, async () => {
    const cloud = makeCloud(), a = await cloud.join('aaa', 'bbb', LONG);
    await open(a, `#/vs/${game}/bbb`, [320, 568]); await a.page.locator('.btn', { hasText: 'Start one' }).click(); await board(a); await a.page.waitForTimeout(900);
    for (const size of [[320, 568], [360, 640], [411, 891]]) {
      await a.page.setViewportSize({ width: size[0], height: size[1] }); await a.page.waitForTimeout(300);
      await readable(a.page, `${game} ${size}`);
      await a.page.locator('.play-btn[data-id=quit]').click(); await a.page.waitForTimeout(350); await readable(a.page, `${game} stop ${size}`);
      await a.page.locator('.modal .btn', { hasText: 'Keep going' }).click(); await a.page.waitForTimeout(300);
    }
    await a.page.setViewportSize({ width: 320, height: 568 });
    for (const hash of ['#/', '#/friends', '#/' + game]) { await open(a, hash); await a.page.waitForTimeout(700); if (hash.endsWith(game)) { await a.page.locator('.seg-friend').click(); await a.page.waitForTimeout(350); } await readable(a.page, hash); }
    assert.deepEqual(a.errors, []); await a.ctx.close();
  })));
});
