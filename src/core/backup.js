// Backup and restore: moves a player's progress between devices without an
// account. Everything Parlour keeps lives in localStorage under `pp.`, so a
// backup is simply every one of those keys (games in progress with their
// undo history, records, streaks, badges, dailies, favourites and settings).
//
// It travels as a .json file, or as a code to paste: the same JSON, gzipped
// where the browser can, then base64url, behind a "PARLOUR1." label.
// Restoring replaces this device's progress and keeps what was here before
// in `parlour.before-restore` so one restore can be undone. After the reload
// that follows a restore, `parlour:restored` fires on window so anything that
// mirrors progress elsewhere can pick up the new data.
const NS = 'pp.';
const KEEP = /^(install|sync|vs)\./;       // install card, sync bookkeeping and games with friends (kept in the cloud) stay out
const UNDO_KEY = 'parlour.before-restore';  // outside pp., so backups never include it
const JUST = 'parlour.restored';            // sessionStorage: say "restored" after the reload
const CODE = 'PARLOUR1.', CODE_PLAIN = 'PARLOUR0.';

function snapshot() {
  const data = {};
  for (let i = 0; i < localStorage.length; i++) {
    const k = localStorage.key(i);
    if (k?.startsWith(NS) && !KEEP.test(k.slice(NS.length))) data[k.slice(NS.length)] = localStorage.getItem(k);
  }
  return { parlour: 1, saved: new Date().toISOString(), data };
}

// A short summary of what a backup holds, for the confirm card.
export function describe(b) {
  const d = b.data, json = (k, f) => { try { return JSON.parse(d[k]) ?? f; } catch { return f; } };
  const records = Object.keys(d).filter(k => /^record\.[a-z]+$/.test(k))
    .reduce((n, k) => n + Object.values(json(k, {})).reduce((m, r) => m + (r?.won || 0), 0), 0);
  return {
    saved: new Date(b.saved),
    inPlay: Object.keys(d).filter(k => /^save\.[a-z]+$/.test(k) && json(k, null)).length,
    wins: records,
    badges: Object.keys(json('ach', {})).length,
    dailies: Object.keys(json('daily.log', {})).length,
  };
}
export const current = () => describe(snapshot());

// ---- Out ------------------------------------------------------------------
const day = () => new Date().toISOString().slice(0, 10);
export const backupJSON = () => JSON.stringify(snapshot());

export function backupFile() {
  return new File([backupJSON()], `parlour-backup-${day()}.json`, { type: 'application/json' });
}

// Save the file: the share sheet on iPhone/iPad (where downloads from an
// installed app go nowhere useful), a plain download everywhere else.
// Resolves false if the player backs out of the share sheet.
export async function saveFile() {
  const file = backupFile();
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  if (ios && navigator.canShare?.({ files: [file] })) {
    try { await navigator.share({ files: [file], title: 'Parlour backup' }); return true; }
    catch (e) { if (e?.name === 'AbortError') return false; }
  }
  const url = URL.createObjectURL(file);
  const a = Object.assign(document.createElement('a'), { href: url, download: file.name });
  document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
  return true;
}

const b64 = (bytes) => { let s = ''; for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000)); return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, ''); };
const unb64 = (s) => { const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/')); return Uint8Array.from(bin, c => c.charCodeAt(0)); };
async function pipe(bytes, stream) { return new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(stream)).arrayBuffer()); }

export async function backupCode() {
  const raw = new TextEncoder().encode(backupJSON());
  if (typeof CompressionStream === 'function') return CODE + b64(await pipe(raw, new CompressionStream('gzip')));
  return CODE_PLAIN + b64(raw);
}

// ---- In -------------------------------------------------------------------
// Accepts a backup file's text, or a code (spaces and line breaks are fine,
// since codes get wrapped when pasted through chat apps). Throws a message
// the player can read if it isn't a Parlour backup.
export async function readBackup(text) {
  const t = String(text || '').trim();
  let json = t;
  const compact = t.replace(/\s+/g, '');
  try {
    if (compact.startsWith(CODE)) json = new TextDecoder().decode(await pipe(unb64(compact.slice(CODE.length)), new DecompressionStream('gzip')));
    else if (compact.startsWith(CODE_PLAIN)) json = new TextDecoder().decode(unb64(compact.slice(CODE_PLAIN.length)));
  } catch { throw new Error('That code is incomplete. Copy the whole code and try again.'); }
  let b;
  try { b = JSON.parse(json); } catch { throw new Error('That isn’t a Parlour backup.'); }
  if (!b || b.parlour !== 1 || typeof b.data !== 'object' || !b.data) throw new Error('That isn’t a Parlour backup.');
  for (const [k, v] of Object.entries(b.data)) {
    if (typeof v !== 'string') throw new Error('That backup is damaged.');
    let val;
    try { val = JSON.stringify(JSON.parse(v)); } catch { throw new Error('That backup is damaged.'); }
    // Parlour never saves markup, so a backup holding some was tampered with
    // (names people type are the exception, and are always shown as plain text)
    if (val.includes('<') && !k.startsWith('friends')) throw new Error('That backup is damaged.');
    if (KEEP.test(k)) delete b.data[k];
  }
  if (isNaN(new Date(b.saved))) b.saved = new Date().toISOString();
  return b;
}

const withoutHistory = (data) => Object.fromEntries(Object.entries(data).filter(([k]) => !/\.(undo|redo)$/.test(k)));

// Swap this device's progress for the backup's. If the new data doesn't fit,
// even without its undo histories, put the old back untouched. The caller reloads the page afterwards so every
// screen and game reads the restored state fresh.
function replaceWith(data) {
  for (let i = localStorage.length - 1; i >= 0; i--) {
    const k = localStorage.key(i);
    if (k?.startsWith(NS) && !KEEP.test(k.slice(NS.length))) localStorage.removeItem(k);
  }
  for (const [k, v] of Object.entries(data)) localStorage.setItem(NS + k, v);
}
export function restore(b) {
  const before = snapshot();
  try {
    try { replaceWith(b.data); } catch { replaceWith(withoutHistory(b.data)); }
  } catch { replaceWith(before.data); throw new Error('This device is out of storage space, so nothing was changed.'); }
  localStorage.removeItem(UNDO_KEY);
  try { localStorage.setItem(UNDO_KEY, JSON.stringify(before)); }
  catch { try { localStorage.setItem(UNDO_KEY, JSON.stringify({ ...before, data: withoutHistory(before.data) })); } catch { /* no room for a way back */ } }
  try { sessionStorage.setItem(JUST, 'restore'); } catch { /* private mode */ }
}

// One step back: what was on this device before the last restore.
export function undoInfo() {
  try { const b = JSON.parse(localStorage.getItem(UNDO_KEY)); return b?.data ? describe(b) : null; } catch { return null; }
}
export function undoRestore() {
  const b = JSON.parse(localStorage.getItem(UNDO_KEY));
  replaceWith(b.data);
  localStorage.removeItem(UNDO_KEY);
  try { sessionStorage.setItem(JUST, 'undo'); } catch { /* private mode */ }
}
export function justRestored() {
  let v = null;
  try { v = sessionStorage.getItem(JUST); sessionStorage.removeItem(JUST); } catch { /* private mode */ }
  if (v) window.dispatchEvent(new Event('parlour:restored'));
  return v;
}
