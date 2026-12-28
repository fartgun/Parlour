// Cloud sync: the player's saves, stats, streaks, badges and dailies follow
// them between devices. Everything still saves to this device first
// (store.js) and the game never waits on the network. In the background,
// a short while after a change, when the app comes back into view, when
// the connection returns, and whenever another device uploads, the two
// copies are merged (core/sync-merge.js) and both sides get the result.
//
// Backend: Firebase, loaded from Google's CDN only once someone signs in.
// Google sign-in, then one Firestore document per player, users/<uid>,
// which the rules in firestore.rules let only that player read or write.
import { FIREBASE } from './sync-config.js';
import { onStoreWrite, putRaw } from './store.js';
import { mergeAll, advanceBase, hash, isSynced, isGameSave } from './sync-merge.js';
import { eraseAccount } from './account.js';
import { h, modal, toast } from './ui.js';
import { sfx, haptic } from './audio.js';

const SDK = 'https://www.gstatic.com/firebasejs/13.5.1/';
const NS = 'pp.';
const K = { on: 'pp.sync.on', base: 'pp.sync.base', touched: 'pp.sync.touched', last: 'pp.sync.last', who: 'pp.sync.who', device: 'pp.sync.device', pending: 'pp.sync.pending' };
const raw = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const put = (k, v) => putRaw(k, JSON.stringify(v));

export const syncAvailable = () => !!(FIREBASE || window.__parlourSyncBackend || window.__parlourSyncTest);

// ---- State the Settings card paints from ------------------------------------
// status: off (signed out) | loading | syncing | ok | offline | error
const state = { status: 'off', user: raw(K.who, null), last: raw(K.last, 0), error: '' };
const subs = new Set();
export const syncState = () => ({ ...state });
export function onSyncState(fn) { subs.add(fn); return () => subs.delete(fn); }
function set(patch) { Object.assign(state, patch); subs.forEach(fn => fn(syncState())); }

// ---- The backend ----------------------------------------------------------------
// Tests swap in a fake with the same shape via window.__parlourSyncBackend.
let backend = null, loading = null;
export function loadBackend() {
  if (backend) return Promise.resolve(backend);
  if (window.__parlourSyncBackend) return Promise.resolve(backend = window.__parlourSyncBackend);
  return loading ||= (async () => {
    const [app, auth, fs] = await Promise.all([
      import(SDK + 'firebase-app.js'), import(SDK + 'firebase-auth.js'), import(SDK + 'firebase-firestore.js'),
    ]);
    const test = window.__parlourSyncTest; // QA only: local Firebase emulators
    const fa = app.initializeApp(test?.config || FIREBASE);
    const au = auth.getAuth(fa), db = fs.getFirestore(fa);
    if (test?.emulator) {
      auth.connectAuthEmulator(au, 'http://127.0.0.1:9099', { disableWarnings: true });
      fs.connectFirestoreEmulator(db, '127.0.0.1', 8080);
    }
    const ref = (uid) => fs.doc(db, 'users', uid);
    return backend = {
      onUser: (cb) => auth.onAuthStateChanged(au, u => cb(u && { uid: u.uid, email: u.email || '', name: u.displayName || '' })),
      signIn: () => test?.idToken // QA: the emulator takes a made-up Google account
        ? auth.signInWithCredential(au, auth.GoogleAuthProvider.credential(test.idToken))
        : auth.signInWithPopup(au, new auth.GoogleAuthProvider()),
      signOut: () => auth.signOut(au),
      // Google asks who you are again: Firebase only deletes a fresh sign-in
      confirmUser: () => test?.idToken
        ? auth.reauthenticateWithCredential(au.currentUser, auth.GoogleAuthProvider.credential(test.idToken))
        : auth.reauthenticateWithPopup(au.currentUser, new auth.GoogleAuthProvider()),
      deleteUser: () => auth.deleteUser(au.currentUser),
      // fn(current doc data or null) returns the new data, or null to leave it
      transact: (uid, fn) => fs.runTransaction(db, async (tx) => {
        const snap = await tx.get(ref(uid));
        const next = fn(snap.exists() ? snap.data() : null);
        if (next) tx.set(ref(uid), { ...next, at: fs.serverTimestamp() });
      }),
      // fires when another device writes (not for our own writes)
      watch: (uid, cb) => fs.onSnapshot(ref(uid), (s) => { if (!s.metadata.hasPendingWrites) cb(s.data()); }, () => {}),
      // plain documents by path, for friends and leaderboards (core/friends.js)
      get: async (path) => { const s = await fs.getDoc(fs.doc(db, path)); return s.exists() ? s.data() : null; },
      put: (path, data) => fs.setDoc(fs.doc(db, path), { ...data, at: fs.serverTimestamp() }),
      del: (path) => fs.deleteDoc(fs.doc(db, path)),
      list: async (path) => (await fs.getDocs(fs.collection(db, path))).docs.map(d => ({ id: d.id, ...d.data() })),
      where: async (coll, field, op, value) => (await fs.getDocs(fs.query(fs.collection(db, coll), fs.where(field, op, value)))).docs.map(d => ({ id: d.id })),
      // for games between friends (core/match.js). fn(data or null) returns the
      // new data, or null to leave it; resolves to what was written, or null
      transactDoc: (path, fn) => fs.runTransaction(db, async (tx) => {
        const at = fs.doc(db, path), snap = await tx.get(at), next = fn(snap.exists() ? snap.data() : null);
        if (next) tx.set(at, { ...next, at: fs.serverTimestamp() });
        return next;
      }),
      // every document in `coll` whose list `field` holds `value`, live
      watchMine: (coll, field, value, cb, fail) => fs.onSnapshot(fs.query(fs.collection(db, coll), fs.where(field, 'array-contains', value)),
        (s) => cb(s.docs.map(d => ({ ...d.data(), id: d.id }))), fail),
      watchDoc: (path, cb) => fs.onSnapshot(fs.doc(db, path), (s) => cb(s.exists() ? s.data() : null), () => {}),
    };
  })().catch((e) => { loading = null; throw e; });
}

