// How two copies of the player's progress become one. Pure functions, no
// storage or network, so they can be tested on their own (qa/sync-merge.mjs).
//
// Every synced localStorage key is compared three ways: this device's value
// now, the other side's value now, and the "base", the value both agreed on
// at the last sync. If only one side changed a key, that side wins. If both
// did, the key's own rule below decides, and anything without a rule goes
// to whichever side changed it last.

// Which `pp.*` keys travel between devices (the key without `pp.`).
// Sound, volume, music, theme and vibration stay per device, as do undo and
// redo histories (big, and only useful on the device that made them).
const LOCAL_ONLY = new Set(['sound', 'volume', 'music', 'theme', 'themeSounds', 'nature', 'natureKind', 'vibration', 'friends.cache', 'vs.cache', 'vs.out']);
export function isSynced(key) {
  if (LOCAL_ONLY.has(key)) return false;
  if (key.startsWith('duo.') || key.startsWith('sync.') || key.startsWith('install.')) return false;
  if (/\.(undo|redo)$/.test(key)) return false;
  return true;
}

// Saves whose undo/redo history must be dropped when the other device's
// save replaces them (the history belongs to a different game).
export const isGameSave = (key) => /(^|\.)save\.[a-z]+$/.test(key);

// Short, stable fingerprint of a JSON string (FNV-1a, 32 bit), so the base
// doesn't have to keep a full second copy of every save.
export function hash(s) {
  if (s == null) return '';
  let x = 0x811c9dc5;
  for (let i = 0; i < s.length; i++) { x ^= s.charCodeAt(i); x = Math.imul(x, 0x01000193); }
  return (x >>> 0).toString(36) + ':' + s.length;
}

// Keys whose base keeps the full value, because their merge rule needs it.
export const keepsFullBase = (key) => /(^|\.)record\./.test(key) || key === 'favs' || key === 'friends';

const parse = (s) => { try { return s == null ? undefined : JSON.parse(s); } catch { return undefined; } };
const minNum = (a, b) => a == null ? b ?? null : b == null ? a : Math.min(a, b);

// ---- Rules for keys that both devices changed --------------------------------

// Stats records { level: { played, won, streak, bestStreak, bestTime, fewest } }.
// Games played and won on each device since the last sync are added up;
// best times and fewest moves keep the better one; the streak comes from the
// device that played last.
function mergeRecords(base = {}, mine = {}, theirs = {}, mineNewer) {
  const out = {};
  const blank = { played: 0, won: 0, streak: 0, bestStreak: 0, bestTime: null, fewest: null };
  for (const lv of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
    const b = { ...blank, ...base[lv] }, m = { ...blank, ...mine[lv] }, t = { ...blank, ...theirs[lv] };
    const mineMoved = m.played !== b.played, theirsMoved = t.played !== b.played;
    const played = t.played + Math.max(0, m.played - b.played);
    const won = t.won + Math.max(0, m.won - b.won);
    const streak = mineMoved && (!theirsMoved || mineNewer) ? m.streak : t.streak;
    out[lv] = {
      ...t, ...(mineNewer ? m : {}),
      played, won, streak,
      bestStreak: Math.max(m.bestStreak, t.bestStreak, streak),
      bestTime: minNum(m.bestTime, t.bestTime),
      fewest: minNum(m.fewest, t.fewest),
    };
  }
  return out;
}

// A list of names (favourites, days with a win): keep everything either side
// added, drop what either side removed.
function mergeList(base = [], mine = [], theirs = []) {
  const all = [...mine, ...theirs.filter(x => !mine.includes(x))];
  return all.filter(x => !(base.includes(x) && (!mine.includes(x) || !theirs.includes(x))));
}

// Friends [{ uid, name }]: the same as a list of names, going by uid.
function mergeFriends(base = [], mine = [], theirs = []) {
  const ids = (list) => list.map(f => f?.uid);
  const byId = new Map([...theirs, ...mine].map(f => [f?.uid, f]));
  return mergeList(ids(base), ids(mine), ids(theirs)).map(uid => byId.get(uid));
}

// Head to head tallies { friend: { day: result } }: every result.
function mergeTallies(mine, theirs, mineNewer) {
  const out = {};
  for (const uid of new Set([...Object.keys(mine), ...Object.keys(theirs)])) out[uid] = mineNewer ? { ...theirs[uid], ...mine[uid] } : { ...mine[uid], ...theirs[uid] };
  return out;
}

