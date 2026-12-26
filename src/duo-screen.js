// Two people sharing one phone (#/duo/<game>), for games that aren't on the
// boards' own 2P level. It hands the game the same `vs` as a match with a
// friend (versus-screen.js), but both sides are here and nothing goes online.
// How the phone is shared is in DUO, core/match.js:
//   both   one view of the board, and whoever's go it is taps it
//   swap   the view changes over by itself, for games with nothing to hide
//   pass   a cover comes up between goes, so neither sees the other's hand;
//          then the other player is shown what was done, as a friend would be
// Extra here: vs.local, vs.both, vs.you (what to call this side), vs.undo and
// vs.solo. A game's own view asks waiting() once it has nothing left to show,
// which is when the phone changes hands.
import { h, topBar, modal, toast, confetti } from './core/ui.js';
import { sfx, haptic } from './core/audio.js';
import { store } from './core/store.js';
import { animalSVG } from './core/cardbacks.js';
import { replay } from './core/match.js';

export function mountDuo(root, { mod, engine, game, title, mode, exit }) {
  const KEY = 'duo.' + game;
  let G = store.get(KEY, null), cur = null, unmount = null, timer = null, closed = false;
  const strip = h('div', { class: 'streak-strip vs-strip mono', role: 'status' });
  const save = () => store.set(KEY, G);
  const deal = (first, wins = [0, 0]) => { G = { seed: Math.floor(Math.random() * 2 ** 31), opts: engine.options?.() || {}, first, wins, moves: [], done: false }; save(); };
  // `first` is the player in seat 0; they swap every game
  const name = (seat) => `Player ${(seat ^ G.first) + 1}`;

  function paint(S) {
    const cell = (b, e) => h('span', { class: 'ss-cell' }, h('b', {}, b), h('em', {}, e));
    strip.replaceChildren(cell('Player 1', G.wins[0]), cell('Player 2', G.wins[1]), cell('now', S.over ? 'Over' : name(S.turn)));
  }
  function stop() { clearTimeout(timer); timer = null; try { unmount?.(); } finally { unmount = null; cur = null; } document.querySelectorAll('.modal-wrap').forEach(el => el.remove()); }

  // start wherever the saved game has got to
  function begin() {
    const { S } = replay(engine, G, G.moves);
    if (mode === 'pass') cover(S.turn); else open(mode === 'both' ? 0 : S.turn);
  }
  function cover(seat) {
    stop();
    const { S } = replay(engine, G, G.moves), { bar } = topBar({ title, onBack: exit });
    paint(S); bar.append(strip);
    const go = h('button', { class: 'btn btn--teal', onclick: () => { sfx.flip(); haptic(12); open(seat); } }, `I’m ${name(seat)}`);
    root.replaceChildren(bar, h('main', { class: 'fr duo-cover' }, h('section', { class: 'panel' },
      h('div', { class: 'duo-pic', 'aria-hidden': 'true', html: animalSVG('owl') }),
      h('h2', { class: 'ink-title' }, G.moves.length ? `Pass to ${name(seat)}` : `${name(seat)} goes first`),
      h('p', {}, `No peeking, ${name(1 - seat)}.`), go)));
    go.focus({ preventScroll: true });
  }

  function open(seat) {
    stop();
    // begin just before whatever the other player did since your last go
    let from = G.moves.length, S = engine.newGame(G.seed, G.opts);
    if (mode === 'pass') { from = 0; G.moves.forEach((m, i) => { if (S.turn === seat) from = i + 1; S = engine.play(S, JSON.parse(m)); }); }
    const all = replay(engine, G, G.moves).S, queue = G.moves.slice(from).map(m => JSON.parse(m));
    const mine = cur = { S: all, seat };
    const vs = {
      S: structuredClone(replay(engine, G, G.moves.slice(0, from)).S), seat, over: G.done && !queue.length, opts: G.opts, strip,
      local: true, both: mode === 'both', you: mode === 'pass' ? null : name(seat), foe: { foe: name(1 - seat), art: 'robin', label: name(1 - seat) },
      send(m) {
        mine.S = engine.play(mine.S, m); G.moves.push(JSON.stringify(m));
        if (mine.S.over) { G.done = true; if (mine.S.over.win >= 0) G.wins[mine.S.over.win ^ G.first]++; }
        save(); paint(mine.S);
      },
      waiting(ms = 0) {
        if (queue.length) return true;
        if (mode !== 'both' && !timer && mine === cur && !mine.S.over && mine.S.turn !== seat) timer = setTimeout(() => change(1 - seat), Math.max(900, ms));
        return false;
      },
      next: () => queue.shift(),
      wake: null,
      undo() { if (G.done || !G.moves.length) return sfx.nope(); G.moves.pop(); save(); sfx.undo(); open(seat); },
      solo() { sfx.tap(); location.hash = '#/' + game; },
      quit: restart,
      finish: (o) => { if (mine === cur) ending(o); },
    };
    const stage = h('div', { class: 'stage is-versus is-duo' });
    root.replaceChildren(stage);
    unmount = mod.mount(stage, { exit, vs });
    paint(all);
  }
  function change(seat) {
    if (closed) return;
    if (mode === 'pass') return cover(seat);
    open(seat); toast(`${name(seat)}’s go`);
  }

  function ending({ title: head, delay = 0 }) {
    const { win } = cur.S.over, mine = cur;
    clearTimeout(timer);
    timer = setTimeout(() => {
      if (closed || cur !== mine) return;
      sfx.win(); confetti(); haptic(40);
      modal({ owner: root, stamp: win < 0 ? 'A tie' : `${name(win)} wins`, title: head || (win < 0 ? 'A dead heat.' : 'What a game.'),
        body: h('p', { class: 'mono' }, `Player 1: ${G.wins[0]} · Player 2: ${G.wins[1]}`),
        buttons: [{ label: 'Play again', kind: 'btn--teal', onClick: again }, { label: 'Look', dismiss: true }, { label: 'Menu', onClick: exit }] });
    }, delay);
  }
  function again() { sfx.shuffle(); deal(1 - G.first, G.wins); begin(); }
  function restart() {
    if (G.done) return again();
    modal({ owner: root, title: 'Start again?', body: 'This game is dropped, and nobody scores.', buttons: [
      { label: 'New game', kind: 'btn--tomato', onClick: () => { sfx.shuffle(); deal(G.first, G.wins); begin(); } }, { label: 'Keep going', dismiss: true }] });
  }

  try { if (G) replay(engine, G, G.moves); } catch { G = null; } // from an older version of the game
  if (!G) deal(0); else if (G.done) deal(1 - G.first, G.wins);
  begin();
  return () => { closed = true; stop(); };
}
