// Games between two friends, each on their own phone, a move at a time.
//
// A match is one Firestore document, matches/<uid>_<uid>_<game> (the two uids
// in order), so two friends have one game of each kind going at once and the
// next round takes its place. It holds the seed, who goes first and every move
// so far, and both phones play the moves through the same rules to reach the
// same position. The rules for the cloud copy are in firestore.rules.
//
//   { v, players: [uid, uid], game, opts, round, seed, first: uid,
//     turn: uid or '', moves: [JSON text], state: 'play' | 'over',
//     winner: uid or '', how: 'played' | 'gaveup' | 'off',
//     wins: { uid: n }, ties, by: uid, at }
//
// To let a game be played this way, write a module without any DOM that has
//   newGame(seed, opts) -> S     S.turn is 0 or 1, S.over is null or
//   play(S, move) -> new S       { win: 0, 1 or -1 }; play() throws on a move
//                                that isn't allowed and never changes S
//   options() -> opts            (optional) the starter's choices, plain JSON
// list it in VERSUS, and have the game take `vs` in mount() (see
// src/versus-screen.js for what's in it). Nothing in the module may use
// Math.random, the clock or settings, or the two phones would disagree.
// Seat 0 is `first` in the document and usually starts, but it's S.turn that
// says so (in Dominoes the highest double does). The seed is in the document,
// so hidden cards are only hidden by the screen.
//
// On this device: `vs.cache` is the last copy seen, so games open at once and
// offline. `vs.out` holds moves that haven't gone up yet. `vs.seen` is the
// last round whose ending you've been shown (this one syncs).
import { store } from './store.js';
import { toast } from './ui.js';
import { setting } from './settings.js';
import { cloud, syncState, onSyncState } from './sync.js';
import { friendList } from './friends.js';

// The board games' rules.js already has this shape (see core/versus.js), and
// their 'pair' level is the one made for two people. Without one, name another.
const board = (load, options, level = 'pair') => async () => { const R = await load(); return { newGame: (seed, opts) => R.newGame(seed, level, opts), play: R.play, options }; };
export const VERSUS = {
  flipside: () => import('../games/flipside/versus.js'),
  rummy: () => import('../games/rummy/versus.js'),
  rattle: () => import('../games/rattle/versus.js'),
  checkers: board(() => import('../games/checkers/rules.js')),
  fourrow: board(() => import('../games/fourrow/rules.js')),
  mancala: board(() => import('../games/mancala/rules.js')),
  dots: board(() => import('../games/dots/rules.js')),
  chess: board(() => import('../games/chess/rules.js')),
  backgammon: board(() => import('../games/backgammon/rules.js')),
  ludo: board(() => import('../games/ludo/rules.js')),
  dominoes: board(() => import('../games/dominoes/rules.js'), null, 'medium'),
  whales: board(() => import('../games/whales/rules.js'), () => ({ two: true }), 'medium'),
  masquerade: () => import('../games/masquerade/versus.js'),
  cribbage: () => import('../games/cribbage/versus.js'),
  peekaboo: board(() => import('../games/peekaboo/rules.js')),
  tictactoe: board(() => import('../games/tictactoe/rules.js'), () => ({ classic: !!setting('tictactoeClassic') })),
};
// Games two people can share one phone for through #/duo/<game>, and how
// (src/duo-screen.js). Boards with a 'pair' level do it by themselves.
export const DUO = { flipside: 'both', rattle: 'swap', rummy: 'pass', dominoes: 'pass', whales: 'pass', masquerade: 'pass', cribbage: 'pass' };
export const canVersus = (game) => Object.hasOwn(VERSUS, game);
export const engineFor = (game) => VERSUS[game]();

const me = () => syncState().user?.uid || null;
export const matchId = (uid, game) => [me(), uid].sort().join('_') + '_' + game;
const pathOf = (id) => 'matches/' + id;

// ---- what's known on this device --------------------------------------------
function cache() {
  const c = store.get('vs.cache', null);
  return c && c.uid === me() ? c : { uid: me(), docs: {} };
}
function keep(id, doc) { const c = cache(); c.docs[id] = doc; store.set('vs.cache', c); }
const outbox = () => { const o = store.get('vs.out', null); return o && o.uid === me() ? o : { uid: me(), to: {} }; };
function setOut(id, entry) { const o = outbox(); if (entry?.moves.length) o.to[id] = entry; else delete o.to[id]; store.set('vs.out', o); }
const plain = ({ at, id, ...d }) => ({ ...d, at: typeof at?.toMillis === 'function' ? at.toMillis() : typeof at === 'number' ? at : Date.now() });
const startsWith = (list, head) => head.length <= list.length && head.every((m, i) => list[i] === m);

