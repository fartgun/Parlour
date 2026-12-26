// Treehouse: rooms slide in from either side and you drop them on the pile.
// Whatever hangs over the edge is lost, so the house gets thinner. Land one
// dead on and it keeps its size; a few of those in a row and it grows back.
import { rnd } from '../../core/chance.js';

export const SIZE = 40, REACH = 46;
export const LEVELS = {
  easy: { label: 'Easy', sub: '15 rooms', goal: 15, exact: 2.4, speed: 46, more: 1 },
  medium: { label: 'Medium', sub: '25 rooms', goal: 25, exact: 1.9, speed: 58, more: 1.2 },
  hard: { label: 'Hard', sub: '40 rooms', goal: 40, exact: 1.6, speed: 68, more: 1 },
};
export const GROW_AT = 3, GROW_BY = 4;

export function newGame(level, seed) {
  const S = { r: seed, level, rooms: [{ x: 0, z: 0, w: SIZE, d: SIZE, k: 0, who: 0 }], cur: null, exact: 0, bestRun: 0, over: 0 };
  bring(S); return S;
}
export const built = (S) => S.rooms.length - 1;
export const speed = (S) => { const L = LEVELS[S.level]; return L.speed + L.more * built(S); };
// the next room: same size as the top one, coming in along the other side
function bring(S) {
  const top = S.rooms[S.rooms.length - 1], along = S.rooms.length % 2 ? 'x' : 'z', side = rnd(S) < .5 ? -1 : 1;
  S.cur = { along, x: top.x, z: top.z, w: top.w, d: top.d, go: -side };
  S.cur[along] += side * REACH;
}
export function step(S, dt) {
  const c = S.cur; if (!c || S.over) return;
  const top = S.rooms[S.rooms.length - 1];
  c[c.along] += c.go * speed(S) * dt;
  if (c[c.along] > top[c.along] + REACH) { c[c.along] = top[c.along] + REACH; c.go = -1; }
  if (c[c.along] < top[c.along] - REACH) { c[c.along] = top[c.along] - REACH; c.go = 1; }
}
// Let it go. Returns { exact, grew, cut: the piece that falls, missed }.
export function drop(S) {
  const c = S.cur; if (!c || S.over) return null;
  const L = LEVELS[S.level], top = S.rooms[S.rooms.length - 1], a = c.along, long = a === 'x' ? 'w' : 'd';
  const off = c[a] - top[a], out = { exact: false, grew: false, cut: null, missed: false };
  const room = { x: top.x, z: top.z, w: top.w, d: top.d, k: S.rooms.length, who: 0 };
  if (Math.abs(off) <= L.exact) {
    out.exact = true; S.exact++; S.bestRun = Math.max(S.bestRun, S.exact);
    room.who = 1 + Math.floor(rnd(S) * 6); // somebody moves in
    if (S.exact >= GROW_AT && (room.w < SIZE || room.d < SIZE)) { room.w = Math.min(SIZE, room.w + GROW_BY); room.d = Math.min(SIZE, room.d + GROW_BY); out.grew = true; }
  } else {
    S.exact = 0;
    const left = top[long] - Math.abs(off);
    if (left < 1.2) { S.over = -1; out.missed = true; out.cut = { ...c }; S.cur = null; return out; }
    room[long] = left; room[a] = top[a] + off / 2;
    out.cut = { x: c.x, z: c.z, w: c.w, d: c.d, [long]: Math.abs(off), [a]: top[a] + off + Math.sign(off) * (top[long] - Math.abs(off)) / 2 };
  }
  S.rooms.push(room);
  if (built(S) >= L.goal) { S.over = 1; S.cur = null; out.won = true; } else bring(S);
  return out;
}
