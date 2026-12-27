// The parts every newer game shares: top bar, level switch, thumb bar, clock,
// saving, undo history, and the "throw this game away?" prompts. A game keeps
// its whole state in one plain object with these fields, and the shell looks
// after them: level, state ('ready' | 'playing' | 'won' | 'lost'), time,
// hintsUsed, undosUsed.
import { h, topBar, actionBtn, modal, confetti, playBar, hintsLeft, paintHint, noHintsLeft, paintUndoRedo, setPlayBtn, toast } from './ui.js';
import { sfx, haptic } from './audio.js';
import { canVersus } from './match.js';
import { friendSheet } from './match-sheet.js';
import { isScoped, store, fmtTime, everySecond } from './store.js';
import { introFor } from './intro.js';
import { recordWin, recordLoss, streakStrip, streakWarning, streakLine } from './stats.js';

// The saved game if there's a usable one, otherwise a new one.
export function loadGame(id, usable, fresh) {
  const G = store.get('save.' + id);
  return G && usable(G) ? G : fresh(store.get(id + '.level', 'easy'));
}

// o: { id, title, noun, levels, exit, game(), field, fresh(level),
//      onNew()            a new game has just been made: draw it
//      onHint()           use a hint; return false if none was given
//      hints, undos       limits per level (null = unlimited)
//      snap(), restore(s) what undo keeps (leave out for a game without undo)
//      stats()            [[label, value], ...] for the top bar
//      extra              more thumb-bar buttons, placed after Hint
//      pick()             what the new-game button does, for a game with a list to
//                         choose from (otherwise it asks, then deals)
//      intro              [{ art, text }, ...] the first-time picture guide
//      free             nothing to lose: a new game never asks and isn't a loss
//      paused()         true while the clock should stand still
//      vs               set when a friend is playing instead of an animal (see
//                         versus-screen.js): no levels, records, hints, undo,
//                         clock or saving here, and win/lose show that screen's card
//      onPaint() }
// A level marked `casual: true` (two people sharing a phone) is never counted
// in the records. A game listed in core/match.js gets a 2 players button beside
// its levels, which opens a sheet of friends; its casual level is in there too.
const hereOrOnline = () => [h('span', { class: 'is-long' }, 'Here or online'), h('span', { class: 'is-short' }, 'Together')];
export function gameShell(root, o) {
  const KEY = 'save.' + o.id, G = () => o.game(), vs = o.vs;
  const canUndo = !!o.snap && !vs;
  let history = (canUndo && store.get(KEY) && store.get(KEY + '.undo')) || [];
  let future = (canUndo && store.get(KEY) && store.get(KEY + '.redo')) || [];
  let tick = null, closed = false;

  const casual = canVersus(o.id) && Object.keys(o.levels).find(k => o.levels[k].casual);
  const levelSeg = h('div', { class: 'seg' }, ...Object.entries(o.levels).filter(([, v]) => !casual || !v.casual).map(([k, v]) =>
    h('button', { 'data-level': k, onclick: () => pickLevel(k) }, h('span', {}, v.label), v.sub ? h('small', { class: 'seg-sub' }, v.sub) : null)),
    canVersus(o.id) && !vs && !isScoped() ? h('button', { class: 'seg-friend', 'aria-haspopup': 'dialog', onclick: () => { sfx.tap(); friendSheet(o.id, { owner: root, onPhone: casual && (() => pickLevel(casual)) }); } }, h('span', {}, '2 players'), h('small', { class: 'seg-sub' }, ...hereOrOnline())) : null);
  const play = playBar([
    ...(o.onHint && !vs ? [{ id: 'hint', icon: 'bulb', label: 'Hint', onClick: hint }] : []),
    ...(o.extra || []),
    ...(canUndo ? [{ id: 'undo', icon: 'undo', label: 'Undo', onClick: undo }, { id: 'redo', icon: 'redo', label: 'Redo', onClick: redo }] : []),
    ...(vs?.local ? [...(vs.both ? [{ id: 'undo', icon: 'undo', label: 'Undo', onClick: () => vs.undo() }] : []), { id: 'solo', icon: 'close', label: 'Leave', onClick: () => vs.solo() }, { id: 'quit', icon: 'redeal', label: 'New game', onClick: () => { sfx.tap(); vs.quit(); } }]
      : vs ? [{ id: 'sticker', icon: 'sticker', label: 'Sticker', onClick: () => { sfx.tap(); vs.sticker(); } }, { id: 'quit', icon: 'flag', label: 'Give up', onClick: () => { sfx.tap(); vs.quit(); } }] : []),
  ]);
  const noun = o.noun || 'game';
  const { bar, stats } = topBar({ title: o.title, onBack: o.exit, game: o.id, actions: vs ? [] : [actionBtn('redeal', 'New ' + noun, () => (o.pick ? o.pick() : confirmNew()))] });
  const strip = vs ? { el: vs.strip, paint() {}, dispose() {} } : streakStrip(o.id);
  bar.append(strip.el);
  root.append(bar, o.field, h('div', { class: 'sol-foot game-foot' }, vs ? null : levelSeg, play.el));

  const counts = () => !o.levels[G().level].casual;
  const live = () => G().state === 'ready' || G().state === 'playing';
  function save() {
    if (vs) return; // the match itself is the save
    store.set(KEY, live() ? G() : null);
    if (!canUndo) return;
    store.set(KEY + '.undo', live() ? history.slice(-100) : null);
    store.set(KEY + '.redo', live() ? future.slice(-100) : null);
  }
  function paintStats() {
    stats.innerHTML = o.stats().filter(([k]) => !vs || k !== 'time').map(([k, v]) => `<span><b>${k}</b>${v}</span>`).join('');
  }
  function paint() {
    const g = G();
    paintStats();
    [...levelSeg.querySelectorAll('[data-level]')].forEach(b => b.setAttribute('aria-pressed', String(b.dataset.level === g.level)));
    const friend = levelSeg.querySelector('.seg-friend');
    if (friend && casual) { friend.setAttribute('aria-pressed', String(g.level === casual)); friend.lastChild.replaceChildren(...(g.level === casual ? [o.levels[casual].sub] : hereOrOnline())); }
    if (play.btns.hint) {
      paintHint(play.btns.hint, hintsLeft(o.hints[g.level], g.hintsUsed));
      play.btns.hint.disabled = !live();
    }
    if (vs && !vs.local) setPlayBtn(play.btns.quit, live() ? { icon: 'flag', label: 'Give up' } : { icon: 'redeal', label: 'Again' });
    if (canUndo) {
      paintUndoRedo(play.btns, live() && history.length > 0, live() && future.length > 0);
      // the undo button carries its own count where take-backs are limited
      const left = hintsLeft(o.undos?.[g.level], g.undosUsed), u = play.btns.undo;
      let badge = u.querySelector('.play-badge');
      if (!badge) { badge = h('span', { class: 'play-badge mono' }); u.append(badge); }
      badge.hidden = left === Infinity; badge.textContent = left;
      u.classList.toggle('is-out', left === 0);
    }
    o.onPaint?.();
  }

  // the clock starts on the first move
  function start() {
    if (G().state !== 'ready') return;
    G().state = 'playing'; run();
  }
  function run() {
    clearInterval(tick);
    if (vs) return;
    tick = everySecond(() => { if (o.paused?.()) return; G().time++; paintStats(); if (G().time % 5 === 0) save(); });
  }

  // call before a move is made: undo comes back to here
  function mark() {
    start();
    if (!canUndo) return;
    history.push(o.snap()); if (history.length > 100) history.shift();
    future = [];
  }
  function undo() {
    const g = G();
    if (!live() || !history.length || o.busy?.()) return;
    if (!hintsLeft(o.undos?.[g.level], g.undosUsed)) { sfx.nope(); toast(`No undos left on ${o.levels[g.level].label}`); return; }
    future.push(o.snap());
    if (o.undos?.[g.level] != null) g.undosUsed++;
    o.restore(history.pop());
    sfx.undo(); paint(); save();
  }
  function redo() {
    if (!live() || !future.length || o.busy?.()) return;
    history.push(o.snap());
    o.restore(future.pop());
    sfx.redo(); paint(); save();
  }
  function hint() {
    const g = G();
    if (!live() || o.busy?.()) return;
    if (!hintsLeft(o.hints[g.level], g.hintsUsed)) return noHintsLeft(o.levels[g.level].label);
    // counted first, since a hint can be the winning move
    g.hintsUsed++;
    if (o.onHint() === false) { g.hintsUsed--; return; }
    sfx.hint(); paint(); save();
  }

  // The game is over. `win` is { fewest, countName, title, stamp, delay }, and
  // `more` for extra buttons on its card.
  function win({ fewest = null, countName = '', title, stamp = 'Cleared', delay = 700, line = '', more = [] }) {
    const g = G();
    clearInterval(tick); g.state = 'won';
    if (vs) { paint(); return vs.finish({ title, line, delay: delay + 300 }); }
    const { rec, isBestTime, isFewest } = recordWin(o.id, g.level, g, { time: g.time, fewest });
    save(); paint(); strip.paint(g.level);
    const count = (n) => fewest == null ? '' : ` · ${n} ${countName}`;
    setTimeout(() => { if (closed) return; sfx.win(); confetti(); haptic(40); }, delay * .6);
    setTimeout(() => modal({ owner: root, stamp: isBestTime || isFewest ? 'New best' : stamp, title,
      body: h('div', {}, line ? h('p', {}, line) : null,
        h('p', { class: 'mono' }, fmtTime(g.time) + count(fewest)),
        h('p', {}, `Best on ${o.levels[g.level].label}: ${fmtTime(rec.bestTime)}${count(rec.fewest)}`),
        h('p', { class: 'mono' }, streakLine(rec))),
      buttons: [{ label: 'Next ' + noun, kind: 'btn--teal', deal: true, onClick: () => newGame() }, ...more, { label: 'Look', dismiss: true }, { label: 'Menu', onClick: o.exit }],
    }), delay + 600);
  }
  // An ending that counts for nobody: a draw, or a game between two people.
  function over({ title, body, stamp = 'Draw', delay = 700, cheer = false }) {
    clearInterval(tick); G().state = 'over';
    save(); paint();
    setTimeout(() => { if (closed) return; if (cheer) { sfx.win(); confetti(); haptic(40); } else sfx.open(); }, delay * .6);
    setTimeout(() => modal({ owner: root, stamp, title, body,
      buttons: [{ label: 'Next ' + noun, kind: 'btn--teal', deal: true, onClick: () => newGame() }, { label: 'Look', dismiss: true }, { label: 'Menu', onClick: o.exit }],
    }), delay + 400);
  }
  function lose({ title, body, line = '', stamp = 'Lost', delay = 700 }) {
    const g = G();
    clearInterval(tick); g.state = 'lost';
    if (vs) { paint(); return vs.finish({ title, line, delay: delay + 300 }); }
    recordLoss(o.id, g.level, g);
    save(); paint(); strip.paint(g.level);
    setTimeout(() => { if (closed) return; sfx.nope(); haptic(60); }, delay * .4);
    setTimeout(() => modal({ owner: root, stamp, title, body,
      buttons: [{ label: 'Try again', kind: 'btn--tomato', deal: true, onClick: () => newGame() }, { label: 'Look', dismiss: true }, { label: 'Menu', onClick: o.exit }],
    }), delay + 300);
  }

  function newGame(level = G().level) {
    clearInterval(tick);
    if (G().state === 'playing' && !o.free && counts()) recordLoss(o.id, G().level, G());
    store.set(o.id + '.level', level);
    history = []; future = [];
    o.fresh(level);
    strip.paint(level); save(); paint(); o.onNew(); sfx.shuffle();
  }
  // a game that has been won already (and played on) can't be lost
  const warning = () => G().rec || !counts() ? '' : streakWarning(o.id, G().level);
  function confirmNew() {
    if (G().state !== 'playing' || o.free) return newGame();
    modal({ owner: root, title: `New ${noun}?`, body: `This ${noun} will be thrown away.` + warning(), buttons: [
      { label: 'New ' + noun, kind: 'btn--tomato', onClick: () => newGame() }, { label: 'Keep going', dismiss: true }] });
  }
  function pickLevel(k) {
    sfx.tap();
    if (k === G().level) return;
    if (G().state !== 'playing' || o.free) return newGame(k);
    modal({ owner: root, title: `Switch to ${o.levels[k].label}?`, body: `This ${noun} will be thrown away.` + warning(), buttons: [
      { label: 'Switch', kind: 'btn--tomato', onClick: () => newGame(k) }, { label: 'Cancel', dismiss: true }] });
  }

  const introOff = o.intro ? introFor(root, o.id, o.title, o.intro) : null;
  strip.paint(G().level);
  save();
  if (G().state === 'playing') run();
  return {
    play, live, save, paint, paintStats, start, mark, win, lose, over, newGame,
    // the turn has passed for good: nothing before now can be undone
    forget() { history = []; future = []; },
    closed: () => closed,
    dispose() { closed = true; clearInterval(tick); introOff?.(); strip.dispose(); save(); },
  };
}

// restart a CSS animation class on an element
export function replay(el, cls) { el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
