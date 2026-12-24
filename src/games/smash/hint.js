// Tile Smash's hint: which tile to send up next so the tray never fills.
//
// A depth-first search for a way to clear the board from here. It tries, in
// order: a partner for a tile already in the tray, two of a kind that are
// both free, then a single tile sent up to dig, with the tray's room kept in
// mind. No browser imports, so tests can play whole boards with it in Node.
import { matchKey } from '../mahjong/tiles.js';
import { isFree } from '../mahjong/board.js';

// Returns { tap: [tile, partner?], sure } where `sure` means the whole board
// was cleared in the search, or { dead: true } when there's no way through.
// When the search runs out of time it offers the first tap of the line that
// got furthest.
export function bestTap(pos, faces, alive, tray, slots, budget = 5000) {
  const keys = faces.map(matchKey), n = pos.length;
  const live = alive.slice(), seen = new Set(), path = [];
  let nodes = 0, best = null, bestLeft = Infinity, out = false;
  const above = pos.map((t, i) => pos.map((o, j) => j).filter(j => j !== i && pos[j].z < t.z && Math.abs(pos[j].x - t.x) < 2 && Math.abs(pos[j].y - t.y) < 2).length);

  function go(up, left) {
    if (!left) return !up.length;
    if (left < bestLeft && up.length < slots - 1) { bestLeft = left; best = path.slice(0, 2); }
    if (++nodes > budget) { out = true; return false; }
    let id = '';
    for (let i = 0; i < n; i++) id += live[i] ? 1 : 0;
    if (seen.has(id)) return false; // the tray follows from what's left
    seen.add(id);
    const free = [];
    const total = {};
    for (let i = 0; i < n; i++) if (live[i]) { total[keys[i]] = (total[keys[i]] || 0) + 1; if (isFree(i, pos, live)) free.push(i); }
    free.sort((a, b) => above[b] - above[a] || pos[b].z - pos[a].z);
    const tapped = (ids, next) => {
      ids.forEach(i => { live[i] = false; }); path.push(...ids);
      const ok = go(next, left - ids.length);
      if (ok) return true;
      ids.forEach(i => { live[i] = true; }); path.length -= ids.length;
      return false;
    };
    // 1. partners for the tray
    for (const i of free) if (up.includes(keys[i])) {
      if (tapped([i], up.filter(k => k !== keys[i]))) return true;
      if (total[keys[i]] === 1 || out) return false; // the last one can only go here
    }
    // 2. free pairs, the ones with no other copies left first
    if (up.length < slots - 1) {
      const pairs = [];
      for (let x = 0; x < free.length; x++) for (let y = x + 1; y < free.length; y++) if (keys[free[x]] === keys[free[y]] && !up.includes(keys[free[x]])) pairs.push([free[x], free[y]]);
      const last = (p) => (total[keys[p[0]]] === 2 ? 1 : 0);
      pairs.sort((a, b) => last(b) - last(a) || above[b[0]] + above[b[1]] - above[a[0]] - above[a[1]]);
      for (const p of pairs) { if (tapped(p, up)) return true; if (last(p) || out) return false; }
    }
    // 3. dig: a lone tile waits in the tray. Prefer one whose partner comes
    // free the moment it goes, then ones holding the most down
    if (up.length < slots - 1) {
      const singles = free.filter(i => !up.includes(keys[i])).map(i => {
        live[i] = false;
        let opens = 0;
        for (let j = 0; j < n; j++) if (live[j] && (keys[j] === keys[i] || up.includes(keys[j])) && isFree(j, pos, live)) opens++;
        live[i] = true;
        return [i, opens * 10 + above[i]];
      }).sort((a, b) => b[1] - a[1]);
      if (up.length < slots - 1) for (const [i] of singles) {
        if (up.length === slots - 2 && !roomAfter(i)) continue;
        if (tapped([i], [...up, keys[i]])) return true;
        if (out) return false;
      }
    }
    return false;
    // the last slot before the tray is one short of full: only worth it when
    // something in the tray can be matched straight after
    function roomAfter(i) {
      live[i] = false;
      const want = [...up, keys[i]];
      let ok = false;
      for (let j = 0; j < n && !ok; j++) ok = live[j] && want.includes(keys[j]) && isFree(j, pos, live);
      if (!ok) for (const a of free) { if (ok) break; if (a === i) continue; for (const b of free) if (b > a && b !== i && keys[a] === keys[b]) { ok = true; break; } }
      live[i] = true;
      return ok;
    }
  }
  const won = go(tray.map(i => keys[i]), live.filter(Boolean).length);
  const line = won ? path : best;
  if (!won && !out) return { dead: true, tap: null };
  if (!line?.length) return { dead: false, tap: null };
  const [a, b] = line;
  const waiting = tray.some(i => keys[i] === keys[a]);
  return { sure: won, tap: !waiting && b != null && keys[b] === keys[a] && isFree(b, pos, alive) ? [a, b] : [a] };
}