// Badges { id: date unlocked }: every badge from both, earliest date.
function mergeBadges(mine = {}, theirs = {}) {
  const out = { ...theirs };
  for (const [id, at] of Object.entries(mine)) if (!out[id] || at < out[id]) out[id] = at;
  return out;
}

// Daily log { date: { time, late } }: every finished day from both; if a
// day was finished on both, the on-the-day one, then the quicker one.
// `race.log` { week: { time, moves } }, from the weekly Spider race since
// removed, merges the same way: the forest still counts it.
function mergeDailyLog(mine = {}, theirs = {}) {
  const out = { ...theirs };
  for (const [d, e] of Object.entries(mine)) {
    const o = out[d];
    if (!o || (o.late && !e.late) || (!!o.late === !!e.late && (e.time ?? 1e9) < (o.time ?? 1e9))) out[d] = e;
  }
  return out;
}

// Replays [{ id, at, ... }], newest first: every replay from both sides,
// newest first, cut to the same number the game keeps.
function mergeReplays(mine, theirs, max = 10) {
  const seen = new Set();
  return [...mine, ...theirs].filter(r => r && r.id && !seen.has(r.id) && seen.add(r.id))
    .sort((a, b) => String(b.at).localeCompare(String(a.at))).slice(0, max);
}

// Stickers { friend: [{ s, t, seen? }] }: every one from both sides, oldest
// first, and seen if either device has shown it.
function mergeStickers(mine, theirs, max) {
  const out = {};
  for (const uid of new Set([...Object.keys(mine), ...Object.keys(theirs)])) {
    const at = new Map();
    for (const x of [...(theirs[uid] || []), ...(mine[uid] || [])]) {
      const o = at.get(x.t);
      at.set(x.t, o && (o.seen || x.seen) ? { ...x, seen: true } : x);
    }
    out[uid] = [...at.values()].sort((a, b) => a.t - b.t).slice(-max);
  }
  return out;
}

// Both devices changed `key`. Values are JSON strings (undefined = deleted).
// Returns { value, mine } where `mine` says the result is this device's value
// as it stands (so nothing local needs rewriting).
export function mergeKey(key, baseJson, mineJson, theirsJson, mineT, theirsT) {
  const mineNewer = (mineT || 0) >= (theirsT || 0);
  const newest = () => (mineNewer ? { value: mineJson, mine: true } : { value: theirsJson, mine: false });
  const b = parse(baseJson), m = parse(mineJson), t = parse(theirsJson);
  let v;
  if (m === undefined || t === undefined) return newest(); // one side deleted it
  if (/(^|\.)record\./.test(key) && isObj(m) && isObj(t)) v = mergeRecords(isObj(b) ? b : {}, m, t, mineNewer);
  else if ((key === 'ach' || key === 'quest.done') && isObj(m) && isObj(t)) v = mergeBadges(m, t);
  else if ((key === 'ach.feats' || key === 'forest.seen' || key === 'forest.kept' || key === 'quest.seen' || key === 'vs.seen' || key === 'larder.held' || key === 'recent') && isObj(m) && isObj(t)) v = Object.fromEntries([...new Set([...Object.keys(m), ...Object.keys(t)])].map(k => [k, Math.max(+m[k] || 0, +t[k] || 0)]));
  // a week's wins { time: 'game level' }: every one from both
  else if (key.startsWith('quest.wins.') && isObj(m) && isObj(t)) v = { ...t, ...m };
  else if ((key === 'ach.days' || key === 'favs') && Array.isArray(m) && Array.isArray(t)) v = mergeList(Array.isArray(b) ? b : [], m, t);
  else if (key === 'friends' && Array.isArray(m) && Array.isArray(t)) v = mergeFriends(Array.isArray(b) ? b : [], m, t);
  else if (key === 'h2h' && isObj(m) && isObj(t)) v = mergeTallies(m, t, mineNewer);
  else if ((key === 'daily.log' || key === 'race.log') && isObj(m) && isObj(t)) v = mergeDailyLog(m, t);
  else if (/(^|\.)replays$/.test(key) && Array.isArray(m) && Array.isArray(t)) v = mergeReplays(m, t);
  else if (key === 'spider.log' && Array.isArray(m) && Array.isArray(t)) v = mergeReplays(m, t, 200); // finished games, the same shape
  else if ((key === 'stickers.sent' || key === 'stickers.got') && isObj(m) && isObj(t)) v = mergeStickers(m, t, key === 'stickers.sent' ? 3 : 12);
  // finished crosswords { number: time }: all of them, with the better time
  else if (/^(crossword|littlecross)\.done\./.test(key) && isObj(m) && isObj(t)) v = Object.fromEntries([...new Set([...Object.keys(t), ...Object.keys(m)])].map(k => [k, minNum(m[k], t[k])]));
  // high scores, the furthest level reached in a numbered game, and where
  // its newer levels start
  else if (/(^|\.)(best|next|from)(\.|$)/.test(key) && typeof m === 'number' && typeof t === 'number') v = Math.max(m, t);
  else return newest();
  const value = JSON.stringify(v);
  return { value, mine: value === mineJson };
}
const isObj = (x) => x && typeof x === 'object' && !Array.isArray(x);

