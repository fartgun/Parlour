// Friends and leaderboards: players who are signed in for cloud sync can
// add each other with a short friend code and compare daily challenges.
//
// In Firestore (rules in firestore.rules):
// - profiles/<uid>          what friends see: a name, the friend code, the
//                           last few weeks of dailies and the daily streak.
//                           Anyone signed in can read one if they know the uid
//                           (from a friend code); only its owner writes it.
// - profiles/<uid>/inbox/<from>  "from added you", so adding works both ways.
// - codes/<CODE>            friend code -> uid. Created once, never changed.
//
// A day in `days` is [seconds, state]: state 0 done on the day, 1 done
// later, 2 playing it right now (seconds 0). The "playing" mark is how a
// friend sees you're racing them.
//
// `days.spider` holds the weekly Spider race the same way (see core/race.js
// for its shape). It rides in `days` because the published rules only allow
// the profile fields above, and at most 40 entries in `days`.
//
// `days.stickers` holds the stickers you've sent: { <key>: [{ s, t }] }, the
// sticker's id and when. It sits in `days` because the published rules fix
// the profile's other fields (and cap `days` at 40 entries). The key is a
// fingerprint of sender and receiver, so a friend's app can pick out its own
// without anyone seeing who else gets them.
//
// On this device:
// - `friends`        [{ uid, name }] the people you've added (syncs between
//                    your own devices like any other key)
// - `friends.cache`  { uid, me, people } the last profiles seen, so boards
//                    show at once and offline (device-only)
// - `h2h`            { uid: { date: 'w'|'l'|'t' } } every daily you and a
//                    friend have both finished, so the tally outlives the
//                    few weeks a profile carries (syncs)
// - `stickers.sent`  { uid: [{ s, t }] } what you've sent lately (syncs)
// - `stickers.got`   { uid: [{ s, t, seen }] } what friends sent you (syncs)
import { store, onStoreWrite } from './store.js';
import { cloud, onSyncState } from './sync.js';
import { raceProfile, readEntry, isRaceKey } from './race.js';
import { hash } from './sync-merge.js';
import { dailyLog, dailyStreak, todayKey, challengeFor, inProgress } from '../daily.js';

const ALPHA = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'; // no 0/O, 1/I/L
const CODE_LEN = 8;
const KEEP_DAYS = 35; // dailies a profile carries: enough for this week and the calendar's month
export const NAME_MAX = 20;
const PLAYING = 2;
export const finished = (r) => !!r && r[1] !== PLAYING;
export const playing = (r) => !!r && r[1] === PLAYING;

