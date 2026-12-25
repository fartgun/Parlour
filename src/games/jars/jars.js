// Ink Jars: pour ink from jar to jar until every jar holds one colour.
// Ink only pours onto the same colour or into an empty jar. Every level is
// checked with a solver before it's dealt, so it can always be finished.
import { h, topBar, actionBtn, modal, confetti, toast, playBar, hintsLeft, paintHint, noHintsLeft, paintUndoRedo } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { store, fmtTime, everySecond } from '../../core/store.js';
import { recordWin, recordLoss, streakStrip, streakWarning, streakLine } from '../../core/stats.js';
import { setting, onSetting } from '../../core/settings.js';
import { MARKS, markClip } from '../../core/marks.js';
import { CAP, LEVELS, newGame, canPour, pour, done, solved, solve, topRun } from './rules.js';

const INKS = ['tomato', 'teal', 'mustard', 'lilac', 'moss', 'rose', 'sky', 'brown'];
const HINTS = { easy: null, medium: 5, hard: 3 };
const nextNumber = (level) => store.get('jars.next.' + level, 1);

function fresh(level, number = nextNumber(level)) {
  const { jars, par } = newGame(level, number);
  return { level, number, par, jars, start: jars, moves: 0, time: 0, state: 'ready', hintsUsed: 0, extra: false, undo: [], redo: [] };
}