// The match as you've played it: the cloud's copy, and any moves of yours
// still waiting to go up. Null if there's never been one.
function view(id) {
  const doc = cache().docs[id];
  if (!doc) return null;
  const o = outbox().to[id];
  if (!o || o.round !== doc.round || doc.state !== 'play') return doc;
  const mine = [...doc.moves.slice(0, o.from), ...o.moves];
  return doc.moves.length < mine.length && startsWith(mine, doc.moves) ? { ...doc, moves: mine, waiting: true } : doc;
}
export const matchWith = (uid, game) => { const id = matchId(uid, game), doc = me() && view(id); return doc ? { id, doc } : null; };

// ---- state the screens paint from ----------------------------------------------
// status: off (signed out) | loading | ready | closed (the cloud's rules don't
// allow matches yet) | error
let status = 'off';
export const matchStatus = () => (me() ? status : 'off');
const subs = new Set();
export function onMatches(fn) { subs.add(fn); return () => subs.delete(fn); }
const emit = () => subs.forEach(fn => fn());

// Everything going with people on your list:
// [{ id, game, friend, doc, yours: it's your go, news: it ended and you haven't seen how }]
export function matches() {
  if (!me()) return [];
  const seen = store.get('vs.seen', {}), docs = cache().docs, out = [];
  for (const id of Object.keys(docs)) {
    const doc = view(id), friend = friendList().find(f => doc.players.includes(f.uid));
    if (!friend || !canVersus(doc.game) || friend.uid === me()) continue;
    const over = doc.state === 'over';
    out.push({ id, game: doc.game, friend, doc, yours: !over && doc.turn === me() && !doc.waiting, news: over && doc.by !== me() && doc.how !== 'off' && (seen[id] || 0) < doc.round });
  }
  return out.sort((a, b) => b.doc.at - a.doc.at);
}
export function sawEnding(id, round) {
  const seen = store.get('vs.seen', {});
  if ((seen[id] || 0) >= round) return;
  store.set('vs.seen', { ...seen, [id]: round }); emit();
}

// ---- playing a match through its rules ---------------------------------------------
export function replay(engine, doc, moves = doc.moves) {
  let S = engine.newGame(doc.seed, doc.opts || {});
  const went = [false, false];
  for (const m of moves) { went[S.turn] = true; S = engine.play(S, JSON.parse(m)); }
  return { S, went };
}
const seatUid = (doc, seat) => (seat === 0 ? doc.first : doc.players.find(p => p !== doc.first));
export const seatOf = (doc, uid = me()) => (doc.first === uid ? 0 : 1);

// the document after `moves` have been added to it
function moved(engine, doc, moves) {
  const { S } = replay(engine, doc, moves), next = { ...doc, moves, by: me() };
  if (!S.over) return { ...next, turn: seatUid(doc, S.turn) };
  const winner = S.over.win < 0 ? '' : seatUid(doc, S.over.win);
  return { ...next, turn: '', ...finished(doc, winner), how: 'played' };
}
const finished = (doc, winner) => ({ state: 'over', winner, wins: winner ? { ...doc.wins, [winner]: (doc.wins[winner] || 0) + 1 } : doc.wins, ties: doc.ties + (winner ? 0 : 1) });

// ---- sending -------------------------------------------------------------------------
// Your move, already made on screen. It's written down here first, then goes
// up now or whenever the connection is back.
export function sendMove(id, round, from, move) {
  const had = outbox().to[id], text = JSON.stringify(move);
  setOut(id, had && had.round === round && had.from + had.moves.length === from ? { ...had, moves: [...had.moves, text] } : { round, from, moves: [text] });
  emit(); flush(id);
}
const flushing = new Map();
let retry = null, wait = 4000;
function flush(id) {
  if (flushing.has(id)) return flushing.get(id);
  const run = (async () => {
    for (let o; (o = outbox().to[id]) && cloud()?.backend.transactDoc;) {
      const engine = await engineFor(id.split('_')[2]);
      const c = cloud(), doc = await c.backend.transactDoc(pathOf(id), (d) => {
        if (!d || d.round !== o.round || d.state !== 'play') return null;
        const all = [...d.moves.slice(0, o.from), ...o.moves];
        // they're there already, or your other device played on instead
        if (d.moves.length < o.from || !startsWith(all, d.moves) || d.moves.length === all.length) return null;
        return moved(engine, d, all);
      });
      wait = 4000;
      if (doc) keep(id, plain(doc));
      // moves made meanwhile stay; the rest have arrived or can't count now
      const now = outbox().to[id], sent = o.moves.length;
      if (now && now.round === o.round && now.from === o.from) setOut(id, { round: o.round, from: o.from + sent, moves: now.moves.slice(sent) });
      emit();
    }
  })().catch((e) => {
    if (/permission/.test(e.code || '') && status === 'ready') { setOut(id, null); emit(); toast('That move didn’t go through. Try it again'); return; }
    clearTimeout(retry); retry = setTimeout(flushAll, wait); wait = Math.min(wait * 2, 60000);
    emit();
  }).finally(() => flushing.delete(id));
  flushing.set(id, run);
  return run;
}
const flushAll = () => { for (const id of Object.keys(outbox().to)) flush(id); };