// ---- small helpers ------------------------------------------------------------
const pad = (n) => String(n).padStart(2, '0');
const dayKey = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
export const shiftDay = (key, n) => { const [y, m, d] = key.split('-').map(Number); return dayKey(new Date(y, m - 1, d + n)); };
export const tidyCode = (s) => String(s || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
export const showCode = (c) => c ? c.slice(0, 4) + '-' + c.slice(4) : '';
const cleanName = (s) => String(s || '').replace(/\s+/g, ' ').trim().slice(0, NAME_MAX);
const firstName = (s) => cleanName(String(s || '').split(/[\s@]/)[0]) || 'Player';
const timeOf = (at) => (at && typeof at.toMillis === 'function' ? at.toMillis() : typeof at === 'number' ? at : 0);

export const friendList = () => store.get('friends', []);
const setFriends = (list) => store.set('friends', list);

function cache(uid = cloud()?.user.uid) {
  const c = store.get('friends.cache', null);
  return c && c.uid === uid ? c : { uid, me: null, people: {} };
}
const saveCache = (c) => store.set('friends.cache', c);

// ---- state the screens paint from -----------------------------------------------
// status: off (signed out) | loading | ready | error
const state = { status: 'off', error: '' };
const subs = new Set();
export const friendsState = () => ({ ...state, me: cache().me });
export function onFriends(fn) { subs.add(fn); return () => subs.delete(fn); }
function emit(patch = {}) { Object.assign(state, patch); subs.forEach(fn => fn(friendsState())); }

// ---- your own profile ---------------------------------------------------------------
function myDays() {
  const L = dailyLog(), from = shiftDay(todayKey(), -(KEEP_DAYS - 1)), out = {};
  for (const [k, v] of Object.entries(L)) if (k >= from) out[k] = [Math.round(v.time || 0), v.late ? 1 : 0];
  const today = todayKey();
  if (!out[today] && inProgress(challengeFor(today))) out[today] = [0, PLAYING];
  return out;
}
function myProfile(me) {
  const today = todayKey(), streak = dailyStreak();
  return {
    v: 1, name: me.name, code: me.code, days: { ...myDays(), spider: raceProfile(), ...sentStickers() },
    streak, streakEnd: dailyLog()[today] ? today : shiftDay(today, -1),
    best: Math.max(store.get('daily.best', 0), streak),
    done: Object.keys(dailyLog()).length,
  };
}

let sent = '';
async function publish() {
  const c = cloud(), me = cache().me;
  if (!c || !me) return;
  const p = myProfile(me), sig = JSON.stringify(p);
  if (sig === sent) return;
  await c.backend.put('profiles/' + c.user.uid, p);
  sent = sig;
}
let pubTimer = null;
let pubAt = 0;
const publishSoon = (ms = 1500) => {
  if (pubTimer && pubAt <= Date.now() + ms) return; // one's already due sooner
  clearTimeout(pubTimer);
  pubAt = Date.now() + ms;
  pubTimer = setTimeout(() => { pubTimer = null; publish().catch(() => {}); }, ms);
};

async function claimCode(c) {
  for (let i = 0; i < 6; i++) {
    let code = '';
    const r = crypto.getRandomValues(new Uint32Array(CODE_LEN));
    for (const n of r) code += ALPHA[n % ALPHA.length];
    try { await c.backend.put('codes/' + code, { uid: c.user.uid }); return code; }
    catch (e) { if (!/permission|exists/i.test(e.code || e.message || '')) throw e; } // taken: try another
  }
  throw new Error('no-code');
}

// Find (or make) this account's profile and friend code, then catch up.
let starting = null;
function start() {
  const c = cloud();
  if (!c) return Promise.resolve();
  return starting ||= (async () => {
    emit({ status: cache(c.user.uid).me ? 'ready' : 'loading', error: '' });
    const ch = cache(c.user.uid);
    let mine = await c.backend.get('profiles/' + c.user.uid);
    if (!mine?.code) {
      const code = await claimCode(c);
      mine = { name: firstName(c.user.name || c.user.email), code };
    }
    ch.me = { name: mine.name, code: mine.code };
    saveCache(ch);
    sent = '';
    await publish();
    emit({ status: 'ready' });
    await refresh();
  })().catch((e) => {
    emit({ status: cache().me ? 'ready' : 'error', error: navigator.onLine ? 'Couldn’t reach friends. Try again in a moment.' : 'You’re offline.' });
    if (/permission/i.test(e.code || '')) emit({ error: 'The cloud refused. The Firestore rules may need updating.' });
  }).finally(() => { starting = null; });
}
export const startFriendsNow = start;

// ---- friends ---------------------------------------------------------------------------
// people who added you: add them back, then clear the note
async function readInbox(c) {
  const notes = await c.backend.list(`profiles/${c.user.uid}/inbox`);
  const list = friendList(), added = [];
  for (const n of notes) {
    if (n.id !== c.user.uid && !list.some(f => f.uid === n.id)) { list.push({ uid: n.id, name: cleanName(n.name) || 'Friend' }); added.push(cleanName(n.name) || 'Someone'); }
    c.backend.del(`profiles/${c.user.uid}/inbox/${n.id}`).catch(() => {});
  }
  if (added.length) setFriends(list);
  return added;
}

let refreshedAt = 0;
// Fetch every friend's profile. Returns names of anyone who added you.
export async function refresh() {
  const c = cloud();
  if (!c) return [];
  const added = await readInbox(c).catch(() => []);
  const ch = cache(c.user.uid);
  const got = await Promise.all(friendList().map(f => c.backend.get('profiles/' + f.uid).then(p => [f.uid, p], () => [f.uid, undefined])));
  for (const [uid, p] of got) if (p !== undefined) ch.people[uid] = p ? { ...p, at: timeOf(p.at) } : null;
  // keep the list's names fresh for when offline
  const list = friendList(); let renamed = false;
  for (const f of list) { const n = ch.people[f.uid]?.name; if (n && n !== f.name) { f.name = n; renamed = true; } }
  if (renamed) setFriends(list);
  saveCache(ch);
  refreshedAt = Date.now();
  tally(); collectStickers();
  emit();
  return added;
}

// Live updates while a board or a daily is on screen. `onChange(friend,
// before, after)` hears each new profile, so a race can say "Rosie finished".
export function watchFriends(onChange) {
  const c = cloud();
  if (!c?.backend.watchDoc) return () => {};
  const offs = friendList().map(f => c.backend.watchDoc('profiles/' + f.uid, (p) => {
    const ch = cache(c.user.uid);
    const before = ch.people[f.uid];
    ch.people[f.uid] = p ? { ...p, at: timeOf(p.at) } : null;
    saveCache(ch); tally(); collectStickers(); emit();
    onChange?.(f, before, ch.people[f.uid]);
  }));
  return () => offs.forEach(off => off?.());
}

// Add someone by their code. Resolves to { ok, name } or { ok: false, why }.
export async function addFriend(raw) {
  const c = cloud();
  if (!c) return { ok: false, why: 'Sign in first.' };
  const code = tidyCode(raw);
  if (code.length !== CODE_LEN) return { ok: false, why: `A friend code is ${CODE_LEN} letters and numbers.` };
  const me = cache().me;
  if (me && code === me.code) return { ok: false, why: 'That’s your own code.' };
  let hit;
  try { hit = await c.backend.get('codes/' + code); }
  catch { return { ok: false, why: navigator.onLine ? 'Couldn’t check that code. Try again.' : 'You’re offline.' }; }
  if (!hit?.uid) return { ok: false, why: 'No one has that code. Check it and try again.' };
  if (hit.uid === c.user.uid) return { ok: false, why: 'That’s your own code.' };
  const list = friendList();
  const known = list.find(f => f.uid === hit.uid);
  if (known) return { ok: false, why: `${known.name} is already on your list.` };
  const p = await c.backend.get('profiles/' + hit.uid).catch(() => null);
  const name = cleanName(p?.name) || 'Friend';
  list.push({ uid: hit.uid, name });
  setFriends(list);
  const ch = cache(c.user.uid);
  ch.people[hit.uid] = p ? { ...p, at: timeOf(p.at) } : null;
  saveCache(ch);
  // tell them, so you turn up on their board too
  if (me) c.backend.put(`profiles/${hit.uid}/inbox/${c.user.uid}`, { name: me.name }).catch(() => {});
  emit();
  return { ok: true, name };
}

export function removeFriend(uid) {
  setFriends(friendList().filter(f => f.uid !== uid));
  const ch = cache(); delete ch.people[uid]; saveCache(ch);
  emit();
}

export async function rename(name) {
  const n = cleanName(name);
  const ch = cache();
  if (!n || !ch.me) return false;
  ch.me.name = n; saveCache(ch);
  emit();
  publishSoon(0);
  return true;
}

// ---- head to head ----------------------------------------------------------------------
// Every daily you and a friend both finished: faster wins. Kept in `h2h` so
// the tally outlives the few weeks a profile carries.
function tally() {
  if (!cache().me) return;
  const mine = myDays(), all = store.get('h2h', {});
  let changed = false;
  for (const f of friendList()) {
    const days = cache().people[f.uid]?.days;
    if (!days) continue;
    for (const [d, r] of Object.entries(days)) {
      const m = mine[d];
      if (!finished(r) || !finished(m)) continue;
      const res = m[0] < r[0] ? 'w' : m[0] > r[0] ? 'l' : 't';
      if ((all[f.uid] || {})[d] !== res) { (all[f.uid] ||= {})[d] = res; changed = true; }
    }
  }
  if (changed) store.set('h2h', all);
  tallyRaces();
}
const countUp = (results) => {
  const out = { w: 0, l: 0, t: 0 };
  for (const r of Object.values(results || {})) out[r]++;
  return out;
};
export const headToHead = (uid) => countUp(store.get('h2h', {})[uid]);

// The same for the weekly Spider race, kept in `race.h2h`.
function tallyRaces() {
  const mine = raceProfile(), all = store.get('race.h2h', {});
  let changed = false;
  for (const f of friendList()) {
    for (const [week, e] of Object.entries(cache().people[f.uid]?.days?.spider || {})) {
      const r = readEntry(e), m = readEntry(mine[week]);
      if (r.state !== 'done' || m.state !== 'done') continue;
      const res = m.time < r.time ? 'w' : m.time > r.time ? 'l' : 't';
      if ((all[f.uid] || {})[week] !== res) { (all[f.uid] ||= {})[week] = res; changed = true; }
    }
  }
  if (changed) store.set('race.h2h', all);
}
export const raceTally = (uid) => countUp(store.get('race.h2h', {})[uid]);

// ---- stickers ----------------------------------------------------------------------------
// Drawn, picked and shown by core/stickers.js. The newest few to each friend
// travel in your profile for two weeks; what you've received is kept here.
const SENT_KEEP = 3, GOT_KEEP = 12, STICKER_DAYS = 14;
const stickerKey = (from, to) => hash(from + '>' + to).replace(':', '');

function sentStickers() {
  const uid = cache().uid, since = Date.now() - STICKER_DAYS * 864e5, out = {};
  for (const [to, list] of Object.entries(store.get('stickers.sent', {}))) {
    const live = list.filter(x => x.t > since).slice(-SENT_KEEP).map(({ s, t }) => ({ s, t }));
    if (live.length) out[stickerKey(uid, to)] = live;
  }
  return Object.keys(out).length ? { stickers: out } : {};
}
// Returns false when signed out. Offline, it goes up with the next publish.
export function sendSticker(uid, s) {
  if (!cloud() || !cache().me) return false;
  const all = store.get('stickers.sent', {}), list = all[uid] || [];
  all[uid] = [...list, { s, t: Math.max(Date.now(), (list.at(-1)?.t || 0) + 1) }].slice(-SENT_KEEP);
  store.set('stickers.sent', all);
  publishSoon(0);
  return true;
}
// Pick stickers meant for you out of friends' profiles.
function collectStickers() {
  const ch = cache(), all = store.get('stickers.got', {}), since = Date.now() - STICKER_DAYS * 864e5;
  let changed = false;
  for (const f of friendList()) {
    const sentHere = ch.people[f.uid]?.days?.stickers?.[stickerKey(f.uid, ch.uid)];
    if (!Array.isArray(sentHere)) continue;
    for (const x of sentHere.slice(-SENT_KEEP)) {
      if (typeof x?.s !== 'string' || !(x.t > since) || (all[f.uid] || []).some(y => y.t === x.t)) continue;
      all[f.uid] = [...(all[f.uid] || []), { s: x.s, t: x.t, seen: false }].sort((a, b) => a.t - b.t).slice(-GOT_KEEP);
      changed = true;
    }
  }
  if (changed) store.set('stickers.got', all);
}
export const stickersFrom = (uid) => store.get('stickers.got', {})[uid] || [];
// oldest first: [{ uid, s, t }], from people still on your list
export function unseenStickers() {
  return friendList().flatMap(f => stickersFrom(f.uid).filter(x => !x.seen).map(x => ({ uid: f.uid, s: x.s, t: x.t }))).sort((a, b) => a.t - b.t);
}
export function markStickersSeen() {
  const all = store.get('stickers.got', {});
  for (const list of Object.values(all)) for (const x of list) x.seen = true;
  store.set('stickers.got', all);
}

// The race on one date: each friend's state against your time `mine`
// (seconds so far, or your finished time). Rows: { uid, name, state, time,
// gap } with state done|late|playing|waiting.
export function raceOn(day) {
  const ch = cache();
  return friendList().map((f) => {
    const p = ch.people[f.uid], r = p?.days?.[day];
    return { uid: f.uid, name: p?.name || f.name, state: finished(r) ? (r[1] ? 'late' : 'done') : playing(r) ? 'playing' : 'waiting', time: finished(r) ? r[0] : null };
  });
}

// ---- leaderboards ------------------------------------------------------------------------
// Everyone on the board: you first, then friends with a profile.
function players() {
  const ch = cache(), me = ch.me;
  const out = [];
  if (me) out.push({ uid: ch.uid, me: true, ...myProfile(me) });
  for (const f of friendList()) {
    const p = ch.people[f.uid];
    out.push({ uid: f.uid, me: false, name: p?.name || f.name, days: p?.days || {}, streak: p?.streak || 0, streakEnd: p?.streakEnd || '', best: p?.best || 0, done: p?.done || 0, missing: !p });
  }
  return out;
}
// a streak only stands if its last day was today or yesterday
const liveStreak = (p, today = todayKey()) => (p.streakEnd >= shiftDay(today, -1) ? p.streak : 0);

// Monday of the week that holds `key`
export function weekStart(key = todayKey()) {
  const [y, m, d] = key.split('-').map(Number);
  const day = new Date(y, m - 1, d).getDay();
  return shiftDay(key, -((day + 6) % 7));
}

// rows sorted best first, each { uid, name, me, rank, main, sub, none }
export function board(kind, day = todayKey()) {
  const rows = players().map((p) => {
    if (kind === 'day') {
      const r = p.days[day], f = finished(r);
      return { ...p, none: !f, playing: playing(r), score: f ? [0, r[1], r[0]] : [1, playing(r) ? 0 : 1, 0], main: f ? r[0] : null, late: f ? !!r[1] : false };
    }
    if (kind === 'week') {
      const from = weekStart(day);
      let n = 0, t = 0;
      for (let i = 0; i < 7; i++) { const r = p.days[shiftDay(from, i)]; if (finished(r)) { n++; t += r[0]; } }
      return { ...p, none: !n, score: [-n, t], main: n, total: t };
    }
    const s = liveStreak(p);
    return { ...p, none: !s && !p.best, score: [-s, -Math.max(p.best, s), -p.done], main: s, best: Math.max(p.best, s) };
  });
  return ranked(rows);
}
// sort rows by their `score` lists, lowest first, and number them
function ranked(rows) {
  rows.sort((a, b) => { for (let i = 0; i < a.score.length; i++) if (a.score[i] !== b.score[i]) return a.score[i] - b.score[i]; return a.me ? -1 : b.me ? 1 : 0; });
  let rank = 0, prev = null;
  rows.forEach((r, i) => { const k = JSON.stringify(r.score); if (k !== prev) rank = i + 1; prev = k; r.rank = r.none ? null : rank; });
  return rows;
}

// One week's Spider race: finishers by time, then whoever's still playing by
// sets cleared. Rows: { name, me, rank, state, time, moves, sets }.
export function raceBoard(week) {
  return ranked(players().map((p) => {
    const r = readEntry(p.days.spider?.[week]);
    return { ...p, ...r, none: r.state === 'waiting', score: r.state === 'done' ? [0, r.time] : r.state === 'playing' ? [1, -r.sets] : [2, 0] };
  }));
}

// For the daily screen: how friends did on one date.
export function friendsOn(day) {
  return board('day', day).filter(r => !r.me);
}

// ---- keeping your profile current ------------------------------------------------------
let begun = false;
export function startFriends() {
  if (begun) return;
  begun = true;
  let was = null;
  onSyncState((s) => {
    const uid = s.user?.uid || null;
    if (uid && uid !== was && cloud()) start();
    if (!uid && was) emit({ status: 'off', error: '' });
    was = uid && cloud() ? uid : null;
  });
  // a daily done here, or on your other device, goes up to friends
  onStoreWrite((key) => {
    if (key === 'daily.log' || key === 'daily.best') { publishSoon(); setTimeout(tally, 100); }
    else if (isRaceKey(key)) { publishSoon(key === 'race.log' ? 1500 : 3000); setTimeout(tally, 100); }
    // started today's daily: friends see you're racing
    else if (key.startsWith('daily.' + todayKey() + '.save.')) publishSoon(3000);
  });
  window.addEventListener('parlour:synced', (e) => {
    const keys = e.detail?.keys || [];
    if (keys.some(k => k.startsWith('daily.') || k === 'stickers.sent' || isRaceKey(k))) publishSoon();
    if (keys.includes('friends')) refresh().catch(() => {}); // added on your other device
  });
  // a new day can end a streak, and friends may have sent something
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState !== 'visible') return;
    publishSoon(4000);
    if (Date.now() - refreshedAt > 60e3 && friendList().length) refresh().catch(() => {});
  });
}
