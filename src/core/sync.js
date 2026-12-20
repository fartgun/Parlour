// Cloud sync: the player's saves, stats, streaks, badges and dailies follow
// them between devices. Everything still saves to this device first
// (store.js) and the game never waits on the network. In the background,
// a short while after each change, when the app comes back into view, when
// the connection returns, and whenever another device uploads, the two
// copies are merged (core/sync-merge.js) and both sides get the result.
//
// Backend: Firebase, loaded from Google's CDN only once someone signs in.
// Google sign-in, then one Firestore document per player, users/<uid>,
// which the rules in firestore.rules let only that player read or write.
import { FIREBASE } from './sync-config.js';
import { onStoreWrite } from './store.js';
import { mergeAll, isSynced, isGameSave } from './sync-merge.js';
import { h, toast } from './ui.js';
import { sfx, haptic } from './audio.js';

const SDK = 'https://www.gstatic.com/firebasejs/13.5.1/';
const NS = 'pp.';
const K = { on: 'pp.sync.on', base: 'pp.sync.base', touched: 'pp.sync.touched', last: 'pp.sync.last', who: 'pp.sync.who' };
const raw = (k, d) => { try { const v = localStorage.getItem(k); return v == null ? d : JSON.parse(v); } catch { return d; } };
const put = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* full */ } };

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
function loadBackend() {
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
      // fn(current doc data or null) returns the new data, or null to leave it
      transact: (uid, fn) => fs.runTransaction(db, async (tx) => {
        const snap = await tx.get(ref(uid));
        const next = fn(snap.exists() ? snap.data() : null);
        if (next) tx.set(ref(uid), { ...next, at: fs.serverTimestamp() });
      }),
      // fires when another device writes (not for our own writes)
      watch: (uid, cb) => fs.onSnapshot(ref(uid), (s) => { if (!s.metadata.hasPendingWrites) cb(); }, () => {}),
      // plain documents by path, for friends and leaderboards (core/friends.js)
      get: async (path) => { const s = await fs.getDoc(fs.doc(db, path)); return s.exists() ? s.data() : null; },
      put: (path, data) => fs.setDoc(fs.doc(db, path), { ...data, at: fs.serverTimestamp() }),
      del: (path) => fs.deleteDoc(fs.doc(db, path)),
      list: async (path) => (await fs.getDocs(fs.collection(db, path))).docs.map(d => ({ id: d.id, ...d.data() })),
      watchDoc: (path, cb) => fs.onSnapshot(fs.doc(db, path), (s) => cb(s.exists() ? s.data() : null), () => {}),
    };
  })().catch((e) => { loading = null; throw e; });
}

// The loaded backend and who's signed in, for other cloud features
// (friends and leaderboards). Null while signed out.
export const cloud = () => (state.user && backend ? { backend, user: state.user } : null);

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
onStoreWrite((key) => {
  if (!isSynced(key)) return;
  touched[key] = Date.now();
  put(K.touched, touched);
  if (state.user) soon();
});

// ---- One sync ----------------------------------------------------------------------
let running = null, again = false;
export function syncNow() {
  if (!state.user || !backend) return Promise.resolve();
  if (running) { again = true; return running; }
  running = (async () => {
    do {
      again = false;
      await syncOnce();
    } while (again);
  })().finally(() => { running = null; });
  return running;
}

async function syncOnce() {
  const uid = state.user.uid;
  if (!navigator.onLine) return set({ status: 'offline' });
  set({ status: 'syncing', error: '' });
  const startedAt = Date.now();
  let local, result;
  try {
    await backend.transact(uid, (doc) => {
      const b = raw(K.base, null);
      local = readLocal();
      result = mergeAll({
        local, base: b && b.uid === uid ? b.keys : {}, remote: (doc && doc.keys) || {},
        touched, now: Date.now(),
      });
      if (!result.remoteChanged) return null;
      if (JSON.stringify(result.remote).length > 950000) throw Object.assign(new Error('too big'), { code: 'too-big' });
      return { v: 1, keys: result.remote };
    });
  } catch (e) {
    const offline = !navigator.onLine || /unavailable|network|offline/i.test(e.code || e.message || '');
    set({ status: offline ? 'offline' : 'error', error: offline ? '' : friendly(e) });
    return;
  }
  if (state.user?.uid !== uid) return; // signed out meanwhile
  // bring the other device's changes in, unless this device has written
  // that key again since we read it (the next sync will send that up)
  const changed = [];
  for (const [key, value] of Object.entries(result.writes)) {
    const name = NS + key;
    if ((localStorage.getItem(name) ?? undefined) !== local[key]) continue;
    if (value === undefined) localStorage.removeItem(name);
    else try { localStorage.setItem(name, value); } catch { continue; }
    if (isGameSave(key)) { localStorage.removeItem(name + '.undo'); localStorage.removeItem(name + '.redo'); }
    changed.push(key);
  }
  put(K.base, { uid, keys: result.base });
  for (const [k, t] of Object.entries(touched)) if (t <= startedAt) delete touched[k];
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
let soonTimer = null, firstPending = 0;
// a few seconds after a change, but at least every 30s during a long session
function soon() {
  const now = Date.now();
  if (!firstPending) firstPending = now;
  clearTimeout(soonTimer);
  soonTimer = setTimeout(() => { firstPending = 0; syncNow(); }, now - firstPending > 30000 ? 0 : 4000);
}
let lastVisible = 0, unwatch = null, ticker = null;
document.addEventListener('visibilitychange', () => {
  if (!state.user) return;
  if (document.visibilityState === 'hidden') { if (Object.keys(touched).length) syncNow(); return; }
  if (Date.now() - lastVisible > 10000) { lastVisible = Date.now(); syncNow(); }
});
window.addEventListener('online', () => { if (state.user) syncNow(); });
window.addEventListener('offline', () => { if (state.user) set({ status: 'offline' }); });
// another part of the app replaced lots of data at once (backup restore)
window.addEventListener('parlour:restored', () => { if (state.user) syncNow(); });

function signedIn(user) {
  const was = state.user?.uid;
  set({ user, status: 'syncing' });
  put(K.who, user); put(K.on, true);
  if (was !== user.uid || !unwatch) {
    unwatch?.();
    let firstSnap = true;
    unwatch = backend.watch?.(user.uid, () => { if (firstSnap) { firstSnap = false; return; } syncNow(); }) || null;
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

// ---- The Settings card ------------------------------------------------------------
const ago = (ms) => {
  const s = Math.round((Date.now() - ms) / 1000);
  if (s < 45) return 'just now';
  if (s < 3600) return Math.round(s / 60) + ' min ago';
  if (s < 86400) return Math.round(s / 3600) + ' h ago';
  return new Date(ms).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
};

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
        h('div', { class: 'sync-btns' }, now, out)));
  }
  paint();
  const off = onSyncState(paint);
  // keep "Synced 2 min ago" honest while the screen is open
  const tick = setInterval(() => { if (!card.isConnected) { clearInterval(tick); off(); } else if (syncState().status === 'ok') paint(); }, 30000);
  return card;
}