// The loaded backend and who's signed in, for other cloud features
// (friends and leaderboards). Null while signed out.
export const cloud = () => (state.user && backend && !leaving ? { backend, user: state.user } : null);

// ---- Reading this device's progress ----------------------------------------------
function readLocal() {
  const out = {};
  for (let i = 0; i < localStorage.length; i++) {
    const name = localStorage.key(i);
    if (!name || !name.startsWith(NS)) continue;
    const key = name.slice(NS.length);
    if (isSynced(key)) out[key] = localStorage.getItem(name);
  }
  return out;
}

// when this device last wrote each key, so "newest wins" knows who's newest
let touched = raw(K.touched, {});
// A game saves itself every few seconds just because its clock moved, so its
// time is when the player last did something. Otherwise a game left open on
// the PC would always look newer than the same game being played on a phone.
let lastInput = 1, lastMove = 0;
for (const ev of ['pointerdown', 'pointerup', 'keydown']) window.addEventListener(ev, () => { lastInput = Date.now(); }, { capture: true, passive: true });
onStoreWrite((key) => {
  if (!isSynced(key)) return;
  const now = Date.now(), game = isGameSave(key);
  if (game && now - lastInput < 2000) lastMove = now;
  touched[key] = game ? lastInput : now;
  put(K.touched, touched);
  if (state.user) soon(game ? 45000 : 4000);
});
// how long since the player made a move in a game on this device
export const sinceMove = () => Date.now() - lastMove;

// ---- One sync ----------------------------------------------------------------------
let running = null, again = false;
let leaving = false; // the account is being deleted: nothing may go up
export function syncNow() {
  if (!state.user || !backend || leaving) return Promise.resolve();
  if (running) { again = true; return running; }
  running = (async () => {
    do {
      again = false;
      // one tab at a time: two tabs merging the same storage would count wins twice
      if (navigator.locks) await navigator.locks.request('parlour-sync', { ifAvailable: true }, (lock) => (lock ? syncOnce() : soon(4000)));
      else await syncOnce();
    } while (again);
  })().finally(() => { running = null; });
  return running;
}

const MAX_BYTES = 950000; // Firestore allows 1 MiB a document
const bytes = (o) => new TextEncoder().encode(JSON.stringify(o)).length;
const newId = () => Array.from(crypto.getRandomValues(new Uint32Array(2)), n => n.toString(36)).join('');
let lastCommit = null; // the last version of the cloud copy written here

