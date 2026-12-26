// The parts every board game against an animal shares: the two players along
// the top, whose turn it is, the animal's thinking, undo, hints and endings.
// It sits on top of gameShell() and does everything but draw the board.
//
// A game's rules.js never touches the page, and always has the same shape, so
// a bot, a test or a second phone can play it too:
//   LEVELS            { easy: { label, sub, foe, art }, ... }
//   newGame(seed, level, options)  a position S: plain JSON with
//                     S.turn (0 is you, 1 the animal) and
//                     S.over (null, or { win: 0, 1, or -1 for a draw })
//   moves(S)          every legal move, as JSON
//   play(S, move)     the position after it; S itself is never changed, and a
//                     move that isn't legal throws
//   bot(S, level, rnd) the move the side to play would make. Level 'best' is
//                     the strongest it can do, for hints
// A move of { pass: 1 } means nothing can be played; it's played by itself.
import { h } from './ui.js';
import { sfx } from './audio.js';
import { fmtTime } from './store.js';
import { gameShell, loadGame, replay } from './shell.js';
import { animalSVG } from './cardbacks.js';
import { critterAgainst } from './critters.js';
import { rng } from './dice.js';

// Two people, one phone. Goes in LEVELS after Hard, never counted in records.
export const PAIR = { label: '2P', sub: 'One phone', casual: true };