// What the base remembers about one agreed value.
export const baseEntry = (key, value) => (keepsFullBase(key) ? { h: hash(value), j: value } : { h: hash(value) });

// The base once the cloud is known to hold everything this device had when it
// read `local`: each key's agreed value is simply what was read. `keys` lists
// the ones to move on; the rest of the base stays as it was.
export function advanceBase(base, local, keys) {
  const out = { ...base };
  for (const key of keys) {
    if (local[key] === undefined) delete out[key];
    else out[key] = baseEntry(key, local[key]);
  }
  return out;
}

// ---- The whole merge ---------------------------------------------------------
// local:  { key: json }                 this device, synced keys only
// base:   { key: { h, j? } }            last agreed values (hash, maybe full json)
// remote: { key: { j: json|null, t } }  the cloud copy (j null = deleted there)
// touched:{ key: ms }                   when this device last wrote each key
// skip:   Set of keys to leave exactly as they are on both sides
// Returns the new remote, the local writes to make, and the new base.
export function mergeAll({ local, base, remote, touched = {}, now = Date.now(), skip = null }) {
  const nextRemote = {}, writes = {}, nextBase = {};
  let remoteChanged = false;
  const keys = new Set([...Object.keys(local), ...Object.keys(base), ...Object.keys(remote)]);
  for (const key of keys) {
    if (!isSynced(key)) continue;
    const L = local[key], B = base[key], R = remote[key];
    if (skip?.has(key)) { if (R) nextRemote[key] = R; if (B) nextBase[key] = B; continue; }
    const RJ = R && R.j != null ? R.j : undefined;
    const bh = B ? B.h : '';
    const lChanged = hash(L) !== bh, rChanged = hash(RJ) !== bh;
    const tL = touched[key] || now, tR = (R && R.t) || 0;
    let value, mine, t;
    // (two devices that each won one game can land on the very same record,
    // and both wins still count)
    const bothCounted = lChanged && rChanged && B && /(^|\.)record\./.test(key);
    if (L === RJ && !bothCounted) { value = L; mine = true; t = Math.max(tR, lChanged ? tL : 0); }
    else if (lChanged && !rChanged) { value = L; mine = true; t = tL; }
    else if (!lChanged && rChanged) { value = RJ; mine = false; t = tR; }
    else ({ value, mine } = mergeKey(key, B && B.j, L, RJ, tL, tR)), t = Math.max(tL, tR);
    if (!mine) writes[key] = value; // undefined = remove here
    if (value !== undefined) {
      nextBase[key] = baseEntry(key, value);
      nextRemote[key] = value === RJ && R ? R : { j: value, t };
    } else if (R) {
      // keep a small marker so the other device learns it was deleted
      // (dropped after 90 days, by when every device has caught up)
      if (R.j != null) nextRemote[key] = { j: null, t };
      else if (now - (R.t || 0) < 90 * 864e5) nextRemote[key] = R;
    }
    if ((nextRemote[key] || null) !== (R || null)) remoteChanged = true;
  }
  return { remote: nextRemote, writes, base: nextBase, remoteChanged, skipped: skip || new Set() };
}
