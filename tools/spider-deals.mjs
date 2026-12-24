// Finds Spider deals that can definitely be won, for the weekly race.
// The seeds it prints go in src/games/spider/race-deals.js.
//
//   node tools/spider-deals.mjs <suits> <first seed> <how many>
//
// A beam search plays each deal knowing every card. It keeps to the strict
// rule (no dealing onto an empty column), so a deal it wins can be won with
// that option on or off. Every win is replayed through replay.js before it
// counts. A deal it gives up on may still be winnable; it's just left out.
import { facesFor, openingPiles, seeded, wins, COLS } from '../src/games/spider/replay.js';

const suit = (f) => (f / 13) | 0, rank = (f) => f % 13;

// One column: faces from the bottom of the pile up, with `down` of them face
// down. Columns never change once made, so their score is worked out once.
function column(cards, down) {
  if (cards.length && down === cards.length) down--; // turn the new top card
  const n = cards.length;
  let score = 0, hash = down + 1, run = n - 1;
  for (let i = 0; i < n; i++) hash = (Math.imul(hash, 1000003) ^ (cards[i] + 7)) | 0;
  if (!n) return { cards, down, run: 0, score: 38, hash };
  while (run > down && suit(cards[run - 1]) === suit(cards[run]) && rank(cards[run - 1]) === rank(cards[run]) + 1) run--;
  score -= down * 10;
  let len = 1;
  for (let i = down + 1; i < n; i++) {
    if (rank(cards[i - 1]) === rank(cards[i]) + 1) {
      if (suit(cards[i - 1]) === suit(cards[i])) { len++; score += 3 + len * 0.6; } else { len = 1; score -= 1.5; }
    } else { len = 1; score -= 7; }
  }
  if (down === 0 && rank(cards[0]) === 12) score += 8;
  return { cards, down, run, score, hash };
}
const valueOf = (cols, sets) => { let v = sets * 95; for (const c of cols) v += c.score; return v; };
const keyOf = (s) => { let a = 0, b = 0; for (const c of s.cols) { a = (a + c.hash) | 0; b ^= Math.imul(c.hash, 0x9E3779B1) ^ (c.hash >>> 13); } return a + ':' + b; };

// put cards on a column, taking a finished King-to-Ace run off
function land(cards, down) {
  let c = column(cards, down), done = 0;
  if (cards.length - c.run === 13) { c = column(cards.slice(0, c.run), down); done = 1; }
  return [c, done];
}

function* moves(s) {
  let emptied = false; // empty columns are all alike: only ever try one
  const firstEmpty = s.cols.findIndex(c => !c.cards.length);
  for (let f = 0; f < 10; f++) {
    const from = s.cols[f], n = from.cards.length;
    for (let i = from.run; i < n; i++) {
      const r = rank(from.cards[i]);
      for (let t = 0; t < 10; t++) {
        if (t === f) continue;
        const to = s.cols[t], m = to.cards.length;
        if (!m) { if (t !== firstEmpty || i === 0) continue; }
        else {
          if (rank(to.cards[m - 1]) !== r + 1) continue;
          // splitting a run only helps if it goes onto its own suit
          if (i > from.run && suit(to.cards[m - 1]) !== suit(from.cards[i])) continue;
        }
        const cols = s.cols.slice();
        cols[f] = column(from.cards.slice(0, i), Math.min(from.down, i));
        const [c, done] = land(to.cards.concat(from.cards.slice(i)), to.down);
        cols[t] = c;
        yield { cols, sets: s.sets + done, prev: s, act: `${f},${i},${t}` };
      }
    }
  }
}

export function solve(start, suits, width = 400, depth = 70) {
  const faces = facesFor(suits);
  const stock = start.s.map(k => faces[k]);
  let beam = [{ cols: COLS.map((k, i) => column(start[k].map(c => faces[c]), start[k].length - 1)), sets: 0, prev: null, act: null }];
  const finish = (s) => { const log = []; for (; s.prev; s = s.prev) log.push(s.act); return log.reverse(); };
  for (let deal = 0; deal <= 5; deal++) {
    const seen = new Set(), pool = [];
    for (let d = 0; d < (deal === 5 ? depth * 3 : depth) && beam.length; d++) {
      const next = [];
      for (const s of beam) {
        for (const m of moves(s)) {
          const key = keyOf(m);
          if (seen.has(key)) continue;
          seen.add(key);
          if (m.sets === 8) return finish(m);
          m.value = valueOf(m.cols, m.sets);
          next.push(m);
        }
      }
      next.sort((a, b) => b.value - a.value);
      beam = next.slice(0, width);
      if (deal < 5) for (const s of beam.slice(0, 60)) if (s.cols.every(c => c.cards.length)) pool.push(s);
      if (deal < 5 && d === 0) for (const s of beam) pool.push(s);
    }
    if (deal === 5) return null;
    // deal onto the most promising tables and carry on from those
    pool.sort((a, b) => b.value - a.value);
    const dealt = stock.slice(stock.length - 10 * (deal + 1), stock.length - 10 * deal).reverse();
    beam = pool.slice(0, width * 2).filter(s => s.cols.every(c => c.cards.length)).map((s) => {
      let sets = s.sets;
      const cols = s.cols.map((c, i) => { const [k, done] = land(c.cards.concat(dealt[i]), c.down); sets += done; return k; });
      const n = { cols, sets, prev: s, act: 'd' };
      n.value = valueOf(cols, sets);
      return n;
    }).sort((a, b) => b.value - a.value).slice(0, width);
  }
  return null;
}

if (process.argv[1]?.endsWith('spider-deals.mjs')) {
  const [suits, first, count] = process.argv.slice(2).map(Number);
  for (let seed = first, found = 0; found < count; seed++) {
    const start = openingPiles(seeded(seed));
    const t = Date.now(), log = solve(start, suits);
    const ok = !!log && wins({ suits, start, log });
    if (log && !ok) throw new Error(`seed ${seed}: the solver and the game disagree`);
    if (ok) found++;
    console.log(ok ? 'won ' : 'skip', suits, seed, log ? log.length + ' moves' : '', Date.now() - t + 'ms');
  }
}