async function syncOnce() {
  const uid = state.user.uid;
  if (!navigator.onLine) return set({ status: 'offline' });
  set({ status: 'syncing', error: '' });
  let device = raw(K.device, null);
  if (!device) put(K.device, device = newId());
  const commit = newId();
  let local, result, base;
  try {
    await backend.transact(uid, (doc) => {
      const b = raw(K.base, null);
      base = b && b.uid === uid ? b.keys : {};
      // The page can be closed after an upload lands but before it's noted
      // here. The cloud copy says which upload from this device it last took,
      // so if that's the one we never heard back about, note it now. Without
      // this the same wins would be added a second time.
      const p = raw(K.pending, null);
      if (p && p.uid === uid && doc?.seen?.[device]?.[0] === p.id) {
        base = { ...base, ...p.keys };
        for (const k of p.gone) delete base[k];
        if (put(K.base, { uid, keys: base })) localStorage.removeItem(K.pending);
      }
      local = readLocal();
      const remote = (doc && doc.keys) || {}, now = Date.now();
      const merge = (skip) => mergeAll({ local, base, remote, touched, now, skip });
      result = merge(null);
      if (!result.remoteChanged) return null;
      // Too big to upload: leave the largest games in play on this device, so
      // records, streaks and everything else still travel.
      if (bytes(result.remote) > MAX_BYTES) {
        const skip = new Set(), games = Object.keys(result.remote).filter(isGameSave)
          .sort((x, y) => (result.remote[y].j || '').length - (result.remote[x].j || '').length);
        while (games.length && bytes(result.remote) > MAX_BYTES) { skip.add(games.shift()); result = merge(skip); }
        if (bytes(result.remote) > MAX_BYTES) throw Object.assign(new Error('too big'), { code: 'too-big' });
        if (!result.remoteChanged) return null;
      }
      const moved = [...new Set([...Object.keys(local), ...Object.keys(base)])]
        .filter(k => isSynced(k) && !result.skipped.has(k) && hash(local[k]) !== (base[k]?.h || ''));
      const next = advanceBase({}, local, moved);
      put(K.pending, { uid, id: commit, keys: next, gone: moved.filter(k => !next[k]) });
      const seen = Object.fromEntries(Object.entries(doc?.seen || {}).filter(([, [, t]]) => now - t < 90 * 864e5));
      return { v: 1, keys: result.remote, by: commit, seen: { ...seen, [device]: [commit, now] } };
    });
  } catch (e) {
    const offline = !navigator.onLine || /unavailable|network|offline/i.test(e.code || e.message || '');
    set({ status: offline ? 'offline' : 'error', error: offline ? '' : friendly(e) });
    return;
  }
  if (result.remoteChanged) lastCommit = commit;
  if (state.user?.uid !== uid) return; // signed out meanwhile
  // Bring the other device's changes in. A key this device has written again
  // since we read it, or has no room for, is left alone, and the base keeps
  // what we read, so the next sync merges the two rather than letting this
  // device's copy replace what the other one did.
  const changed = [], left = [];
  for (const [key, value] of Object.entries(result.writes)) {
    const name = NS + key;
    if ((localStorage.getItem(name) ?? undefined) !== local[key]) { left.push(key); continue; }
    if (value === undefined) localStorage.removeItem(name);
    else if (!putRaw(name, value)) { left.push(key); continue; }
    if (isGameSave(key)) { localStorage.removeItem(name + '.undo'); localStorage.removeItem(name + '.redo'); }
    changed.push(key);
  }
  if (put(K.base, { uid, keys: advanceBase(result.base, local, left) })) localStorage.removeItem(K.pending);
  for (const k of Object.keys(touched)) if (left.indexOf(k) < 0 && (changed.includes(k) || (localStorage.getItem(NS + k) ?? undefined) === local[k])) delete touched[k];
  put(K.touched, touched);
  const last = Date.now();
  put(K.last, last);
  set({ status: 'ok', last });
  if (changed.length) window.dispatchEvent(new CustomEvent('parlour:synced', { detail: { keys: changed } }));
}

function friendly(e) {
  const code = e.code || '';
  if (code === 'too-big') return 'Your saves are too big to upload.';
  if (/permission/.test(code)) return 'The cloud refused access. Check the Firestore rules.';
  return 'Couldn’t sync. It’ll try again shortly.';
}