// o: { id, title, noun, exit, rules, intro
//      vs                a friend in place of the animal (see versus-screen.js):
//                        just hand over the `vs` that mount() was given
//      board             the element the game draws in
//      fit(w, h)         the space there is for it has changed
//      draw(entrance)    draw the position from scratch
//      show(S, move, was) draw a move being made; returns how long it takes in ms
//      ready()           nothing is moving any more: mark what can be played
//      hint(move)        point at a move
//      hints, undos      limits per level
//      undo              true, false, or 'turn' (back to the roll, until the turn passes)
//      names             ['White', 'Black'] for two people on one phone
//      chip(side)        what a side's pieces look like, as html
//      score(S)          [yours, theirs], if there is a score
//      note(S)           words for the line over the board (or null for the usual)
//      vsTitle(S)        how a game with a friend ended, if the score doesn't say it
//      linger(S)         how long to leave this position up before a friend's next move
//      ending(S, foe)    { title, line, stamp, fewest, countName }
//      options(level)    passed to newGame
//      slow              true if the animal needs a worker to think in
//      pace              the least time a move takes the animal, in ms
//      stats(S)          more [label, value] pairs for the top bar
//      before(move)      true for setting up before the game proper, so the clock waits
//      noHint()          true while there's nothing to give a hint about
//      extra             more thumb-bar buttons
//      onEnd(S) }        the game is over
export function versus(root, o) {
  const R = o.rules, L = R.LEVELS;
  const deal = (level) => {
    const seed = Math.floor(Math.random() * 2 ** 31);
    return { level, seed, S: R.newGame(seed, level, o.options?.(level)), ply: 0, time: 0, state: 'ready', hintsUsed: 0, undosUsed: 0 };
  };
  const vs = o.vs;
  let G = vs ? { level: 'pair', S: vs.S, ply: 0, time: 0, state: vs.over ? 'won' : 'playing', hintsUsed: 0, undosUsed: 0 } : loadGame(o.id, (g) => g.S && L[g.level] && (!R.usable || R.usable(g.S)), deal);
  let timer = null, busy = false, turnOf = 0; // goes up whenever a think or a move in flight is out of date

  const me = vs ? vs.seat : o.me ?? 0, them = 1 - me; // the side whoever is holding the phone plays
  const pair = () => !vs && !!L[G.level].casual;
  const rival = () => vs?.foe || (pair() ? { art: 'robin' } : L[G.level]);
  const mine = () => sh.live() && !busy && !G.S.over && (pair() || G.S.turn === me);
  const nameOf = (s) => pair() ? o.names[s] : s === me ? 'You' : rival().foe;

  const side = (s) => h('div', { class: `vs-side vs-side--${s}` },
    h('span', { class: 'vs-pic', 'aria-hidden': 'true' }), h('span', { class: 'vs-name' }), h('span', { class: 'vs-chip', 'aria-hidden': 'true' }), h('b', { class: 'mono' }));
  const you = side(me), foe = side(them), note = h('p', { class: 'vs-note mono', 'aria-live': 'polite' });
  const room = h('div', { class: 'vs-room' }, o.board);
  const field = h('div', { class: 'vs-field vs-' + o.id }, h('div', { class: 'vs-top' }, foe, you), note, room);

  const sh = gameShell(root, {
    id: o.id, title: o.title, noun: o.noun, levels: L, exit: o.exit, field, vs, intro: o.intro, extra: o.extra,
    game: () => G, fresh: (lv) => { G = deal(lv); },
    hints: { pair: null, ...o.hints }, undos: { pair: null, ...o.undos },
    busy: () => busy || (!pair() && G.S.turn !== me),
    ...(o.undo ? { snap: () => ({ S: G.S, ply: G.ply }), restore: (s) => { stop(); Object.assign(G, s); o.draw(); settle(); } } : {}),
    stats: () => [['time', fmtTime(G.time)], ...(o.stats?.(G.S) || [])],
    onHint: o.hint ? () => { if (o.noHint?.()) { sfx.nope(); return false; } askHint(); } : null,
    onNew: () => { stop(); o.draw(true); settle(); },
    onPaint: paint,
  });

  function paint() {
    const foeArt = rival().art, score = o.score?.(G.S), live = sh ? sh.live() : false;
    if (foe.dataset.art !== foeArt) {
      foe.dataset.art = foeArt;
      foe.querySelector('.vs-pic').innerHTML = animalSVG(foeArt); you.querySelector('.vs-pic').innerHTML = critterAgainst(foeArt);
    }
    [you, foe].forEach((el, k) => {
      const s = k ? them : me;
      el.querySelector('.vs-name').textContent = nameOf(s);
      const chip = o.chip?.(s) || '';
      const c = el.querySelector('.vs-chip');
      if (c.dataset.html !== chip) { c.dataset.html = chip; c.innerHTML = chip; }
      c.hidden = !chip;
      const b = el.querySelector('b'); b.hidden = !score; b.textContent = score ? score[s] : '';
      el.classList.toggle('is-turn', live && !G.S.over && G.S.turn === s);
    });
    say();
  }
  function say() {
    const S = G.S, words = o.note?.(S);
    note.textContent = words ?? (S.over ? (S.over.win < 0 ? 'A draw' : S.over.win === me && !pair() ? 'You win' : `${nameOf(S.over.win)} wins`)
      : pair() ? `${nameOf(S.turn)} to play` : S.turn === them ? (vs ? `Waiting for ${nameOf(them)}` : `${nameOf(them)} is thinking`) : 'Your turn');
  }
  const cheer = (s, glad) => replay((s === them ? foe : you).querySelector('.vs-pic'), glad ? 'is-glad' : 'is-cross');

  // ---------- moves ----------
  function stop() { turnOf++; clearTimeout(timer); busy = false; }
  // Every move goes through go(): act() for whoever is holding the phone, and
  // the animal's (or, one day, a friend's) once it has been made.
  function act(move) {
    if (!mine()) return false;
    if (o.undo) sh.mark(); else if (!o.before?.(move)) sh.start();
    go(move);
    return true;
  }
  function go(move) {
    const was = G.S, my = ++turnOf;
    if (vs && was.turn === me) vs.send(move);
    G.S = R.play(was, move); G.ply++;
    if (o.undo === 'turn' && (G.S.turn !== was.turn || move.roll)) sh.forget();
    busy = true;
    const ms = o.show(G.S, move, was) || 0;
    sh.paint(); sh.save();
    timer = setTimeout(() => { if (my === turnOf && !sh.closed()) { busy = false; settle(); } }, ms);
  }
  // nothing is moving: finish, wait for a person, or let the animal think
  function settle() {
    if (!sh.live()) { sh.paint(); return o.ready?.(); }
    if (G.S.over) return finish();
    const can = R.moves(G.S), stuck = can.length === 1 && (can[0].pass || (vs && can[0].end)); // no undo with a friend, so no Done to press
    if (stuck && (pair() || G.S.turn === me)) {
      busy = true; sh.paint(); o.ready?.();
      const my = turnOf;
      timer = setTimeout(() => { if (my === turnOf && !sh.closed()) { sh.start(); go(can[0]); } }, can[0].pass ? 1100 : 350);
      return;
    }
    sh.paint(); o.ready?.();
    if (!pair() && G.S.turn === them) { if (vs) friend(); else animal(); }
  }
  // a friend's move, if it's here yet
  function friend() {
    if (!vs.waiting(o.linger?.(G.S))) return;
    const my = turnOf;
    clearTimeout(timer);
    timer = setTimeout(() => { const move = my === turnOf && !sh.closed() ? vs.next() : undefined; if (move !== undefined) go(move); }, o.linger?.(G.S) ?? 350);
  }
  if (vs) vs.wake = () => { if (!busy) settle(); };
  async function animal() {
    const my = turnOf, from = Date.now();
    const move = await think(G.S, G.level, G.seed + G.ply);
    const left = Math.max(0, (o.pace ?? 550) - (Date.now() - from));
    if (my !== turnOf || sh.closed()) return;
    timer = setTimeout(() => { if (my === turnOf && !sh.closed()) go(move); }, left);
  }
  async function askHint() {
    busy = true;
    const my = turnOf, move = await think(G.S, 'best', G.seed + G.ply);
    if (my !== turnOf || sh.closed()) return;
    busy = false;
    o.hint(move);
  }

  // Slow thinkers use a worker, or this page if the browser won't start one.
  let worker = null, asked = 0;
  const waiting = new Map();
  function think(S, level, seed) {
    const here = () => R.bot(S, level, rng(seed));
    if (!o.slow || worker === false) return Promise.resolve(here());
    return new Promise((done) => {
      const n = ++asked;
      try {
        if (!worker) {
          worker = new Worker(new URL('./versus-worker.js', import.meta.url), { type: 'module' });
          worker.onmessage = ({ data }) => { waiting.get(data.n)?.done(data.move); waiting.delete(data.n); };
          worker.onerror = () => { worker = false; waiting.forEach(w => w.done(w.here())); waiting.clear(); };
        }
        waiting.set(n, { done, here });
        worker.postMessage({ n, id: o.id, S, level, seed });
      } catch { worker = false; waiting.delete(n); done(here()); }
    });
  }

  function finish() {
    if (vs) {
      const score = o.score?.(G.S), { win } = G.S.over;
      if (win >= 0) cheer(them, win === them);
      sh.win({ title: win < 0 ? 'A draw.' : o.vsTitle ? o.vsTitle(G.S) : score ? `${Math.max(...score)} to ${Math.min(...score)}.` : win === me ? 'You win.' : `${nameOf(them)} wins.` });
      return o.ready?.();
    }
    const { win } = G.S.over, E = o.ending?.(G.S, nameOf(them)) || {};
    o.onEnd?.(G.S, pair());
    const delay = E.delay ?? 700;
    if (win < 0) sh.over({ title: 'A draw.', stamp: 'Honours even', body: E.line || 'Nobody wins this one.' + (pair() ? '' : ' Your streak is safe.'), delay });
    else if (pair()) sh.over({ title: `${nameOf(win)} wins.`, stamp: 'Winner', body: E.pairLine || 'Swap seats and play again?', delay, cheer: true });
    else if (win === me) { cheer(them, false); sh.win({ title: E.title || 'You win.', stamp: E.stamp || 'Winner', line: E.line || `You beat ${nameOf(them)}.`, fewest: E.fewest ?? null, countName: E.countName, delay }); }
    else { cheer(them, true); sh.lose({ title: E.title || `${nameOf(them)} wins.`, body: E.line || 'Have another go?', delay }); }
    o.ready?.();
  }

  // arrow keys on boards laid out in a grid are handled by core/a11y.js
  const ro = new ResizeObserver(() => o.fit(room.clientWidth, room.clientHeight));
  ro.observe(room);
  // the game's own code finishes setting up before anything is drawn
  queueMicrotask(() => { if (sh.closed()) return; o.fit(room.clientWidth, room.clientHeight); o.draw(G.state === 'ready'); settle(); });

  return {
    me, names: o.names || [], get foeArt() { return rival().art; }, act, go, mine, pair, cheer, nameOf, note: (t) => { note.textContent = t; }, shell: sh,
    refresh() { o.ready?.(); say(); },
    get S() { return G.S; }, get level() { return G.level; }, get busy() { return busy; },
    dispose() { stop(); ro.disconnect(); if (worker) worker.terminate(); sh.dispose(); },
  };
}

