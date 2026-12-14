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

export const fmtTime = (s) => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
