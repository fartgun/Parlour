import { h, topBar, actionBtn, modal, confetti, toast, playBar, setPlayBtn, hintsLeft, paintHint, noHintsLeft, paintUndoRedo } from '../../core/ui.js';
import { icon } from '../../core/icons.js';
import { sfx, haptic } from '../../core/audio.js';
import { store, isScoped, fmtTime, everySecond } from '../../core/store.js';
import { setting } from '../../core/settings.js';
import { recordWin, recordLoss, streakStrip, streakWarning, streakLine } from '../../core/stats.js';
import { cardHTML, suitOf, rankOf, snap, placeCard } from '../solitaire/cards.js';
import { sheetExtras } from '../../core/game-options.js';
import { facesFor, buildFrames, openingPiles, COLS, MAX, listReplays, addReplay } from './replay.js';
import { bestLine, keyOf, isDead } from './hint.js';
import { wonOpening } from './won-deals.js';
import { tableOf } from './solver.js';
import { askRescue } from './rescue.js';
import { logGame } from './log.js';

// Spider: 104 cards (two decks' worth). Each physical card k has a face
// (0..51) that depends on difficulty: 1 suit = all spades, 2 = spades and
// hearts, 3 adds diamonds, 4 = the full set twice.
const LEVELS = { 1: 'Easy', 2: 'Medium', 3: 'Tricky', 4: 'Hard' };
// hints per deal (null = unlimited)
const HINTS = { 1: null, 2: 10, 3: 7, 4: 5 };
// replay speeds: [label, milliseconds per move]
const SPEEDS = [['1x', 700], ['2x', 350], ['4x', 160]];
// smallest gap between fanned face-up cards, as a share of card height: just
// enough to show the rank and suit
const MIN_UP = 0.36;

function newState(suits, piles = openingPiles()) {
  const faces = facesFor(suits);
  const up = Array(104).fill(false);
  COLS.forEach(k => up[piles[k][piles[k].length - 1]] = true);
  // the opening layout and the move log become the replay once it's won
  const start = JSON.parse(JSON.stringify(piles));
  return { suits, faces, piles, up, moves: 0, time: 0, started: false, won: false, hintsUsed: 0, start, log: [], logRedo: [] };
}