export function mount(root, { exit }) {
  let G = store.get('save.jars');
  if (!G || !G.jars) G = fresh(store.get('jars.level', 'easy'));
  // jars in the middle of a pour; other jars can pour at the same time
  const moving = new Set();
  let sel = null, tick = null, closed = false;
  const busy = () => moving.size > 0;
  // undo, redo, hint and + Jar don't wait for a pour: it skips to its end first
  function settled(fn) {
    if (!busy()) return false;
    queued = [];
    field.getAnimations({ subtree: true }).forEach(an => { try { an.finish(); } catch { an.cancel(); } });
    setTimeout(fn, 0);
    return true;
  }

  const levelSeg = h('div', { class: 'seg' }, ...Object.entries(LEVELS).map(([k, v]) =>
    h('button', { 'data-level': k, onclick: () => pickLevel(k) }, v.label)));
  const play = playBar([
    { id: 'hint', icon: 'bulb', label: 'Hint', onClick: () => hint() },
    { id: 'undo', icon: 'undo', label: 'Undo', onClick: () => undo() },
    { id: 'redo', icon: 'redo', label: 'Redo', onClick: () => redo() },
    { id: 'extra', icon: 'jar', label: '+ Jar', onClick: () => addJar() },
  ]);
  const { bar, stats } = topBar({ title: 'Ink Jars', onBack: exit, game: 'jars', actions: [actionBtn('redeal', 'Restart level', () => confirmRestart())] });
  const strip = streakStrip('jars');
  bar.append(strip.el);
  const shelf = h('div', { class: 'jr-shelf' });
  MARKS.forEach((_, i) => shelf.style.setProperty(`--mk-${i}`, markClip(i)));
  const paintMarks = () => shelf.classList.toggle('has-marks', setting('inkMarks'));
  paintMarks();
  const unhear = onSetting((k) => { if (k === 'inkMarks') paintMarks(); });
  const levelTag = h('div', { class: 'jr-tag mono' });
  const field = h('div', { class: 'jr-field' }, levelTag, shelf);
  const foot = h('div', { class: 'jr-foot game-foot' }, levelSeg, play.el);
  root.append(bar, field, foot);

  const save = () => store.set('save.jars', G.state === 'won' ? null : G);
  const snap = () => ({ jars: G.jars, moves: G.moves, extra: G.extra });

  // ---------- painting ----------
  let jarEls = [];
  function build() {
    jarEls = G.jars.map((_, i) => h('button', { class: 'jr-jar', 'data-i': i, 'aria-label': `Jar ${i + 1}` },
      h('div', { class: 'jr-ink' }), h('i', { class: 'jr-lid' })));
    shelf.replaceChildren(...jarEls);
    layout(); paintJars(); paintStats(); paintControls();
  }
  function layout() {
    const n = G.jars.length;
    const perRow = n <= 6 ? n : Math.ceil(n / 2);
    const W = field.clientWidth - 24, H = field.clientHeight - 60;
    const rows = Math.ceil(n / perRow);
    // jar width w, segment height .8w, jar height CAP segments + a neck
    let w = Math.floor(Math.min(62, (W - (perRow - 1) * 12) / perRow));
    const hFor = (w) => rows * (CAP * w * .8 + w * .55 + 14) + (rows - 1) * 34;
    while (w > 30 && hFor(w) > H) w--;
    shelf.style.setProperty('--jw', w + 'px');
    shelf.style.setProperty('--per', perRow);
  }
  function paintJar(i) {
    const el = jarEls[i], j = G.jars[i];
    el.querySelector('.jr-ink').replaceChildren(...j.map(c => h('i', { class: `jr-seg jc-${c}` })));
    el.setAttribute('aria-label', `Jar ${i + 1}, ` + (j.length ? 'from the top: ' + [...j].reverse().map(c => INKS[c]).join(', ') : 'empty'));
    el.classList.toggle('is-done', j.length === CAP && done(j));
    el.classList.toggle('is-sel', sel === i);
  }
  function paintJars() { G.jars.forEach((_, i) => { if (!moving.has(i)) paintJar(i); }); }
  function paintStats() {
    stats.innerHTML = `<span><b>moves</b>${G.moves}</span><span><b>time</b>${fmtTime(G.time)}</span>`;
    levelTag.textContent = `${LEVELS[G.level].label} · level ${G.number}`;
    paintHint(play.btns.hint, hintsLeft(HINTS[G.level], G.hintsUsed));
    const live = G.state !== 'won';
    play.btns.hint.disabled = !live;
    paintUndoRedo(play.btns, live && G.undo.length > 0, live && G.redo.length > 0);
    play.btns.extra.disabled = !live || G.extra;
  }
  function paintControls() { [...levelSeg.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.level === G.level)); }

  // ---------- moves ----------
  function startClock() {
    clearInterval(tick);
    tick = everySecond(() => { G.time++; paintStats(); if (G.time % 5 === 0) save(); });
  }
  let queued = [], replaying = false;
  function tap(i) {
    if (G.state === 'won') return;
    // a tap on a jar that's pouring waits until it's back on the shelf
    // (and once one tap waits, later ones queue behind it to keep their order)
    if (moving.has(i) || (queued.length && !replaying)) { if (queued.length < 8) queued.push(i); return; }
    if (sel == null) {
      if (!G.jars[i].length || done(G.jars[i]) && G.jars[i].length === CAP) { sfx.nope(); wobble(i); return; }
      sel = i; sfx.pick(); paintJars(); return;
    }
    if (sel === i) { sel = null; sfx.tap(); paintJars(); return; }
    if (!canPour(G.jars, sel, i)) {
      // can't pour there: put the lifted jar back down rather than picking up another
      sel = null; paintJars();
      sfx.nope(); wobble(i); return;
    }
    const a = sel; sel = null;
    move(a, i);
  }
  function move(a, b) {
    if (G.state === 'ready') { G.state = 'playing'; startClock(); }
    G.undo.push(snap()); if (G.undo.length > 200) G.undo.shift();
    G.redo = [];
    const colour = G.jars[a][G.jars[a].length - 1];
    const res = pour(G.jars, a, b);
    G.jars = res.jars; G.moves++;
    moving.add(a); moving.add(b);
    animatePour(a, b, colour, res.n).then(() => {
      moving.delete(a); moving.delete(b);
      if (closed) return;
      paintJar(a); paintJar(b); paintStats();
      const sealed = G.jars[b].length === CAP && done(G.jars[b]);
      if (sealed) {
        const count = G.jars.filter(j => j.length === CAP && done(j)).length;
        jarEls[b].classList.remove('jr-seal'); void jarEls[b].offsetWidth; jarEls[b].classList.add('jr-seal');
        sfx.run(count - 1); haptic(30);
      } else sfx.place();
      save();
      if (!busy()) {
        if (solved(G.jars)) { queued = []; return win(); }
        if (!anyMove()) { queued = []; return stuck(); }
      }
      // replay taps that waited, stopping at one that still has to wait
      replaying = true;
      while (queued.length && !moving.has(queued[0])) tap(queued.shift());
      replaying = false;
    });
  }
  const anyMove = () => G.jars.some((_, a) => G.jars.some((__, b) => canPour(G.jars, a, b)));

  // The jar lifts, swings over the target and tips; a stream of ink runs
  // from its lip into the other jar, one draining as the other fills, then
  // it rights itself and goes home. Taps made meanwhile wait their turn.
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const inkEls = (i, list) => jarEls[i].querySelector('.jr-ink').replaceChildren(...list.map(c => h('i', { class: `jr-seg jc-${c}` })));
  function animatePour(a, b, colour, n) {
    const A = jarEls[a], B = jarEls[b];
    const before = G.jars[b].slice(0, G.jars[b].length - n);
    if (calm.matches) { inkEls(a, G.jars[a]); inkEls(b, G.jars[b]); sfx.pour(n, before.length); return Promise.resolve(); }
    const ra = A.getBoundingClientRect(), rb = B.getBoundingClientRect(), rf = field.getBoundingClientRect();
    const jw = ra.width, segH = jw * .8;
    const right = rb.left + rb.width / 2 >= ra.left + ra.width / 2;
    // pin the lip corner just above the target's mouth, a little off centre
    const lipX = right ? ra.right : ra.left, lipY = ra.top;
    const toX = rb.left + rb.width / 2 + (right ? -jw * .12 : jw * .12), toY = rb.top - jw * .55;
    const dx = toX - lipX, dy = toY - lipY;
    const tilt = right ? 74 : -74;
    // lift and tip (LIFT), pour (pourMs), then set back down (DROP)
    const LIFT = 240, DROP = 200;
    const pourMs = 170 + n * 100, T = LIFT + pourMs + DROP;
    const at = (ms) => ms / T;
    A.style.transformOrigin = right ? '100% 0' : '0 0';
    A.style.zIndex = 6;
    A.classList.remove('is-sel');
    const T0 = (x, y, r) => `translate(${x}px, ${y}px) rotate(${r}deg)`;
    const swing = A.animate([
      { transform: T0(0, -16, -4), easing: 'cubic-bezier(.3, 0, .2, 1)' },
      { transform: T0(dx, dy - 8, tilt * .2), offset: at(150) },
      { transform: T0(dx, dy, tilt), offset: at(LIFT), easing: 'linear' },
      { transform: T0(dx, dy, tilt + (right ? 8 : -8)), offset: at(LIFT + pourMs) },
      { transform: T0(dx, dy - 10, tilt * .15), offset: at(LIFT + pourMs + 95), easing: 'cubic-bezier(.4, 0, .2, 1)' },
      { transform: T0(0, 0, 0) },
    ], { duration: T });

    // the top layers drain out of the source while new ones rise in the target
    inkEls(a, [...G.jars[a], ...Array(n).fill(colour)]);
    inkEls(b, before);
    const srcSegs = [...A.querySelectorAll('.jr-seg')].slice(-n);
    srcSegs.reverse().forEach((el, k) => el.animate([{ height: segH + 'px' }, { height: '0px', borderTopWidth: '0px' }],
      { duration: pourMs / n, delay: LIFT + k * pourMs / n, fill: 'forwards', easing: 'linear' }));
    const box = B.querySelector('.jr-ink');
    const newSegs = Array.from({ length: n }, () => { const el = h('i', { class: `jr-seg jc-${colour}` }); el.style.height = '0px'; box.append(el); return el; });
    newSegs.forEach((el, k) => el.animate([{ height: '0px' }, { height: segH + 'px' }],
      { duration: pourMs / n, delay: LIFT + 30 + k * pourMs / n, fill: 'forwards', easing: 'linear' }));

    // the stream: from the lip down to the surface in the target
    const stream = h('i', { class: `jr-stream jc-${colour}` });
    const sx = toX - rf.left, sy = toY - rf.top + 4;
    const surface = (filled) => rb.bottom - rf.top - 6 - segH * filled;
    const sw = Math.max(6, jw * .2);
    stream.style.cssText = `left:${sx - sw / 2}px;top:${sy}px;width:${sw}px;height:${surface(before.length) - sy}px`;
    field.append(stream);
    stream.animate([
      { transform: 'scaleY(0)', transformOrigin: 'top' },
      { transform: 'scaleY(1)', transformOrigin: 'top', offset: .12 },
      { transform: 'scaleY(1)', transformOrigin: 'bottom', offset: .86 },
      { transform: 'scaleY(0)', transformOrigin: 'bottom' },
    ], { duration: pourMs + 30, delay: LIFT - 15, fill: 'both' });
    // splash ripples at the surface as it lands
    setTimeout(() => { if (!closed) sfx.pour(n, before.length); }, LIFT - 15);

    const done = () => {
      stream.remove();
      A.style.transformOrigin = ''; A.style.zIndex = '';
    };
    return swing.finished.then(done, done);
  }
  function wobble(i) { const el = jarEls[i]; el.classList.remove('jr-no'); void el.offsetWidth; el.classList.add('jr-no'); }

  function win() {
    G.state = 'won'; clearInterval(tick);
    const { rec, isBestTime, isFewest } = recordWin('jars', G.level, G, { time: G.time, fewest: G.moves });
    store.set('jars.next.' + G.level, Math.max(nextNumber(G.level), G.number + 1));
    save(); paintStats(); strip.paint(G.level);
    jarEls.forEach((el, k) => setTimeout(() => el.classList.add('jr-hop'), k * 60));
    sfx.win(); confetti(); haptic(40);
    const next = nextNumber(G.level);
    setTimeout(() => modal({ owner: root,
      stamp: isBestTime ? 'New best' : isFewest ? 'Tidy' : 'Sorted',
      title: `Level ${G.number} sorted.`,
      body: h('div', {}, h('p', { class: 'mono' }, `${G.moves} moves · ${fmtTime(G.time)}`),
        h('p', {}, G.moves < G.par ? `Tidier than our solver's ${G.par}.` : G.moves === G.par ? `Level with our solver: ${G.par} moves.` : `Our solver took ${G.par}.`),
        h('p', { class: 'mono' }, streakLine(rec))),
      buttons: [{ label: `Level ${next}`, kind: 'btn--teal', onClick: () => start(G.level, next) }, { label: 'Menu', onClick: exit }],
    }), 900);
  }
  function stuck() {
    sfx.nope(); haptic(60);
    setTimeout(() => modal({ owner: root, stamp: 'Stuck', title: 'No pours left.',
      body: 'Undo a few moves, or start the level again.',
      buttons: [{ label: 'Undo', kind: 'btn--teal', onClick: () => undo() }, { label: 'Restart', onClick: () => restart() }] }), 400);
  }

  function undo() {
    if (settled(undo)) return;
    if (!G.undo.length || G.state === 'won') return;
    G.redo.push(snap());
    Object.assign(G, G.undo.pop());
    if (G.jars.length < jarEls.length) build();
    sel = null; sfx.undo(); paintJars(); paintStats(); save();
  }
  function redo() {
    if (settled(redo)) return;
    if (!G.redo.length || G.state === 'won') return;
    G.undo.push(snap());
    Object.assign(G, G.redo.pop());
    if (G.jars.length > jarEls.length) build();
    sel = null; sfx.redo(); paintJars(); paintStats(); save();
    if (solved(G.jars)) win();
  }
  function addJar() {
    if (settled(addJar)) return;
    if (G.extra || G.state === 'won') return;
    G.undo.push(snap()); G.redo = [];
    G.jars = [...G.jars, []]; G.extra = true;
    sel = null; build();
    jarEls[jarEls.length - 1].classList.add('jr-new');
    sfx.flip(); haptic(20); save();
  }

  function hint() {
    if (settled(hint)) return;
    if (G.state === 'won') return;
    if (!hintsLeft(HINTS[G.level], G.hintsUsed)) return noHintsLeft(LEVELS[G.level].label);
    const path = solve(G.jars, CAP, 80000);
    if (!path) { sfx.nope(); toast('No way out from here. Undo a few moves.'); return; }
    if (!path.length) return;
    G.hintsUsed++;
    sfx.hint();
    const [a, b] = path[0];
    sel = null; paintJars();
    [a, b].forEach((i, k) => { const el = jarEls[i]; el.classList.remove('jr-hint'); void el.offsetWidth; el.style.animationDelay = k * 250 + 'ms'; el.classList.add('jr-hint'); });
    paintStats(); save();
  }

  function start(level, number) {
    clearInterval(tick);
    G = fresh(level, number); store.set('jars.level', level);
    sel = null; strip.paint(level); save(); build(); sfx.shuffle();
    jarEls.forEach((el, k) => { el.style.animationDelay = k * 40 + 'ms'; el.classList.add('jr-in'); });
  }
  const started = () => G.state === 'playing' && G.moves > 0;
  function restart() {
    if (started()) recordLoss('jars', G.level, G);
    start(G.level, G.number);
  }
  function confirmRestart() {
    if (!started()) return restart();
    modal({ owner: root, title: `Restart level ${G.number}?`, body: 'Your pours so far will be lost.' + streakWarning('jars', G.level), buttons: [
      { label: 'Restart', kind: 'btn--tomato', onClick: () => restart() }, { label: 'Keep pouring', dismiss: true }] });
  }
  function pickLevel(k) {
    sfx.tap();
    if (k === G.level) return;
    if (!started()) { if (G.state === 'playing') recordLoss('jars', G.level, G); return start(k, nextNumber(k)); }
    modal({ owner: root, title: `Switch to ${LEVELS[k].label}?`, body: 'This level will be abandoned.' + streakWarning('jars', G.level), buttons: [
      { label: 'Switch', kind: 'btn--tomato', onClick: () => { recordLoss('jars', G.level, G); start(k, nextNumber(k)); } }, { label: 'Cancel', dismiss: true }] });
  }

  shelf.addEventListener('click', (e) => { const el = e.target.closest('.jr-jar'); if (el) tap(+el.dataset.i); });
  const ro = new ResizeObserver(() => layout());
  ro.observe(field);
  strip.paint(G.level);
  requestAnimationFrame(() => { build(); save(); if (G.state === 'playing') startClock(); });

  return () => { closed = true; clearInterval(tick); ro.disconnect(); unhear(); strip.dispose(); save(); };
}
