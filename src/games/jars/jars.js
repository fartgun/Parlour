// Ink Jars: pour ink from jar to jar until every jar holds one colour.
// Ink only pours onto the same colour or into an empty jar. Every level is
// checked with a solver before it's dealt, so it can always be finished.
import { h, topBar, actionBtn, modal, confetti, toast, playBar, hintsLeft, paintHint, noHintsLeft, paintUndoRedo } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { store, fmtTime, everySecond } from '../../core/store.js';
import { recordWin, recordLoss, streakStrip, streakWarning, streakLine } from '../../core/stats.js';
import { setting, onSetting } from '../../core/settings.js';
import { MARKS, markClip } from '../../core/marks.js';
import { sheetExtras } from '../../core/game-options.js';
import { newerFrom, keepFrom, unseen } from '../../core/newer-levels.js';
import { framed } from '../inkbelt/print.js';
import { pictureGrid } from '../inkbelt/pictures.js';
import { pagePrint } from '../inkbelt/animals.js';
import { CAP, LEVELS, PAGE, TWISTS, newGame, twistGame, canPour, pour, done, solved, solve, capOf, tagOf, corkLeft, shown } from './rules.js';

const INKS = ['tomato', 'teal', 'mustard', 'lilac', 'moss', 'rose', 'sky', 'brown'];
const HINTS = { easy: null, medium: 5, hard: 3 };
const nextNumber = (level) => store.get('jars.next.' + level, 1);

// Newer levels (odd jars, picture strips) start just past wherever the player
// had got to; `from` is where. It's null in a daily, which keeps the original
// levels. `X` holds a level's odd jars (see rules.js).
function fresh(level, number = nextNumber(level), daily = false) {
  const from = daily ? null : newerFrom('jars', level);
  const { jars, par, X = null, twists = [] } = from != null && number >= from ? twistGame(level, number, from) : newGame(level, number);
  return { level, number, par, from, X, twists, jars, start: jars, moves: 0, time: 0, state: 'ready', hintsUsed: 0, extra: false, undo: [], redo: [] };
}

// Each newer level prints one strip of a picture; ten finish it.
const PRINT = 20;
function pageOf(level, page) {
  const scene = pagePrint(page, Object.keys(LEVELS).indexOf(level));
  return { name: scene.name, grid: pictureGrid(scene, PRINT, true) };
}