// ---- When to sync -----------------------------------------------------------------
// Wins, streaks, badges and settings go up a few seconds after they change. A
// game in play goes up less often, because it changes all the time: at most
// every 45s, and straight away when the player leaves it or the app.
let soonTimer = null, soonAt = 0;
function soon(wait) {
  const at = Date.now() + wait;
  if (soonTimer && soonAt <= at) return; // one's already due sooner
  clearTimeout(soonTimer);
  soonAt = at;
  soonTimer = setTimeout(() => { soonTimer = null; syncNow(); }, wait);
}
window.addEventListener('hashchange', () => { if (soonTimer) soon(1500); });
let lastVisible = 0, unwatch = null, ticker = null;
document.addEventListener('visibilitychange', () => {
  if (!state.user) return;
  if (document.visibilityState === 'hidden') { if (Object.keys(touched).length) syncNow(); return; }
  if (Date.now() - lastVisible > 10000) { lastVisible = Date.now(); syncNow(); }
});
window.addEventListener('online', () => { if (state.user) syncNow(); });
window.addEventListener('offline', () => { if (state.user) set({ status: 'offline' }); });
// another part of the app replaced lots of data at once (backup restore)
window.addEventListener('parlour:restored', () => { touched = {}; put(K.touched, touched); if (state.user) syncNow(); });

function signedIn(user) {
  const was = state.user?.uid;
  set({ user, status: 'syncing' });
  put(K.who, user); put(K.on, true);
  if (was !== user.uid || !unwatch) {
    unwatch?.();
    let firstSnap = true;
    unwatch = backend.watch?.(user.uid, (doc) => {
      if (firstSnap) { firstSnap = false; return; }
      // The account was deleted on another device. Syncing now would put it all back.
      if (!doc) { if (!leaving) { backend.signOut(); forgetAccount(); signedOut(); } return; }
      if (doc?.by && doc.by === lastCommit) return; // our own upload coming back
      syncNow();
    }) || null;
  }
  clearInterval(ticker);
  ticker = setInterval(() => { if (document.visibilityState === 'visible') syncNow(); }, 5 * 60000);
  return syncNow();
}
function signedOut() {
  unwatch?.(); unwatch = null; clearInterval(ticker);
  localStorage.removeItem(K.on); localStorage.removeItem(K.who);
  set({ user: null, status: 'off' });
}

// ---- Public actions -----------------------------------------------------------------
let started = false;
// Called once at app start. Loads Firebase only for someone already signed in.
export function startSync() {
  if (started || !syncAvailable()) return;
  started = true;
  if (!raw(K.on, false)) return;
  set({ status: 'loading' });
  listen().catch(() => set({ status: navigator.onLine ? 'error' : 'offline', error: navigator.onLine ? 'Couldn’t load sync.' : '' }));
}
let listening = false;
async function listen() {
  await loadBackend();
  if (listening) return;
  listening = true;
  backend.onUser((u) => { if (u) signedIn(u); else signedOut(); });
}
// The Settings card calls this when it opens, so the sign-in tap can open
// Google's popup straight away (browsers block popups that come late).
export const warmSync = () => { if (syncAvailable()) loadBackend().then(listen).catch(() => {}); };

export async function signIn() {
  set({ status: 'loading', error: '' });
  try {
    await loadBackend(); await listen();
    const res = await backend.signIn();
    if (res?.user) await signedIn({ uid: res.user.uid, email: res.user.email || '', name: res.user.displayName || '' });
    return true;
  } catch (e) {
    const code = e.code || '';
    const quiet = /popup-closed|cancelled-popup/.test(code);
    set({
      status: state.user ? 'ok' : 'off',
      error: quiet ? '' : /popup-blocked/.test(code) ? 'The sign-in window was blocked. Tap Sign in again.'
        : /unauthorized-domain/.test(code) ? 'This address isn’t on the project’s authorised domains yet.'
        : !navigator.onLine ? 'You’re offline. Sign in once you’re connected.' : 'Sign-in didn’t work. Try again.',
    });
    return false;
  }
}

export async function signOut() {
  await syncNow().catch(() => {});
  await backend?.signOut();
  signedOut();
}

// What this device keeps about the account rather than about the games.
function forgetAccount() {
  for (const k of [K.base, K.pending, K.last, K.touched]) localStorage.removeItem(k);
  touched = {}; state.last = 0;
  for (const k of ['friends', 'friends.cache', 'friends.blocked', 'h2h', 'stickers.sent', 'stickers.got', 'vs.cache', 'vs.out', 'vs.seen']) localStorage.removeItem(NS + k);
}

// Delete the account and everything in the cloud. The games on this device
// stay. Resolves to '' when it's done, or to what went wrong.
export async function deleteAccount() {
  const uid = state.user?.uid;
  if (!uid || !backend) return 'Sign in first.';
  if (!navigator.onLine) return 'You’re offline. Try again once you’re connected.';
  try { await backend.confirmUser(); } catch (e) {
    const code = e.code || '';
    return /popup-closed|cancelled-popup/.test(code) ? 'Nothing was deleted.'
      : /mismatch/.test(code) ? 'That’s a different Google account. Nothing was deleted.'
      : 'Google couldn’t confirm it’s you. Nothing was deleted.';
  }
  leaving = true;
  clearTimeout(soonTimer); soonTimer = null;
  await running?.catch(() => {});
  try { await eraseAccount(backend, uid); } catch {
    leaving = false;
    return 'Some of it couldn’t be deleted. Try again in a moment.';
  }
  forgetAccount(); signedOut();
  leaving = false;
  return '';
}

