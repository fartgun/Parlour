// Ink Jars: pour ink from jar to jar until every jar holds one colour.
// Ink only pours onto the same colour or into an empty jar. Every level is
// checked with a solver before it's dealt, so it can always be finished.
import { h, topBar, actionBtn, modal, confetti, toast, playBar, hintsLeft, paintHint, noHintsLeft, paintUndoRedo } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { store, fmtTime } from '../../core/store.js';
import { recordWin, recordLoss, streakStrip, streakWarning, streakLine } from '../../core/stats.js';
import { CAP, LEVELS, newGame, canPour, pour, done, solved, solve, topRun } from './rules.js';

const HINTS = { easy: null, medium: 5, hard: 3 };
const nextNumber = (level) => store.get('jars.next.' + level, 1);

function fresh(level, number = nextNumber(level)) {
  const { jars, par } = newGame(level, number);
  return { level, number, par, jars, start: jars, moves: 0, time: 0, state: 'ready', hintsUsed: 0, extra: false, undo: [], redo: [] };
}

export function mount(root, { exit }) {
  let G = store.get('save.jars');
  if (!G || !G.jars) G = fresh(store.get('jars.level', 'easy'));
  let sel = null, tick = null, busy = false;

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
  function paintJars() {
    G.jars.forEach((j, i) => {
      const el = jarEls[i];
      el.querySelector('.jr-ink').replaceChildren(...j.map(c => h('i', { class: `jr-seg jc-${c}` })));
      el.classList.toggle('is-done', j.length === CAP && done(j));
      el.classList.toggle('is-sel', sel === i);
    });
  }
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
    tick = setInterval(() => { G.time++; paintStats(); if (G.time % 5 === 0) save(); }, 1000);
  }
  function tap(i) {
    if (busy || G.state === 'won') return;
    if (sel == null) {
      if (!G.jars[i].length || done(G.jars[i]) && G.jars[i].length === CAP) { sfx.nope(); wobble(i); return; }
      sel = i; sfx.pick(); paintJars(); return;
    }
    if (sel === i) { sel = null; sfx.tap(); paintJars(); return; }
    if (!canPour(G.jars, sel, i)) {
      // tapping another full jar just picks that one instead
      if (G.jars[i].length && !(G.jars[i].length === CAP && done(G.jars[i]))) { sel = i; sfx.pick(); paintJars(); return; }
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
    animatePour(a, b, colour, res.n).then(() => {
      paintJars(); paintStats();
      const sealed = G.jars[b].length === CAP && done(G.jars[b]);
      if (sealed) {
        const count = G.jars.filter(j => j.length === CAP && done(j)).length;
        jarEls[b].classList.remove('jr-seal'); void jarEls[b].offsetWidth; jarEls[b].classList.add('jr-seal');
        sfx.run(count - 1); haptic(30);
      } else sfx.place();
      if (solved(G.jars)) return win();
      if (!anyMove()) stuck();
      save();
    });
  }
  const anyMove = () => G.jars.some((_, a) => G.jars.some((__, b) => canPour(G.jars, a, b)));

  // a blob of ink arcs from one jar's mouth to the other's
  function animatePour(a, b, colour, n) {
    const A = jarEls[a], B = jarEls[b];
    const ra = A.getBoundingClientRect(), rb = B.getBoundingClientRect(), rf = field.getBoundingClientRect();
    const w = ra.width * .62, segH = parseFloat(getComputedStyle(shelf).getPropertyValue('--jw')) * .8;
    const blob = h('i', { class: `jr-blob jc-${colour}` });
    blob.style.width = w + 'px'; blob.style.height = segH * n + 'px';
    field.append(blob);
    const x0 = ra.left - rf.left + (ra.width - w) / 2, y0 = ra.top - rf.top + ra.height - segH * (G.jars[a].length + n) - ra.width * .2;
    const x1 = rb.left - rf.left + (rb.width - w) / 2, y1 = rb.top - rf.top + rb.height - segH * G.jars[b].length - ra.width * .2;
    const peak = Math.min(y0, y1) - 40;
    busy = true;
    // the source shows its new level at once, the target fills when the ink lands
    const before = G.jars[b].slice(0, G.jars[b].length - n);
    jarEls[a].querySelector('.jr-ink').replaceChildren(...G.jars[a].map(c => h('i', { class: `jr-seg jc-${c}` })));
    jarEls[b].querySelector('.jr-ink').replaceChildren(...before.map(c => h('i', { class: `jr-seg jc-${c}` })));
    sfx.pick();
    return blob.animate([
      { transform: `translate(${x0}px, ${y0}px)` },
      { transform: `translate(${(x0 + x1) / 2}px, ${peak}px) rotate(${x1 > x0 ? 20 : -20}deg) scale(.8, 1.1)`, offset: .45 },
      { transform: `translate(${x1}px, ${y1}px) scale(1)` },
    ], { duration: 300, easing: 'cubic-bezier(.4, 0, .6, 1)' }).finished.then(() => { blob.remove(); busy = false; }, () => { blob.remove(); busy = false; });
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
    if (!G.undo.length || busy || G.state === 'won') return;
    G.redo.push(snap());
    Object.assign(G, G.undo.pop());
    if (G.jars.length < jarEls.length) build();
    sel = null; sfx.undo(); paintJars(); paintStats(); save();
  }
  function redo() {
    if (!G.redo.length || busy || G.state === 'won') return;
    G.undo.push(snap());
    Object.assign(G, G.redo.pop());
    if (G.jars.length > jarEls.length) build();
    sel = null; sfx.redo(); paintJars(); paintStats(); save();
    if (solved(G.jars)) win();
  }
  function addJar() {
    if (G.extra || busy || G.state === 'won') return;
    G.undo.push(snap()); G.redo = [];
    G.jars = [...G.jars, []]; G.extra = true;
    sel = null; build();
    jarEls[jarEls.length - 1].classList.add('jr-new');
    sfx.flip(); haptic(20); save();
  }

  function hint() {
    if (G.state === 'won' || busy) return;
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

  return () => { clearInterval(tick); ro.disconnect(); strip.dispose(); save(); };
}