// Moves an element from where `from` is to where it is now.
export function slide(el, from, { ms = 220, lift = 0, ease = 'cubic-bezier(.3,.7,.3,1)', delay = 0 } = {}) {
  const a = from.getBoundingClientRect ? from.getBoundingClientRect() : from, b = el.getBoundingClientRect();
  const x = a.left + a.width / 2 - b.left - b.width / 2, y = a.top + a.height / 2 - b.top - b.height / 2;
  el.style.zIndex = 5;
  const kf = lift ? [{ translate: `${x}px ${y}px` }, { translate: `${x / 2}px ${y / 2 - lift}px` }, { translate: '0 0' }] : [{ translate: `${x}px ${y}px` }, { translate: '0 0' }];
  const an = el.animate(kf, { duration: ms, easing: ease, delay, fill: 'backwards' });
  an.onfinish = an.oncancel = () => { el.style.zIndex = ''; };
  return an;
}

const PIPS = { 1: [4], 2: [0, 8], 3: [0, 4, 8], 4: [0, 2, 6, 8], 5: [0, 2, 4, 6, 8], 6: [0, 2, 3, 5, 6, 8] };
export function dieFace(n, cls = '', ink = '#fffaf0') {
  const dots = (PIPS[n] || []).map(k => `<circle cx="${10 + (k % 3) * 10}" cy="${10 + Math.floor(k / 3) * 10}" r="3.2" fill="#1d1b2e"/>`).join('');
  return `<span class="vs-die ${cls}" role="img" aria-label="${n}"><svg viewBox="0 0 40 40" aria-hidden="true"><rect x="5" y="5" width="34" height="34" rx="8" fill="#1d1b2e"/><rect x="2" y="2" width="34" height="34" rx="8" fill="${ink}" stroke="#1d1b2e" stroke-width="3"/><g transform="translate(-1 -1)">${dots}</g></svg></span>`;
}