// ---- The Settings card ------------------------------------------------------------
const ago = (ms) => {
  const s = Math.round((Date.now() - ms) / 1000);
  if (s < 45) return 'just now';
  if (s < 3600) return Math.round(s / 60) + ' min ago';
  if (s < 86400) return Math.round(s / 3600) + ' h ago';
  return new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
};

function askDelete() {
  sfx.tap();
  modal({
    title: 'Delete account?',
    body: h('div', {},
      h('p', {}, 'This deletes your synced progress, your friend code and name, and your games with friends. It can’t be undone.'),
      h('p', {}, 'Games and stats on this device stay. Google will ask you to sign in once more first.')),
    buttons: [
      { label: 'Keep it', dismiss: true },
      { label: 'Delete', kind: 'btn--tomato', onClick: async () => {
        const wrong = await deleteAccount();
        if (wrong) { sfx.nope(); toast(wrong); } else { sfx.undo(); haptic(18); toast('Account deleted. This device keeps its games.'); }
      } },
    ],
  });
}

export function syncCard() {
  const card = h('section', { class: 'set-card panel sync-card' });
  warmSync();
  const row = (title, sub, control) => h('div', { class: 'set-row' },
    h('div', { class: 'set-label' }, h('strong', {}, title), sub ? h('span', {}, sub) : null), control);
  function paint(s = syncState()) {
    const head = h('h2', { class: 'set-head mono' }, 'Sync');
    if (!syncAvailable()) {
      return card.replaceChildren(head, row('Phone and PC', 'Cloud sync isn’t switched on for this copy of Parlour yet.', null));
    }
    const err = s.error ? h('p', { class: 'sync-err mono', role: 'alert' }, s.error) : null;
    if (!s.user) {
      const busy = s.status === 'loading';
      const btn = h('button', {
        class: 'btn btn--teal', disabled: busy,
        onclick: async () => {
          sfx.tap();
          if (await signIn()) { sfx.score(4); haptic(18); toast('Signed in. Your progress now syncs.'); }
        },
      }, busy ? 'Opening…' : 'Sign in');
      return card.replaceChildren(...[head,
        row('Phone and PC', 'Sign in with Google on each device to share saves, stats, streaks, badges and dailies.', btn),
        err,
        h('p', { class: 'sync-note' }, 'Your progress is kept in Parlour’s own Firebase database, where only your Google account can read it. Sound, theme and vibration stay per device.')].filter(Boolean));
    }
    const word = {
      syncing: 'Syncing…', loading: 'Connecting…', offline: 'Offline. It’ll catch up when you’re back online.',
      error: 'Not synced', ok: s.last ? 'Synced ' + ago(s.last) : 'Synced', off: '',
    }[s.status] || '';
    const now = h('button', {
      class: 'btn', disabled: s.status === 'syncing' || s.status === 'offline',
      onclick: async () => { sfx.tap(); await syncNow(); if (syncState().status === 'ok') { sfx.flip(); toast('Up to date'); } },
    }, 'Sync now');
    const out = h('button', {
      class: 'btn', onclick: async () => { sfx.undo(); await signOut(); toast('Signed out. Progress stays on this device.'); },
    }, 'Sign out');
    card.replaceChildren(head,
      h('div', { class: 'set-row set-row--stack' },
        h('div', { class: 'set-label' },
          h('strong', {}, 'Syncing as'),
          h('span', { class: 'sync-who' }, s.user.email || s.user.name || 'your Google account')),
        h('p', { class: 'sync-status mono', 'data-status': s.status }, h('i', { class: 'sync-dot' }), word),
        err,
        h('div', { class: 'sync-btns' }, now, out),
        h('button', { class: 'sync-delete', onclick: askDelete }, 'Delete account')));
  }
  paint();
  const off = onSyncState(paint);
  // keep "Synced 2 min ago" honest while the screen is open
  const tick = setInterval(() => { if (!card.isConnected) { clearInterval(tick); off(); } else if (syncState().status === 'ok') paint(); }, 30000);
  return card;
}