// `race` turns this into the weekly race (see src/race-screen.js): a fixed
// deal that can only be restarted, with hooks for its strip and win card.
export function mount(root, { exit, race = null }) {
  // a daily or a race has one deal for everybody, whatever the settings say
  const fixedDeal = !!race || isScoped();
  const freshState = (suits) => (race ? newState(race.suits, race.opening())
    : !fixedDeal && setting('spiderWinnable') ? { ...newState(suits, wonOpening(suits)), wonBefore: true } : newState(suits));
  let S = store.get('save.spider') || freshState(store.get('spider.suits', 1));
  // undo history is saved with the game, so leaving and coming back keeps it
  let history = (store.get('save.spider') && store.get('save.spider.undo')) || [];
  let future = (store.get('save.spider') && store.get('save.spider.redo')) || [];
  let tick = null;
  // the replay being watched, if any (see watch() below)
  let R = null, speedIdx = 0;

  const levelSeg = h('div', { class: 'seg' }, ...Object.entries(LEVELS).map(([n, label]) =>
    h('button', { 'data-suits': n, onclick: () => pickLevel(+n) }, h('span', {}, label), h('small', { class: 'seg-sub' }, n === '1' ? '1 suit' : n + ' suits'))));
  const play = playBar([
    { id: 'hint', icon: 'bulb', label: 'Hint', onClick: () => hint() },
    // not in a daily or a race: friends' times should be their own work
    ...(fixedDeal ? [] : [{ id: 'rescue', icon: 'buoy', label: 'Rescue', onClick: () => rescue() }]),
    { id: 'undo', icon: 'undo', label: 'Undo', onClick: () => undo() },
    { id: 'redo', icon: 'redo', label: 'Redo', onClick: () => redo() },
  ]);
  const { bar, stats } = topBar({
    title: 'Spider', onBack: exit, game: 'spider',
    actions: [actionBtn('redeal', race ? 'Restart this deal' : 'New game', () => confirmNew())],
  });
  const strip = streakStrip('spider');
  bar.append(strip.el);
  const board = h('div', { class: 'sol-board compact' });
  const watchBar = playBar([
    { id: 'back', icon: 'stepBack', label: 'Back', onClick: () => stepBack() },
    { id: 'play', icon: 'play', label: 'Play', onClick: () => playPause() },
    { id: 'step', icon: 'stepFwd', label: 'Step', onClick: () => { pause(); stepFwd(); } },
    { id: 'speed', icon: 'gauge', label: SPEEDS[0][0], onClick: () => changeSpeed() },
    { id: 'done', icon: 'close', label: 'Done', onClick: () => { sfx.tap(); stopWatching(); } },
  ]);
  // only in the page while a replay is on
  watchBar.el.classList.add('watch-bar'); watchBar.el.setAttribute('aria-label', 'Replay controls');
  const foot = h('div', { class: 'sol-foot game-foot' }, levelSeg, play.el);
  root.append(bar, board, foot);

  const slots = {};
  const slot = (key, cls = '') => { const el = h('div', { class: 'sol-slot ' + cls }); board.append(el); slots[key] = el; return el; };
  COLS.forEach(k => slot(k));
  slot('s', 'sol-slot--stock spider-stock-slot');
  slot('done', 'spider-done-slot');
  slots.s.addEventListener('pointerdown', (e) => { e.preventDefault(); deal(); });

  const face = (k) => S.faces[k];
  const cardEls = [];
  function buildCards() {
    cardEls.forEach(el => el.remove()); cardEls.length = 0;
    for (let k = 0; k < 104; k++) {
      const el = h('div', { class: 'card', 'data-id': k, html: cardHTML(face(k)) });
      el.addEventListener('pointerdown', (e) => onDown(e, k));
      board.append(el); cardEls.push(el);
    }
  }

  // ---------- rules ----------
  const top = (key) => { const p = S.piles[key]; return p[p.length - 1]; };
  const whereIs = (k) => { for (const key in S.piles) { const i = S.piles[key].indexOf(k); if (i >= 0) return [key, i]; } };
  const save = () => {
    if (R) return; // a replay on screen is never saved over the real game
    store.set('save.spider', S.won ? null : S);
    store.set('save.spider.undo', S.won ? null : history.slice(-150));
    store.set('save.spider.redo', S.won ? null : future.slice(-150));
  };
  const state = () => JSON.stringify({ piles: S.piles, up: S.up, moves: S.moves });
  // a new move starts a new future, so redo only replays what was undone
  const snapshot = () => { history.push(state()); if (history.length > 300) history.shift(); future = []; if (S.log) S.logRedo = []; };
  // the log keeps one entry per move, so undo and redo can trim and restore it
  // by the move count (saves from before replays have no log and skip this)
  const logMove = (act) => { if (S.log) S.log.push(act); };

  // a run can be lifted if every card below idx continues it in one suit
  function runOK(key, idx) {
    const p = S.piles[key];
    if (!S.up[p[idx]]) return false;
    for (let i = idx; i < p.length - 1; i++) {
      const a = face(p[i]), b = face(p[i + 1]);
      if (suitOf(a) !== suitOf(b) || rankOf(a) !== rankOf(b) + 1) return false;
    }
    return true;
  }
  function canDrop(k, to) {
    const t = top(to);
    return t == null || rankOf(face(t)) === rankOf(face(k)) + 1;
  }

  function startClock() {
    if (S.started || S.won) return;
    S.started = true;
    tick = everySecond(() => { S.time++; paintStats(); if (S.time % 5 === 0) save(); });
  }

  function move(from, idx, to) {
    // still on the hint's line? then the next hint carries on from here,
    // unless this turns a card over: that's worth thinking again
    const reveals = idx > 0 && !S.up[S.piles[from][idx - 1]];
    // (a rescue's line knows what's coming, so it carries on)
    if ((!reveals || plan.sure) && sameMove(plan[0], from, idx, to)) plan.shift(); else plan = [];
    snapshot(); startClock();
    logMove(`${COLS.indexOf(from)},${idx},${COLS.indexOf(to)}`);
    const moving = S.piles[from].splice(idx);
    S.piles[to].push(...moving);
    S.moves++;
    sfx.place(); haptic(6);
    flipTop(from);
    layout();
    checkComplete(to);
    afterMove();
  }
  function flipTop(key) {
    const t = top(key);
    if (t != null && !S.up[t]) { S.up[t] = true; setTimeout(() => sfx.flip(), 90); }
  }

  // King down to Ace in one suit at the end of a column gets cleared
  function checkComplete(key) {
    const p = S.piles[key];
    if (p.length < 13) return;
    const start = p.length - 13;
    if (rankOf(face(p[start])) !== 13 || !runOK(key, start)) return;
    const set = p.splice(start);
    S.piles.done.push(...set.slice().reverse()); // King ends up face-up on the pile
    flipTop(key);
    flyHome(set.slice().reverse());
    haptic(30);
    layout();
  }
  // fly a finished set home Ace first, chiming up the scale (call before layout)
  function flyHome(cards) {
    cards.forEach((k, i) => {
      cardEls[k].style.transitionDelay = i * 45 + 'ms';
      setTimeout(() => sfx.score(Math.floor(i / 1.3)), i * 45);
    });
    setTimeout(() => cards.forEach(k => cardEls[k].style.transitionDelay = ''), cards.length * 45 + 300);
  }

  function deal() {
    if (S.won) return;
    if (!S.piles.s.length) { sfx.nope(); return; }
    // the classic rule is a setting; by default you can deal onto empty columns
    if (setting('spiderStrictDeal') && COLS.some(k => !S.piles[k].length)) {
      sfx.nope(); haptic(4); toast('Fill every column before dealing');
      COLS.filter(k => !S.piles[k].length).forEach(k => flash(slots[k]));
      return;
    }
    if (plan[0]?.deal) plan.shift(); else plan = [];
    snapshot(); startClock(); logMove('d');
    const dealt = [];
    COLS.forEach(k => { const c = S.piles.s.pop(); S.up[c] = true; S.piles[k].push(c); dealt.push(c); });
    S.moves++;
    dealt.forEach((c, i) => { cardEls[c].style.transitionDelay = i * 40 + 'ms'; setTimeout(() => sfx.deal(), i * 40); });
    layout();
    setTimeout(() => { dealt.forEach(c => cardEls[c].style.transitionDelay = ''); COLS.forEach(checkComplete); afterMove(); }, 10 * 40 + 280);
  }

  function undo() { goBack(1); }
  function goBack(n) {
    if (!history.length || S.won) return;
    for (; n > 0 && history.length; n--) {
      future.push(state());
      Object.assign(S, JSON.parse(history.pop()));
      if (S.log) (S.logRedo ||= []).push(S.log.splice(S.moves));
    }
    lastHint = null; plan = []; toldStuck = false;
    sfx.undo(); layout(); paintStats(); save();
  }
  function redo() {
    if (!future.length || S.won) return;
    history.push(state());
    Object.assign(S, JSON.parse(future.pop()));
    if (S.log && S.logRedo?.length) S.log.push(...S.logRedo.pop());
    lastHint = null; plan = [];
    sfx.redo(); layout(); paintStats(); save();
    // a redone move can finish the game, or a set that was undone mid-flight
    COLS.forEach(checkComplete);
    afterMove();
  }

  function afterMove() {
    paintStats(); save();
    if (S.piles.done.length === 104) win(); else checkStuck();
  }

  function win() {
    if (S.won) return;
    clearInterval(tick); S.won = true; save();
    if (!fixedDeal && !S.rec) logGame(S, true);
    const { rec, isBestTime, isFewest } = recordWin('spider', S.suits, S, { time: S.time, fewest: S.moves });
    save();
    const kept = S.start && S.log ? addReplay({ suits: S.suits, time: S.time, moves: S.moves, start: S.start, log: S.log }) : null;
    const raced = race?.onWin(S);
    setTimeout(() => { sfx.win(); confetti(); haptic(40); }, 500);
    if (raced) return setTimeout(() => modal({ owner: root, stamp: raced.stamp, title: 'Web spun.',
      body: h('div', {}, h('p', { class: 'mono' }, `${fmtTime(S.time)} · ${S.moves} moves`), h('p', {}, raced.line)),
      buttons: [{ label: 'Standings', kind: 'btn--teal', onClick: exit }, kept ? { label: 'Watch replay', onClick: () => watch(kept) } : null].filter(Boolean),
    }), 1400);
    setTimeout(() => modal({ owner: root,
      stamp: isBestTime || isFewest ? 'New best' : 'Cleared', title: 'Web spun.',
      body: h('div', {}, h('p', { class: 'mono' }, `${fmtTime(S.time)} · ${S.moves} move${S.moves === 1 ? '' : 's'}`),
        h('p', {}, `Best on ${LEVELS[S.suits]}: ${fmtTime(rec.bestTime)} · ${rec.fewest} moves`), h('p', { class: 'mono' }, streakLine(rec))),
      buttons: [{ label: 'Deal again', kind: 'btn--teal', deal: true, onClick: () => newGame() },
        kept ? { label: 'Watch replay', onClick: () => watch(kept) } : null,
        { label: 'Menu', onClick: exit }].filter(Boolean),
    }), 1400);
  }

  function newGame(suits = S.suits) {
    clearInterval(tick);
    const old = S;
    if (S.started && !S.won && !race) {
      if (!fixedDeal && !S.rec) logGame(S, false);
      recordLoss('spider', S.suits, S);
    }
    S = freshState(suits);
    // a restarted race keeps its clock and the hints already spent
    if (race && !old.won) { S.time = old.time; S.hintsUsed = old.hintsUsed; }
    history = []; future = []; lastHint = null; plan = []; toldStuck = false;
    store.set('spider.suits', suits);
    buildCards(); save(); paintStats(); paintLevel(); strip.paint(S.suits);
    dealAnimation();
  }
  // The same deal from the top. Nothing is won or lost by it: it's every undo
  // at once, so the clock and the hints already spent carry on.
  function startAgain() {
    const { time, hintsUsed, suits, start, rec, wonBefore } = S;
    clearInterval(tick);
    S = { ...newState(suits, JSON.parse(JSON.stringify(start))), time, hintsUsed, wonBefore, ...(rec && { rec }) };
    history = []; future = []; lastHint = null; plan = []; toldStuck = false;
    buildCards(); save(); paintStats();
    dealAnimation(); startClock();
  }
  function confirmNew() {
    if (R) stopWatching();
    if (!S.started || S.won) return newGame();
    if (race) return modal({ owner: root, title: 'Restart this deal?', body: 'Same deal, back to the start. Your clock keeps running, and hints you’ve used stay used.', buttons: [
      { label: 'Restart', kind: 'btn--tomato', onClick: () => newGame() }, { label: 'Keep going', dismiss: true }] });
    modal({ owner: root, title: 'New deal?', body: 'This game will be thrown away.' + streakWarning('spider', S.suits), buttons: [
      { label: 'Deal', kind: 'btn--tomato', onClick: () => newGame() },
      S.start ? { label: 'Same deal again', onClick: () => startAgain() } : null,
      { label: 'Keep playing', dismiss: true }].filter(Boolean) });
  }
  function pickLevel(n) {
    sfx.tap();
    if (n === S.suits) return;
    if (!S.started || S.won) return newGame(n);
    modal({ owner: root, title: `Switch to ${LEVELS[n]}?`, body: 'Changing difficulty starts a new deal.' + streakWarning('spider', S.suits), buttons: [
      { label: 'Switch', kind: 'btn--tomato', onClick: () => newGame(n) }, { label: 'Cancel', dismiss: true }] });
  }

  // ---------- hints ----------
  // hint.js looks several moves ahead. The rest of its line is kept, so
  // following one hint leads into the next instead of changing its mind.
  let plan = [];
  function nextMove() {
    if (!plan.length) {
      // never go back to a position already played (stops hint ping-pong)
      const seen = new Set(history.map(x => keyOf({ ...JSON.parse(x), faces: S.faces })));
      plan = bestLine(S, seen);
    }
    return plan[0];
  }
  const sameMove = (m, from, idx, to) => m && m.from === from && m.idx === idx && m.to === to;
  let lastHint = null;
  function hint() {
    if (S.won) return;
    const left = hintsLeft(HINTS[S.suits], S.hintsUsed);
    if (!left) return noHintsLeft(LEVELS[S.suits]);
    let m = nextMove();
    // a rescue's line says when to deal, too
    if (m?.deal) { lastHint = null; spendHint(); flash(slots.s); pulseEl(cardEls[top('s')]); toast('Deal from the stock'); return; }
    const empties = COLS.filter(k => !S.piles[k].length);
    // with the classic rule on, don't open up more columns than there are now
    if (m && setting('spiderStrictDeal') && S.piles.s.length && empties.length && m.idx === 0) { m = null; plan = []; }
    if (!m && empties.length && S.piles.s.length && setting('spiderStrictDeal')) {
      // dealing needs every column filled, so point at a card to move down
      const from = COLS.filter(k => S.piles[k].length > 1).sort((a, b) => S.piles[b].length - S.piles[a].length)[0];
      if (from) { m = { from, idx: S.piles[from].length - 1, to: empties[0] }; toast('Fill the empty column, then deal'); }
    }
    lastHint = m && { ...m, card: S.piles[m.from][m.idx] };
    if (!m) {
      if (S.piles.s.length) { flash(slots.s); pulseEl(cardEls[top('s')]); toast('Deal from the stock'); }
      else { sfx.nope(); toast('No moves left. Try undo.'); return; }
      spendHint();
      return;
    }
    spendHint();
    S.piles[m.from].slice(m.idx).forEach(k => pulseEl(cardEls[k]));
    const t = top(m.to);
    setTimeout(() => t != null ? pulseEl(cardEls[t]) : flash(slots[m.to]), 250);
  }
  // only a hint that shows something counts against the limit
  function spendHint() { S.hintsUsed = (S.hintsUsed || 0) + 1; sfx.hint(); paintStats(); save(); }
  function pulseEl(el) { if (!el) return; el.classList.remove('hint'); void el.offsetWidth; el.classList.add('hint'); }
  function flash(el) { el.classList.remove('flash'); void el.offsetWidth; el.classList.add('flash'); }

  // ---------- stuck, and rescue ----------
  // Say so once when nothing on the table can go anywhere useful any more.
  let toldStuck = false, stuckTimer = null;
  function checkStuck() {
    clearTimeout(stuckTimer);
    if (S.piles.s.length || toldStuck || S.won) return;
    stuckTimer = setTimeout(() => {
      if (R || S.won || S.piles.s.length || drag || !root.isConnected || !isDead(S)) return;
      toldStuck = true; sfx.nope(); haptic(20);
      modal({ owner: root, title: 'Stuck fast.', body: 'No move from here can turn a card or finish a set.', buttons: [
        fixedDeal ? { label: 'Undo a move', kind: 'btn--teal', onClick: () => undo() } : { label: 'Rescue', kind: 'btn--teal', onClick: () => rescue() },
        { label: 'Look around', dismiss: true }] });
    }, 700);
  }

  // Can this still be won? If no way is found, look back through the moves
  // for the last point where one was, and offer to go back there. The hints
  // then follow the way that was found.
  let asking = null;
  function rescue() {
    if (S.won || R || asking) return;
    sfx.tap();
    const game = S, moves = S.moves;
    const past = history.map(x => JSON.parse(x));
    const tables = [S, ...past.reverse()].map(x => tableOf({ piles: x.piles, up: x.up, faces: S.faces }));
    const note = h('p', {}, 'Trying to win from here…');
    const close = modal({ owner: root, title: 'Looking for a way out', body: note, buttons: [{ label: 'Stop', dismiss: true, onClick: () => { asking?.stop(); asking = null; } }] });
    const job = asking = askRescue(tables, setting('spiderStrictDeal'), (step, steps) => { note.textContent = `No way found from here. Looking back through your moves, ${step} of ${steps}…`; });
    job.result.then((answer) => {
      if (asking !== job) return;
      asking = null; close();
      if (S !== game || S.moves !== moves || !root.isConnected) return;
      showAnswer(answer);
    }).catch(() => { if (asking !== job) return; asking = null; close(); sfx.nope(); toast('Rescue can’t run on this browser'); });
  }
  function follow(log) {
    plan = log.map(act => { if (act === 'd') return { deal: true }; const [f, idx, t] = act.split(',').map(Number); return { from: COLS[f], idx, to: COLS[t] }; });
    plan.sure = true; // it was worked out with every card known
    lastHint = null;
  }
  function showAnswer(answer) {
    const again = S.start ? { label: 'Same deal again', onClick: () => startAgain() } : null;
    if (!answer) return modal({ owner: root, title: 'No way found.', body: S.wonBefore ? 'Not from here, or from any move you can undo to. But this deal has been won from the start, so it can be done.' : 'Not from here, or from any move you can undo to. That isn’t proof there’s no way, but it’s a hard road.', buttons: [
      again && { ...again, kind: 'btn--teal' }, { label: 'New deal', onClick: () => confirmNew() }, { label: 'Keep playing', dismiss: true }].filter(Boolean) });
    const { back, log } = answer, n = `${back} move${back === 1 ? '' : 's'}`;
    if (!back) { follow(log); sfx.score(6); return modal({ owner: root, title: 'Still winnable.', body: 'There’s a way to clear this table from here. Hints will follow it until you go your own way.', buttons: [{ label: 'Keep playing', kind: 'btn--teal', dismiss: true }] }); }
    modal({ owner: root, title: `Go back ${n}?`, body: 'No way to win was found from here, but there was one then. Hints will follow it, and Redo brings your moves back.', buttons: [
      { label: 'Go back', kind: 'btn--teal', onClick: () => { goBack(back); follow(log); } }, { label: 'Stay here', dismiss: true }] });
  }

  // ---------- layout ----------
  let L = {};
  function measure() {
    const W = board.clientWidth, H = board.clientHeight;
    const pad = Math.max(6, W * 0.015), gap = Math.max(3, W * 0.009);
    // shrink cards when the tallest column wouldn't fit with readable ranks
    const rows = Math.max(...COLS.map(k => { const p = S.piles[k], d = p.filter(c => !S.up[c]).length; return 0.06 * d + MIN_UP * Math.max(0, p.length - d - 1); }));
    const w = Math.floor(Math.min((W - pad * 2 - gap * 9) / 10, 100, H / 5.2, (H - pad * 2 - gap * 2.5) / (1.42 * (2 + rows))));
    const ch = Math.round(w * 1.42);
    const left = (W - (w * 10 + gap * 9)) / 2;
    L = { W, H, w, ch, pad, gap, col: (i) => left + i * (w + gap), topY: pad, tabY: pad + ch + gap * 2.5 };
    board.style.setProperty('--cw', w + 'px');
    board.style.setProperty('--ch', ch + 'px');
  }
  let P = {};
  function positions() {
    const pos = {}, { w, ch, col, topY, tabY, H, pad } = L;
    // stock: one card back per remaining deal, fanned left from the right edge
    const sp = S.piles.s;
    const stockX = (i) => col(9) - Math.floor(i / 10) * w * 0.22;
    sp.forEach((k, i) => pos[k] = { x: stockX(i), y: topY, z: i });
    // completed sets stack at the left, overlapping
    S.piles.done.forEach((k, i) => pos[k] = { x: col(0) + Math.floor(i / 13) * w * 0.3, y: topY, z: i });
    COLS.forEach((key, c) => {
      const p = S.piles[key];
      const downs = p.filter(k => !S.up[k]).length, ups = p.length - downs;
      // spread out while there's room: taller strips are easier to tap
      let dOff = ch * 0.12, uOff = ch * 0.58;
      const avail = H - tabY - pad - ch;
      if (downs * dOff + Math.max(0, ups - 1) * uOff > avail) {
        dOff = Math.max(ch * 0.06, Math.min(dOff, (avail - Math.max(0, ups - 1) * ch * 0.42) / Math.max(1, downs)));
        if (ups > 1) uOff = Math.max(ch * MIN_UP, (avail - downs * dOff) / (ups - 1));
      }
      let y = tabY;
      p.forEach((k, i) => { pos[k] = { x: col(c), y, z: i }; y += S.up[k] ? uOff : dOff; });
    });
    return pos;
  }
  function layout() {
    measure();
    P = positions();
    // face-up cards above a column's movable run are dimmed, like a felt table's shadow
    const movable = {};
    COLS.forEach(key => { let i = S.piles[key].length - 1; while (i > 0 && runOK(key, i - 1)) i--; movable[key] = i; });
    for (let k = 0; k < 104; k++) {
      const el = cardEls[k], p = P[k];
      const [key] = whereIs(k);
      placeCard(el, p.x, p.y, (key === 's' ? 300 : key === 'done' ? 5 : 20) + p.z);
      el.classList.toggle('locked', COLS.includes(key) && S.up[k] && p.z < movable[key]);
      el.classList.toggle('up', S.up[k]);
    }
    COLS.forEach((k, i) => slots[k].style.transform = `translate(${snap(L.col(i))}px, ${snap(L.tabY)}px)`);
    slots.s.style.transform = `translate(${snap(L.col(9))}px, ${snap(L.topY)}px)`;
    slots.done.style.transform = `translate(${snap(L.col(0))}px, ${snap(L.topY)}px)`;
    slots.s.classList.toggle('is-empty', !S.piles.s.length);
  }
  function dealAnimation() {
    board.classList.add('no-anim'); measure();
    for (let k = 0; k < 104; k++) { cardEls[k].style.transform = `translate(${L.col(9)}px, ${L.topY}px)`; cardEls[k].dataset.t = ''; cardEls[k].classList.remove('up'); }
    void board.offsetWidth; board.classList.remove('no-anim');
    const order = [];
    for (let r = 0; r < 6; r++) COLS.forEach(key => { const c = S.piles[key][r]; if (c != null) order.push(c); });
    order.forEach((k, i) => cardEls[k].style.transitionDelay = i * 18 + 'ms');
    sfx.shuffle();
    order.forEach((_, i) => i % 4 === 0 && setTimeout(() => sfx.deal(), i * 18));
    layout();
    setTimeout(() => cardEls.forEach(el => el.style.transitionDelay = ''), order.length * 18 + 400);
  }

  function paintStats() {
    if (R) return paintWatch();
    stats.innerHTML = `<span><b>time</b>${fmtTime(S.time)}</span><span><b>moves</b>${S.moves}</span><span><b>deals</b>${S.piles.s.length / 10}</span>`;
    paintUndoRedo(play.btns, history.length && !S.won, future.length && !S.won);
    if (play.btns.rescue) play.btns.rescue.disabled = !S.moves || S.won;
    paintHint(play.btns.hint, hintsLeft(HINTS[S.suits], S.hintsUsed));
    race?.onPaint(S);
  }
  function paintLevel() { [...levelSeg.children].forEach(b => b.setAttribute('aria-pressed', +b.dataset.suits === S.suits)); }

  // ---------- input ----------
  let drag = null;
  function onDown(e, k) {
    if (e.button > 0 || S.won || R) return;
    const [key, idx] = whereIs(k);
    if (key === 's') { e.preventDefault(); deal(); return; }
    if (key === 'done') return;
    e.preventDefault();
    if (!runOK(key, idx)) { if (S.up[k]) { sfx.nope(); shake(k); } return; }
    drag = { key, idx, ids: S.piles[key].slice(idx), sx: e.clientX, sy: e.clientY, moved: false, pid: e.pointerId, el: cardEls[k] };
    const el = cardEls[k];
    el.setPointerCapture(e.pointerId);
    el.addEventListener('pointermove', onMove); el.addEventListener('pointerup', onUp); el.addEventListener('pointercancel', onUp);
  }
  function onMove(e) {
    if (!drag || e.pointerId !== drag.pid) return;
    const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
    if (!drag.moved && Math.hypot(dx, dy) < 7) return;
    if (!drag.moved) { drag.moved = true; sfx.pick(); haptic(6); drag.ids.forEach((k, i) => { cardEls[k].classList.add('dragging'); cardEls[k].style.zIndex = 900 + i; }); }
    drag.dx = dx; drag.dy = dy;
    drag.ids.forEach(k => { const p = P[k]; cardEls[k].style.transform = `translate(${p.x + dx}px, ${p.y + dy}px) rotate(${Math.max(-4, Math.min(4, dx / 40))}deg)`; cardEls[k].dataset.t = ''; });
  }
  function onUp(e) {
    if (!drag || e.pointerId !== drag.pid) return;
    const el = drag.el;
    el.removeEventListener('pointermove', onMove); el.removeEventListener('pointerup', onUp); el.removeEventListener('pointercancel', onUp);
    const d = drag; drag = null;
    d.ids.forEach(k => cardEls[k].classList.remove('dragging'));
    if (!d.moved) return tapMove(d.key, d.idx);
    const p0 = P[d.ids[0]], cx = p0.x + d.dx, cy = p0.y + d.dy;
    let best = null, bestA = 0;
    for (const to of COLS) {
      if (to === d.key || !canDrop(d.ids[0], to)) continue;
      const t = top(to);
      const tx = L.col(+to.slice(1)), ty = t != null ? P[t].y : L.tabY;
      const ox = Math.max(0, Math.min(cx + L.w, tx + L.w) - Math.max(cx, tx));
      const oy = Math.max(0, Math.min(cy + L.ch, ty + L.ch) - Math.max(cy, ty));
      if (ox * oy > bestA) { bestA = ox * oy; best = to; }
    }
    if (best) move(d.key, d.idx, best);
    else { layout(); if (Math.hypot(d.dx, d.dy) > 30) sfx.nope(); }
  }
  function tapMove(key, idx) {
    const k = S.piles[key][idx];
    // follow the hint's choice for this run when it was just shown
    if (lastHint && lastHint.card === k && lastHint.from === key && lastHint.idx === idx && canDrop(k, lastHint.to)) return move(key, idx, lastHint.to);
    const to = tapTarget(key, idx);
    if (to) return move(key, idx, to);
    sfx.nope(); haptic(4); shake(k);
  }
  // where a tapped run goes, best first:
  //   1. onto the next rank in its own suit (the longest same-suit run wins)
  //   2. onto the next rank in another suit
  //   3. into an empty column, and never a whole column into an empty one
  // Ties go to the nearest column, so the card doesn't fly across the table.
  function tapTarget(key, idx) {
    const k = S.piles[key][idx];
    // length of the same-suit run sitting at the bottom of a column
    const runUp = (to) => { const q = S.piles[to]; let n = 1; for (let i = q.length - 1; i > 0 && S.up[q[i - 1]] && suitOf(face(q[i - 1])) === suitOf(face(q[i])) && rankOf(face(q[i - 1])) === rankOf(face(q[i])) + 1; i--) n++; return n; };
    const dist = (to) => Math.abs(COLS.indexOf(to) - COLS.indexOf(key));
    const options = COLS.filter(to => to !== key && canDrop(k, to));
    const filled = options.filter(to => top(to) != null);
    const same = filled.filter(to => suitOf(face(top(to))) === suitOf(face(k))).sort((a, b) => runUp(b) - runUp(a) || dist(a) - dist(b));
    const off = filled.filter(to => suitOf(face(top(to))) !== suitOf(face(k))).sort((a, b) => dist(a) - dist(b));
    const empty = idx > 0 ? options.filter(to => top(to) == null).sort((a, b) => dist(a) - dist(b)) : [];
    return same[0] || off[0] || empty[0] || null;
  }
  function shake(k) { const el = cardEls[k]; el.classList.remove('shake'); void el.offsetWidth; el.classList.add('shake'); }

  // ---------- replays ----------
  // Watching swaps the live game out for the replay's deal and puts playback
  // controls in the thumb bar; Done swaps the game back exactly as it was.
  const clonePiles = (piles) => Object.fromEntries(Object.entries(piles).map(([k, v]) => [k, v.slice()]));
  function watch(rep) {
    let frames;
    try { frames = buildFrames(rep); } catch { sfx.nope(); toast('This replay can’t be played'); return; }
    if (R) { pause(); S = R.live; }
    else { clearInterval(tick); save(); }
    drag = null; lastHint = null; plan = []; clearTimeout(stuckTimer);
    R = { rep, frames, i: 0, live: S, timer: null };
    S = { suits: rep.suits, faces: facesFor(rep.suits), piles: clonePiles(frames[0].piles), up: frames[0].up.slice(), moves: 0, time: rep.time, won: true, started: false };
    root.classList.add('is-replay'); foot.append(watchBar.el);
    buildCards(); paintStats();
    requestAnimationFrame(() => { dealAnimation(); setTimeout(() => { if (R && R.rep === rep && !R.timer && R.i === 0) playPause(); }, 1100); });
  }
  function stopWatching() {
    if (!R) return;
    pause();
    S = R.live; R = null;
    root.classList.remove('is-replay'); watchBar.el.remove();
    buildCards();
    board.classList.add('no-anim'); layout(); requestAnimationFrame(() => board.classList.remove('no-anim'));
    paintStats(); paintLevel();
    if (S.started && !S.won) { S.started = false; startClock(); }
  }
  function showFrame(i, dir) {
    const f = R.frames[i], before = S.piles.done.length;
    S.piles = clonePiles(f.piles); S.up = f.up.slice(); S.moves = i; R.i = i;
    if (dir > 0) {
      f.act === 'd' ? sfx.deal() : sfx.place();
      haptic(4);
      if (S.piles.done.length > before) flyHome(S.piles.done.slice(before));
    } else if (dir < 0) sfx.undo();
    layout(); paintStats();
  }
  const lastFrame = () => R.frames.length - 1;
  function stepFwd() {
    if (!R) return;
    if (R.i >= lastFrame()) { pause(); sfx.nope(); return; }
    showFrame(R.i + 1, 1);
    if (R.i === lastFrame()) { pause(); setTimeout(() => { if (!R) return; sfx.win(); confetti(40); haptic(30); }, 700); }
  }
  function stepBack() { if (!R) return; pause(); if (R.i > 0) showFrame(R.i - 1, -1); else sfx.nope(); }
  function playPause() {
    if (!R) return;
    if (R.timer) { pause(); sfx.tap(); return; }
    if (R.i >= lastFrame()) showFrame(0, 0);
    R.timer = setInterval(stepFwd, SPEEDS[speedIdx][1]);
    sfx.tap(); paintWatch();
  }
  function pause() { if (R?.timer) { clearInterval(R.timer); R.timer = null; paintWatch(); } }
  function changeSpeed() {
    speedIdx = (speedIdx + 1) % SPEEDS.length; sfx.tap();
    if (R?.timer) { clearInterval(R.timer); R.timer = setInterval(stepFwd, SPEEDS[speedIdx][1]); }
    paintWatch();
  }
  function paintWatch() {
    if (!R) return;
    stats.innerHTML = `<span><b>replay</b>${R.i}/${lastFrame()}</span><span><b>${LEVELS[R.rep.suits].toLowerCase()}</b>${fmtTime(R.rep.time)}</span>`;
    setPlayBtn(watchBar.btns.play, R.timer ? { icon: 'pause', label: 'Pause' } : { icon: 'play', label: 'Play' });
    setPlayBtn(watchBar.btns.speed, { label: SPEEDS[speedIdx][0] });
    watchBar.btns.back.disabled = R.i === 0;
    watchBar.btns.step.disabled = R.i >= lastFrame();
  }
  // the options sheet lists the kept replays
  sheetExtras.spider = (close) => {
    const list = listReplays();
    const when = (iso) => new Date(iso).toLocaleDateString(undefined, { day: 'numeric', month: 'short' });
    return [
      h('p', { class: 'set-head mono' }, 'Replays'),
      list.length ? h('div', { class: 'replay-list' }, ...list.map(r => h('button', { class: 'btn replay-row', onclick: () => { sfx.tap(); close(); watch(r); } },
        h('span', { class: 'replay-ico', html: icon.play }),
        h('span', { class: 'replay-name' }, h('strong', {}, `${LEVELS[r.suits]} · ${r.suits} suit${r.suits === 1 ? '' : 's'}`),
          h('span', { class: 'mono' }, `${fmtTime(r.time)} · ${r.moves} moves · ${when(r.at)}`)))))
        : h('p', { class: 'sheet-none' }, `Win a deal and it’s kept here to watch back, move by move. The last ${MAX} wins are kept.`),
    ];
  };

  // ---------- go ----------
  let seen = false; // first callback fires on observe(); the deal handles that one
  const ro = new ResizeObserver(() => { if (!seen) { seen = true; return; } board.classList.add('no-anim'); measure(); layout(); requestAnimationFrame(() => board.classList.remove('no-anim')); });
  buildCards(); paintLevel(); paintStats(); strip.paint(S.suits);
  ro.observe(board);
  const fresh = !store.get('save.spider');
  requestAnimationFrame(() => {
    measure();
    if (fresh) { save(); dealAnimation(); }
    else { board.classList.add('no-anim'); layout(); requestAnimationFrame(() => board.classList.remove('no-anim')); if (S.started) { S.started = false; startClock(); } }
  });
  return () => {
    if (R) { pause(); S = R.live; R = null; root.classList.remove('is-replay'); }
    if (sheetExtras.spider) delete sheetExtras.spider;
    asking?.stop(); clearTimeout(stuckTimer);
    clearInterval(tick); ro.disconnect(); strip.dispose(); save();
  };
}