export function mount(root, { exit }) {
  let G = store.get('save.jars');
  const daily = root.classList.contains('is-daily');
  if (!G || !G.jars) G = fresh(store.get('jars.level', 'easy'), undefined, daily);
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
  const noteTag = h('div', { class: 'jr-tag jr-note mono' });
  const field = h('div', { class: 'jr-field' }, levelTag, noteTag, shelf);
  const foot = h('div', { class: 'jr-foot game-foot' }, levelSeg, play.el);
  root.append(bar, field, foot);

  const save = () => store.set('save.jars', G.state === 'won' ? null : G);
  const snap = () => ({ jars: G.jars, moves: G.moves, extra: G.extra });

  // ---------- painting ----------
  let jarEls = [];
  function build() {
    jarEls = G.jars.map((_, i) => {
      const tag = tagOf(G.X, i), cork = G.X?.corks?.[i];
      const el = h('button', { class: 'jr-jar', 'data-i': i, 'aria-label': `Jar ${i + 1}` },
        h('div', { class: 'jr-ink' }), h('i', { class: 'jr-lid' }),
        tag == null ? null : h('i', { class: 'jr-label' }, h('i', { class: `jr-swatch jc-${tag}` })),
        cork ? h('i', { class: 'jr-cork mono' }) : null);
      if (capOf(G.X, i) !== CAP) { el.classList.add('is-flask'); el.style.setProperty('--n', capOf(G.X, i)); }
      return el;
    });
    shelf.replaceChildren(...jarEls);
    layout(); paintJars(); paintStats(); paintControls();
  }
  function layout() {
    const n = G.jars.length;
    const perRow = n <= 6 ? n : Math.ceil(n / 2);
    const W = field.clientWidth - 24;
    // short phones drop the line naming the odd jars (the jars show it anyway)
    const roomy = field.clientHeight >= 400;
    noteTag.hidden = !G.twists?.length || !roomy;
    const H = field.clientHeight - (G.twists?.length ? (roomy ? 112 : 96) : 72);
    const rows = Math.ceil(n / perRow);
    // jar width w, segment height .8w, jar height CAP segments + a neck
    let w = Math.floor(Math.min(62, (W - (perRow - 1) * 12) / perRow));
    const hFor = (w) => rows * (CAP * w * .8 + w * .55 + 14) + (rows - 1) * 34;
    while (w > 26 && hFor(w) > H) w--;
    shelf.style.setProperty('--jw', w + 'px');
    shelf.style.setProperty('--per', perRow);
  }
  function paintJar(i) {
    const el = jarEls[i], j = G.jars[i], hid = G.X?.hidden?.[i] || 0;
    // a layer that has just come to the top shows its colour
    const now = shown(j, hid);
    inkEls(i, j, now);
    if (now < hid) {
      G.X.hidden[i] = now;
      [...el.querySelectorAll('.jr-seg')].slice(now, hid).forEach(s => s.classList.add('jr-reveal'));
      if (j.length) sfx.pencil();
    }
    const cork = corkLeft(G.X, G.jars, i), tag = tagOf(G.X, i), plug = el.querySelector('.jr-cork');
    if (plug) {
      if (cork) { plug.textContent = cork; plug.classList.remove('out'); }
      else if (el.classList.contains('is-corked')) { plug.classList.add('out'); sfx.cork(); haptic(25); }
      else plug.classList.add('out');
      el.classList.toggle('is-corked', cork > 0);
    }
    el.setAttribute('aria-label', [`Jar ${i + 1}`,
      capOf(G.X, i) !== CAP ? `a flask that holds ${capOf(G.X, i)}` : '', tag != null ? `labelled ${INKS[tag]}` : '',
      cork ? `corked until you finish ${cork} more` : '',
      j.length ? 'from the top: ' + j.map((c, k) => (k < now ? 'hidden' : INKS[c])).reverse().join(', ') : 'empty'].filter(Boolean).join(', '));
    el.classList.toggle('is-done', j.length === CAP && done(j));
    el.classList.toggle('is-sel', sel === i);
  }
  function paintJars() { G.jars.forEach((_, i) => { if (!moving.has(i)) paintJar(i); }); }
  function paintStats() {
    stats.innerHTML = `<span><b>moves</b>${G.moves}</span><span><b>time</b>${fmtTime(G.time)}</span>`;
    levelTag.textContent = `${LEVELS[G.level].label} · level ${G.number}`;
    noteTag.textContent = (G.twists || []).map(k => TWISTS[k].name).join(' + ');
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
    const cork = corkLeft(G.X, G.jars, i);
    if (cork) {
      sel = null; paintJars(); sfx.nope(); wobble(i);
      toast(`Finish ${cork} more jar${cork > 1 ? 's' : ''} to pull this cork`); return;
    }
    if (sel == null) {
      if (!G.jars[i].length || done(G.jars[i]) && G.jars[i].length === CAP) { sfx.nope(); wobble(i); return; }
      sel = i; sfx.pick(); paintJars(); return;
    }
    if (sel === i) { sel = null; sfx.tap(); paintJars(); return; }
    if (!canPour(G.jars, sel, i, G.X)) {
      // can't pour there: put the lifted jar back down rather than picking up another
      sel = null; paintJars();
      sfx.nope(); wobble(i); return;
    }
    const a = sel; sel = null;
    move(a, i);
  }
  function move(a, b) {
    if (G.state === 'ready') { G.state = 'playing'; keepFrom('jars', G.level, G.from); startClock(); }
    G.undo.push(snap()); if (G.undo.length > 200) G.undo.shift();
    G.redo = [];
    const colour = G.jars[a][G.jars[a].length - 1];
    const res = pour(G.jars, a, b, G.X);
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
        sfx.run(count - 1); haptic(30); spurt(b, 5);
        if (G.X?.corks) setTimeout(() => { if (!closed) paintJars(); }, 180);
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
  const anyMove = () => G.jars.some((_, a) => G.jars.some((__, b) => canPour(G.jars, a, b, G.X)));

  // The jar lifts, swings over the target and tips; a stream of ink runs
  // from its lip into the other jar, one draining as the other fills, then
  // it rights itself and goes home. Taps made meanwhile wait their turn.
  const calm = matchMedia('(prefers-reduced-motion: reduce)');
  const inkEls = (i, list, hid = G.X?.hidden?.[i] || 0) => jarEls[i].querySelector('.jr-ink').replaceChildren(...list.map((c, k) => h('i', { class: k < hid ? 'jr-seg jr-hid' : `jr-seg jc-${c}` })));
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

  // drops of a finished jar's ink jump out of its neck
  function spurt(i, count) {
    if (calm.matches || !jarEls[i]) return;
    const r = jarEls[i].getBoundingClientRect(), f = field.getBoundingClientRect(), c = G.jars[i][0];
    for (let k = 0; k < count; k++) {
      const el = h('i', { class: `jr-drop jc-${c}` }), size = 6 + Math.random() * 7;
      el.style.cssText = `left:${r.left - f.left + r.width / 2}px;top:${r.top - f.top}px;width:${size}px;height:${size}px`;
      field.append(el);
      const dx = (Math.random() - .5) * r.width * 2, up = 26 + Math.random() * 44;
      el.animate([
        { transform: 'translate(-50%, 0) scale(.4)', easing: 'cubic-bezier(.1,.7,.4,1)' },
        { transform: `translate(calc(-50% + ${dx * .6}px), ${-up}px)`, offset: .45, easing: 'cubic-bezier(.6,0,.9,.6)' },
        { transform: `translate(calc(-50% + ${dx}px), ${40 + Math.random() * 40}px) scale(.5)`, opacity: 0 },
      ], { duration: 560 + Math.random() * 200, fill: 'forwards' }).finished.then(() => el.remove(), () => el.remove());
    }
  }
  // the strip this level adds to the page's picture
  function strip10() {
    if (G.from == null || G.number < G.from) return null;
    const rel = G.number - G.from, page = Math.floor(rel / PAGE), got = rel % PAGE + 1, { name, grid } = pageOf(G.level, page);
    const whole = got === PAGE;
    return { whole, name, el: h('div', {},
      framed(grid, PRINT, { rows: got * PRINT / PAGE, fresh: PRINT / PAGE, label: whole ? `Your print: ${name}` : `A picture, ${got} strips of ${PAGE} printed` }),
      h('p', { class: 'mono' }, whole ? `Picture ${page + 1} finished: ${name}` : `Picture ${page + 1} · strip ${got} of ${PAGE}`)) };
  }

  function win() {
    G.state = 'won'; clearInterval(tick);
    const { rec, isBestTime, isFewest } = recordWin('jars', G.level, G, { time: G.time, fewest: G.moves });
    // (a daily stays on its own number, so trying it again deals the same)
    if (!daily) store.set('jars.next.' + G.level, Math.max(nextNumber(G.level), G.number + 1));
    save(); paintStats(); strip.paint(G.level);
    // along the shelf, each jar hops and spurts a step higher than the last
    const won = G, full = jarEls.map((_, i) => i).filter(i => G.jars[i].length), beat = calm.matches ? 0 : 85;
    full.forEach((i, k) => setTimeout(() => { if (closed || G !== won) return; jarEls[i].classList.add('jr-hop'); spurt(i, 6); sfx.burst(k); }, k * beat));
    const after = full.length * beat;
    setTimeout(() => { if (closed || G !== won) return; sfx.win(); confetti(); haptic(40); }, after);
    const print = strip10();
    if (print) setTimeout(() => { if (!closed && G === won) { if (print.whole) { sfx.freed(3); haptic(40); } else sfx.stamp(4); } }, after + 1500);
    const next = nextNumber(G.level);
    setTimeout(() => G === won && modal({ owner: root,
      stamp: print?.whole ? 'Printed' : isBestTime ? 'New best' : isFewest ? 'Tidy' : 'Sorted',
      title: `Level ${G.number} sorted.`,
      body: h('div', {}, print?.el, h('p', { class: 'mono' }, `${G.moves} moves · ${fmtTime(G.time)}`),
        h('p', {}, G.moves < G.par ? `Tidier than our solver's ${G.par}.` : G.moves === G.par ? `Level with our solver: ${G.par} moves.` : `Our solver took ${G.par}.`),
        h('p', { class: 'mono' }, streakLine(rec))),
      buttons: [{ label: `Level ${next}`, kind: 'btn--teal', deal: true, onClick: () => start(G.level, next) }, { label: 'Menu', onClick: exit }],
    }), after + 850);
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
    const path = solve(G.jars, G.X, 80000);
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
    G = fresh(level, number, daily); store.set('jars.level', level);
    sel = null; strip.paint(level); save(); build(); sfx.shuffle();
    jarEls.forEach((el, k) => { el.style.animationDelay = k * 40 + 'ms'; el.classList.add('jr-in'); });
    introduce();
  }
  // the first time an odd jar turns up, a card says what it does
  function introduce() {
    if (daily || G.state !== 'ready' || !G.twists?.length) return;
    const news = unseen('jars', G.twists);
    if (news.length) modal({ owner: root, title: news.map(k => TWISTS[k].name).join(' and '),
      body: h('div', {}, ...news.map(k => h('p', {}, TWISTS[k].note))), buttons: [{ label: 'Got it', kind: 'btn--teal', dismiss: true }] });
  }
  // the pictures printed so far, in the options sheet
  if (!daily) sheetExtras.jars = () => {
    const prints = [];
    for (const lv of Object.keys(LEVELS)) {
      const from = store.get('jars.from.' + lv), strips = from == null ? 0 : nextNumber(lv) - from;
      for (let page = 0; page * PAGE < strips; page++) {
        const got = Math.min(PAGE, strips - page * PAGE), { name, grid } = pageOf(lv, page), title = got === PAGE ? name : `${got} of ${PAGE}`;
        prints.push(h('div', { class: 'jr-print' }, framed(grid, PRINT, { rows: got * PRINT / PAGE, label: got === PAGE ? name : `Unfinished picture, ${title} strips` }), h('span', { class: 'mono' }, title), h('small', { class: 'mono' }, LEVELS[lv].label)));
      }
    }
    return h('div', {}, h('p', { class: 'set-head mono' }, 'Your prints'),
      prints.length ? h('div', { class: 'jr-prints' }, ...prints) : h('p', { class: 'sheet-none' }, 'Each level you finish prints a strip of a picture. Ten strips finish it.'));
  };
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
  requestAnimationFrame(() => { build(); save(); if (G.state === 'playing') startClock(); else introduce(); });

  return () => { closed = true; clearInterval(tick); ro.disconnect(); unhear(); strip.dispose(); if (!daily) delete sheetExtras.jars; save(); };
}
