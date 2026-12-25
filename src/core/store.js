// Tiny namespaced localStorage helper: saves games in progress and stats.
const NS = 'pp.';

// A scope redirects some keys somewhere else for a while. The daily
// challenge uses it so a game's save, level and records for the day live
// apart from the player's own game. `map(key)` returns the key to use (or
// the same key), and `preset` gives a value for a redirected key that has
// nothing saved yet.
let scope = null;
export function setStoreScope(s) { scope = s; }
// True while a daily or the weekly race is open: its deal is fixed.
export const isScoped = () => !!scope;
const real = (key) => (scope && scope.map(key)) || key;

// Cloud sync (core/sync.js) listens for writes so it knows what changed and
// when. Takes the full key without `pp.`.
const writeHooks = new Set();
export const onStoreWrite = (fn) => { writeHooks.add(fn); return () => writeHooks.delete(fn); };
export const noteWrite = (key) => writeHooks.forEach(fn => fn(key));

// Writes one localStorage entry (full name, JSON text). If the browser's
// storage is full, other games' undo histories make way for it: they're the
// biggest things kept and the only ones nobody would miss. True if it's saved.
const HISTORY = /^pp\..*\.(undo|redo)$/;
export function putRaw(name, json) {
  try { localStorage.setItem(name, json); return true; } catch { /* full: make room below */ }
  const spare = Object.keys(localStorage).filter(k => HISTORY.test(k) && k !== name)
    .map(k => [k, localStorage.getItem(k).length]).sort((a, b) => b[1] - a[1]);
  for (const [k] of spare) {
    localStorage.removeItem(k);
    try { localStorage.setItem(name, json); return true; } catch { /* still full */ }
  }
  // An old undo history doesn't belong to the newer save beside it.
  if (HISTORY.test(name)) localStorage.removeItem(name);
  else window.dispatchEvent(new Event('parlour:full'));
  return false;
}

export const store = {
  get(key, fallback = null) {
    const k = real(key);
    try {
      const v = localStorage.getItem(NS + k);
      if (v == null) return k !== key && scope.preset && key in scope.preset ? scope.preset[key] : fallback;
      return JSON.parse(v);
    }
    catch { return fallback; }
  },
  set(key, val) {
    const k = real(key);
    if (putRaw(NS + k, JSON.stringify(val))) noteWrite(k);
  },
  del(key) { const k = real(key); localStorage.removeItem(NS + k); noteWrite(k); },
};

export const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;

// A game's clock: runs `fn` each second, but only while the game is on
// screen, so a phone in a pocket or a tab left behind doesn't add to the
// time. Stop it with clearInterval().
export const everySecond = (fn) => setInterval(() => { if (!document.hidden) fn(); }, 1000);