// Start a game, or the next round once the last one is over. Whoever went
// second goes first next time. Resolves to { ok } or { ok: false, why }.
export async function startMatch(uid, game) {
  const c = cloud(), my = me(), id = matchId(uid, game);
  if (!c?.backend.transactDoc || !navigator.onLine) return { ok: false, why: 'You need to be online to start a game.' };
  const engine = await engineFor(game);
  try {
    const doc = await c.backend.transactDoc(pathOf(id), (d) => {
      if (d?.state === 'play') return null; // they started one first: join it
      const players = [my, uid].sort(), first = d ? players.find(p => p !== d.first) : my;
      const opts = engine.options?.() || {}, seed = crypto.getRandomValues(new Uint32Array(1))[0] >>> 1;
      return {
        v: 1, players, game, opts, round: (d?.round || 0) + 1, seed,
        first, turn: seatUid({ players, first }, engine.newGame(seed, opts).turn), moves: [], state: 'play', winner: '', how: '',
        wins: d?.wins || {}, ties: d?.ties || 0, by: my,
      };
    });
    if (doc) { setOut(id, null); keep(id, plain(doc)); emit(); }
    return { ok: true };
  } catch (e) {
    if (/permission/.test(e.code || '')) { status = 'closed'; emit(); return { ok: false, why: CLOSED }; }
    return { ok: false, why: 'Couldn’t start a game. Try again in a moment.' };
  }
}
export const CLOSED = 'Games with friends aren’t switched on yet. Parlour’s new Firestore rules need publishing first.';

// Stop a game early. It counts for the other player once you've both had a go.
export async function giveUp(id) {
  const c = cloud();
  if (!c?.backend.transactDoc || !navigator.onLine) return false;
  await flush(id);
  const engine = await engineFor(id.split('_')[2]);
  try {
    const doc = await c.backend.transactDoc(pathOf(id), (d) => {
      if (!d || d.state !== 'play') return null;
      const real = replay(engine, d).went.every(Boolean), them = d.players.find(p => p !== me());
      return { ...d, turn: '', by: me(), ...(real ? { ...finished(d, them), how: 'gaveup' } : { state: 'over', winner: '', how: 'off' }) };
    });
    if (doc) { keep(id, plain(doc)); emit(); }
    return true;
  } catch { return false; }
}

// ---- hearing about moves --------------------------------------------------------------
const hooks = new Set();
// fn({ id, game, friend, doc, yours, news }, isNewRound) when a friend has done something
export const onFriendMove = (fn) => { hooks.add(fn); return () => hooks.delete(fn); };
// a copy that was already on its way when ours was written
const older = (a, b) => b && (a.round < b.round || (a.round === b.round && (a.moves.length < b.moves.length || (a.state === 'play' && b.state === 'over'))));

let unwatch = null, watching = null, failedAt = 0;
function watch() {
  const c = cloud();
  if (!c?.backend.watchMine || watching === c.user.uid) return;
  unwatch?.(); watching = c.user.uid; status = 'loading'; emit();
  let first = true;
  unwatch = c.backend.watchMine('matches', 'players', c.user.uid, (list) => {
    const before = cache().docs, docs = { ...before }, news = [];
    for (const d of list) {
      const doc = plain(d), was = before[d.id];
      if (older(doc, was)) continue;
      docs[d.id] = doc;
      if (!first && doc.by !== c.user.uid && (!was || was.round !== doc.round || was.moves.length !== doc.moves.length || was.state !== doc.state)) news.push([d.id, !was || was.round !== doc.round]);
    }
    store.set('vs.cache', { uid: c.user.uid, docs });
    status = 'ready'; first = false;
    emit(); flushAll();
    for (const [id, fresh] of news) { const m = matches().find(x => x.id === id); if (m) hooks.forEach(fn => fn(m, fresh)); }
  }, (e) => { unwatch = null; watching = null; failedAt = Date.now(); status = /permission/.test(e?.code || '') ? 'closed' : 'error'; emit(); });
}

let begun = false;
export function startMatches() {
  if (begun) return;
  begun = true;
  onSyncState(() => {
    if (cloud()) { if (Date.now() - failedAt > 60000) watch(); } else if (!me() && watching) { unwatch?.(); unwatch = null; watching = null; status = 'off'; emit(); }
  });
  if (cloud()) watch();
  window.addEventListener('online', flushAll);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && cloud()) { watch(); flushAll(); } });
}
