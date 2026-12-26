// A game against a friend (#/vs/<game>/<uid>). This screen keeps the game in
// step with the cloud copy (core/match.js) and mounts the game itself with
// `vs`, which a game uses in place of its animal:
//   vs.S         the position to open with, from the game's versus.js
//   vs.over      the game had finished before it was opened: only for looking at
//   vs.seat      which side you are in it, 0 or 1. S.turn says who starts
//   vs.opts      the starter's choices
//   vs.foe       { foe: their name, art: an animal for them }, like a LEVELS entry
//   vs.send(m)   you made move m (already drawn)
//   vs.waiting() a move of theirs is ready to be shown
//   vs.next()    takes that move, or undefined
//   vs.wake      set this to a function; it's called when a move arrives
// The game shows moves at its own pace: when it's the friend's go it looks for
// one with waiting(), and again on wake. gameShell (core/shell.js) does the
// rest: pass it `vs` and call win() or lose() at the end as usual.
import { h, topBar, modal, toast, confetti } from './core/ui.js';
import { sfx, haptic } from './core/audio.js';
import { syncState } from './core/sync.js';
import { friendList, watchFriends, onFriends, stickersFrom, markStickersSeen } from './core/friends.js';
import { matchWith, matchStatus, onMatches, replay, seatOf, sendMove, startMatch, giveUp, sawEnding, CLOSED } from './core/match.js';
import { shortName, setViewing } from './core/match-sheet.js';
import { pickSticker, stickerSVG, STICKERS } from './core/stickers.js';
import { critterName } from './core/critters.js';

// Each friend is the same animal every time, and never the same as yours.
const CAST = ['bunny', 'bear', 'cat', 'squirrel', 'hedgehog', 'redpanda', 'raccoon'];
const animalFor = (uid) => { const list = CAST.filter(a => a !== critterName()); return list[[...uid].reduce((n, c) => (n * 31 + c.charCodeAt(0)) >>> 0, 7) % list.length]; };
const shown = new Map(); // match and round -> how many moves have been seen here this visit

