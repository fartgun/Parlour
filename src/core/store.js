// Tiny namespaced localStorage helper: saves games in progress and stats.
const NS = 'pp.';
export const store = {
  get(key, fallback = null) {
    try { const v = localStorage.getItem(NS + key); return v == null ? fallback : JSON.parse(v); }
    catch { return fallback; }
  },
  set(key, val) { try { localStorage.setItem(NS + key, JSON.stringify(val)); } catch { /* full */ } },
  del(key) { localStorage.removeItem(NS + key); },
};

export function bumpStat(game, field, by = 1) {
  const s = store.get('stats.' + game, {});
  s[field] = (s[field] || 0) + by;
  store.set('stats.' + game, s);
  return s;
}
export function bestTime(game, key, secs) {
  const s = store.get('stats.' + game, {});
  const k = 'best_' + key;
  const isBest = s[k] == null || secs < s[k];
  if (isBest) { s[k] = secs; store.set('stats.' + game, s); }
  return { best: s[k], isBest };
}
export const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
