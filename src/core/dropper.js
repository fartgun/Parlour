// Hands for games with a falling piece (Woodpile, Sandfall): drag sideways to
// move it a square at a time, tap to turn it, pull down to hurry it and flick
// down to drop it. `cell` is a square's width in board units. The moves are
// { side(dir), spin(), hurry(on), drop() }.
export function dropper(cell, moves) {
  let from = null, last = null, slid = false, fast = false, id = 0;
  const hurry = (on) => { if (fast !== on) { fast = on; moves.hurry(on); } };
  return {
    down(x, y, e) { from = { x, y, t: e.timeStamp, id: id = moves.id() }; last = { x, y, t: e.timeStamp }; slid = false; },
    move(x, y, e) {
      if (!from) return;
      // a new piece has come in: this drag no longer pulls it down
      if (moves.id() !== id) { id = moves.id(); hurry(false); from = { ...from, x, y, t: -1e9 }; }
      let dx = x - from.x;
      while (Math.abs(dx) >= cell * .85) { moves.side(Math.sign(dx)); from.x += Math.sign(dx) * cell * .85; dx = x - from.x; slid = true; from.y = y; }
      if (y - from.y > cell * 1.3 && e.timeStamp - from.t > 170) { hurry(true); slid = true; }
      else if (y - from.y < cell * .5) hurry(false);
      if (e.timeStamp - last.t > 60) last = { x, y, t: e.timeStamp };
    },
    up(x, y, e) {
      if (!from) return;
      const dy = y - from.y, quick = e.timeStamp - from.t < 260;
      hurry(false);
      if (quick && dy > cell * 1.4 && dy > Math.abs(x - from.x) * 1.5) moves.drop();
      else if (!slid && Math.hypot(x - from.x, dy) < cell * .8 && e.timeStamp - from.t < 400) moves.spin();
      from = null;
    },
    cancel() { from = null; hurry(false); },
    keys: ['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', ' ', 'a', 'd', 'w', 's'],
    key(k, down) {
      if (k === 'ArrowDown' || k === 's') return hurry(down);
      if (!down) return;
      if (k === 'ArrowLeft' || k === 'a') moves.side(-1); else if (k === 'ArrowRight' || k === 'd') moves.side(1);
      else if (k === 'ArrowUp' || k === 'w') moves.spin(); else moves.drop();
    },
  };
}