export function mountVersus(root, { mod, engine, game, title, uid, exit }) {
  const friend = friendList().find(f => f.uid === uid), who = friend ? shortName(friend.name) : 'your friend';
  let cur = null, unmount = null, over = null, closed = false, timer = null;
  const strip = h('div', { class: 'streak-strip vs-strip mono', role: 'status' });

  // ---- the strip: the tally between you, and whose go it is ----
  function tally() {
    const m = matchWith(uid, game); if (!m) return { me: 0, them: 0 };
    const w = { ...m.doc.wins }, my = syncState().user.uid;
    // your winning move may still be on its way up
    if (cur?.S.over && m.doc.state === 'play') { const k = cur.S.over.win; if (k >= 0) { const u = k === cur.seat ? my : uid; w[u] = (w[u] || 0) + 1; } }
    return { me: w[my] || 0, them: w[uid] || 0 };
  }
  let painted = '';
  function paint() {
    const t = tally(), m = matchWith(uid, game), cell = (b, e, hot) => h('span', { class: 'ss-cell' + (hot ? ' is-hot' : '') }, h('b', {}, b), h('em', {}, e));
    const mine = cur && !cur.S.over && !over && cur.S.turn === cur.seat;
    const word = over || cur?.S.over ? 'Over' : mine ? 'Your go' : m?.doc.waiting && !navigator.onLine ? 'Offline' : 'Their go';
    const now = [t.me, t.them, word].join();
    if (now === painted) return; // it's read out when it changes
    painted = now;
    strip.replaceChildren(cell('you', t.me), cell(who, t.them), cell('now', word, mine));
  }

  // ---- nothing to show yet ----
  function panel(text, button) {
    stop();
    const { bar } = topBar({ title, onBack: exit });
    root.replaceChildren(bar, h('main', { class: 'fr' }, h('section', { class: 'fr-intro panel vs-wait' }, h('p', {}, text),
      button ? h('button', { class: 'btn btn--teal', onclick: button[1] }, button[0]) : null)));
  }
  function stop() { try { unmount?.(); } finally { unmount = null; cur = null; } }

  // ---- the game ----
  function open(doc, id) {
    stop(); clearTimeout(timer); over = null;
    document.querySelectorAll('.modal-wrap').forEach(el => el.remove());
    let all;
    try { all = replay(engine, doc); }
    catch (e) { console.error(e); return panel('This game was made by a newer Parlour. Close the app and open it again to update.'); }
    const seat = seatOf(doc), key = id + doc.round;
    // Open just before whatever they did since your last go, and show it happen.
    let from = doc.moves.length, S = engine.newGame(doc.seed, doc.opts || {});
    if (doc.how !== 'gaveup' && doc.how !== 'off') { from = 0; doc.moves.forEach((m, i) => { if (S.turn === seat) from = i + 1; S = engine.play(S, JSON.parse(m)); }); from = Math.min(doc.moves.length, Math.max(from, shown.get(key) || 0)); }
    S = replay(engine, doc, doc.moves.slice(0, from)).S;
    cur = { id, round: doc.round, seat, moves: doc.moves.slice(), S: all.S, at: S, queue: doc.moves.slice(from).map(m => JSON.parse(m)) };
    const mine = cur, saw = () => shown.set(key, mine.moves.length - mine.queue.length);
    const vs = {
      S: structuredClone(S), seat, over: doc.state === 'over' && !cur.queue.length, opts: doc.opts || {}, friend: friend || { uid, name: who }, foe: { foe: who, art: animalFor(uid), label: who }, strip,
      send(m) { mine.at = mine.S = engine.play(mine.S, m); const n = mine.moves.length; mine.moves.push(JSON.stringify(m)); saw(); sendMove(id, doc.round, n, m); paint(); },
      waiting: () => mine === cur && mine.queue.length > 0,
      next() { const m = mine.queue.shift(); if (m !== undefined) { mine.at = engine.play(mine.at, m); saw(); } return m; },
      wake: null,
      sticker: () => pickSticker(vs.friend),
      quit: askToStop,
      finish: (o) => { if (mine === cur) ending(o); },
    };
    const stage = h('div', { class: 'stage is-versus' });
    root.replaceChildren(stage);
    unmount = mod.mount(stage, { exit, vs });
    cur.vs = vs;
    paint();
    if (doc.state === 'over' && !cur.queue.length) ending({ how: doc.how, delay: 300 });
  }

  function ending({ how = 'played', title: head, line = '', delay = 0 }) {
    if (over) return;
    const { id, round, seat, S } = cur, m = matchWith(uid, game), my = syncState().user?.uid;
    const win = how === 'off' ? null : how === 'gaveup' ? m.doc.winner === my : S.over.win < 0 ? null : S.over.win === seat;
    const byThem = m.doc.by === uid;
    over = { how }; paint(); sawEnding(id, round);
    timer = setTimeout(() => {
      if (closed || cur?.id !== id || cur.round !== round) return;
      if (win) { sfx.win(); confetti(); haptic(40); } else if (win === false) { sfx.park(); haptic(30); }
      const t = tally();
      modal({ owner: root, stamp: how === 'off' ? 'Called off' : win == null ? 'A tie' : win ? 'You win' : `${who} wins`,
        title: head || (how === 'off' ? 'No score.' : how === 'gaveup' ? (byThem ? `${who} gave up.` : 'You gave up.') : win == null ? 'A dead heat.' : win ? 'Your game.' : 'Their game.'),
        body: h('div', {}, line ? h('p', {}, line) : null, h('p', { class: 'mono' }, `You ${t.me} · ${who} ${t.them}`)),
        buttons: [{ label: 'Play again', kind: 'btn--teal', onClick: again }, { label: 'Look', dismiss: true }, { label: 'Menu', onClick: exit }] });
    }, delay);
  }
  async function again() {
    const res = await startMatch(uid, game);
    if (closed) return;
    if (!res.ok) { sfx.nope(); toast(res.why); }
  }
  function askToStop() {
    if (!cur) return;
    if (over || cur.S.over) return void again();
    const went = replay(engine, { ...matchWith(uid, game).doc, moves: cur.moves }).went.every(Boolean);
    modal({ owner: root, title: went ? 'Give up?' : 'Call it off?', body: went ? `This game goes to ${who}.` : 'You haven’t both had a go yet, so nobody scores.', buttons: [
      { label: went ? 'Give up' : 'Call it off', kind: 'btn--tomato', onClick: async () => { if (!await giveUp(cur.id)) { sfx.nope(); toast('You need to be online for that'); } } },
      { label: 'Keep going', dismiss: true }] });
  }

  // ---- keeping in step ----
  function sync() {
    if (closed) return;
    if (!syncState().user) return panel('Sign in to play with friends.', ['Sign in', () => { location.hash = '#/friends'; }]);
    const m = matchWith(uid, game);
    if (!friend || (!m && matchStatus() === 'ready')) return panel('There’s no game here yet.', friend ? ['Start one', () => { sfx.tap(); again(); }] : ['Friends', () => { location.hash = '#/friends'; }]);
    if (!m) return panel(matchStatus() === 'closed' ? CLOSED : matchStatus() === 'error' ? 'Couldn’t reach the game. It’ll try again shortly.' : 'Fetching your game…');
    const { doc, id } = m;
    if (!cur || cur.round !== doc.round) {
      const next = cur && doc.by === uid;
      open(doc, id);
      if (next) { sfx.shuffle(); toast(`${who} started another game`); }
      return;
    }
    const extra = doc.moves.slice(cur.moves.length);
    if (doc.moves.length < cur.moves.length || cur.moves.some((x, i) => x !== doc.moves[i])) return open(doc, id);
    let S = cur.S; const arrived = [];
    for (const x of extra) { if (S.turn === cur.seat) return open(doc, id); arrived.push(JSON.parse(x)); S = engine.play(S, arrived.at(-1)); }
    if (arrived.length) { cur.S = S; cur.moves = doc.moves.slice(); cur.queue.push(...arrived); cur.vs?.wake?.(); }
    if (doc.state === 'over' && doc.how !== 'played' && !over) return open(doc, id);
    paint();
  }

  // a sticker that arrives while you're both here lands on the board
  function stickers() {
    const s = stickersFrom(uid).filter(x => !x.seen).at(-1), known = s && STICKERS.find(x => x.id === s.s);
    if (!known || document.hidden) return;
    markStickersSeen(uid);
    const el = h('div', { class: 'vs-sticker' }, h('span', { class: 'stk-cut', html: stickerSVG(known.id) }), h('span', { class: 'stk-text' }, known.text));
    root.append(el); sfx.stamp(4); haptic([20, 40, 30]);
    setTimeout(() => el.remove(), 2600);
  }

  const id = syncState().user ? matchWith(uid, game)?.id : null;
  setViewing(id || [syncState().user?.uid, uid].sort().join('_') + '_' + game);
  sync();
  const offs = [onMatches(sync), onFriends(stickers), watchFriends()];
  const onNet = () => paint();
  window.addEventListener('online', onNet); window.addEventListener('offline', onNet);
  return () => {
    closed = true; clearTimeout(timer); setViewing(null);
    offs.forEach(f => f?.()); window.removeEventListener('online', onNet); window.removeEventListener('offline', onNet);
    stop();
  };
}
