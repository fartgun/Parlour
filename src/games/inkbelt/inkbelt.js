// Ink Belt: pots of ink ride a belt around a pixel picture and stamp out the
// squares of their own colour. The rules live in belt.js (no DOM); this file
// draws them and turns the belt's events into sound, motion and the odd buzz.
import { h, topBar, actionBtn, modal, confetti, toast, playBar, hintsLeft, paintHint, noHintsLeft } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { store, fmtTime } from '../../core/store.js';
import { recordWin, recordLoss, streakStrip, streakWarning, streakLine } from '../../core/stats.js';
import { setting, onSetting } from '../../core/settings.js';
import { markClip, markPath } from '../../core/marks.js';
import { comboBanner, shatter } from '../mahjong/fx.js';
import { INK_VARS, INK_NAMES, BG, pictureGrid } from './pictures.js';
import { ANIMAL_NAMES, DRAGONS } from './animals.js';
import { framed, printCanvas, inkColours, DAY } from './print.js';
import { newerFrom, keepFrom, unseen } from '../../core/newer-levels.js';
import { stops, LEVELS, TWISTS, ACORN, isNew, pictureFor, printOf, leftIn, newGame, launch, step, canLaunch, onBelt, botPick, extraSlot } from './belt.js';

const KEY = 'save.inkbelt';
const SHOW = 2;            // pots shown per queue
const INK = '#1d1b2e';
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// Levels go on and on: each difficulty keeps its own level number, and the
// pictures come round in order, each a little different every time.
const HINTS = { easy: null, medium: 5, hard: 3 };
const nextNumber = (level) => store.get('inkbelt.next.' + level, 1);
// Newer levels (animals, twists) start just past wherever the player had got
// to; `from` is where. It's null in a daily, which keeps the original levels.
function fresh(level, number = nextNumber(level), daily = false) {
  const from = daily ? null : newerFrom('inkbelt', level);
  return { ...newGame(level, number, from), from, parks: 0, run: 0, best: 0, started: false, hintsUsed: 0 };
}

export function mount(root, { exit }) {
  const daily = root.classList.contains('is-daily');
  let S = store.get(KEY);
  if (!S || !S.name) S = fresh(store.get('inkbelt.level', 'easy'), undefined, daily); // saves from before levels grew are dropped
  let closed = false, raf = 0, last = 0, cell = 24, pot = 30, danger = false, ended = false;
  let printed = null; // the finished picture, once it's won

  // ---------- DOM ----------
  const levelSeg = h('div', { class: 'seg' }, ...Object.entries(LEVELS).map(([k, v]) =>
    h('button', { 'data-level': k, onclick: () => pickLevel(k) }, h('span', {}, v.label), h('small', { class: 'seg-sub' }, v.sub))));
  const { bar, stats } = topBar({ title: 'Ink Belt', onBack: exit, game: 'inkbelt',
    actions: [actionBtn('redeal', 'Restart level', () => confirmNew())] });
  const pbar = playBar([
    { id: 'hint', icon: 'bulb', label: 'Hint', onClick: () => hint() },
    { id: 'levels', icon: 'levels', label: 'Levels', onClick: () => showLevels() },
  ]);
  const strip = streakStrip('inkbelt');
  bar.append(strip.el);

  const track = h('div', { class: 'ib-track' });
  const pic = h('canvas', { class: 'ib-pic' });
  const frame = h('div', { class: 'ib-frame' }, pic);
  const board = h('div', { class: 'ib-board' }, track, frame);
  const fx = h('div', { class: 'ib-fx' });
  board.append(fx);
  const area = h('div', { class: 'ib-area' }, board);
  const tray = h('div', { class: 'ib-tray' });
  const queues = h('div', { class: 'ib-queues' });
  const play = h('div', { class: 'ib-play' }, area, h('div', { class: 'ib-lower' }, tray, queues));
  root.append(bar, play, h('div', { class: 'sol-foot game-foot' }, levelSeg, pbar.el));
  const combo = comboBanner(area);
  const paintMarks = () => play.classList.toggle('has-marks', setting('inkMarks'));
  paintMarks();
  const unhear = onSetting((k) => { if (k === 'inkMarks') { paintMarks(); paintPicture(); } });

  const potEls = new Map(); // pot id -> element

  function potEl(p) {
    let el = potEls.get(p.id);
    if (!el) {
      el = h('button', { class: 'ib-pot', 'data-id': p.id, 'aria-label': `${INK_NAMES[p.color]} pot` }, h('b', {}));
      el.style.setProperty('--c', inkVar(p.color));
      el.style.setProperty('--mk', markClip(p.color));
      if (p.color === 4) el.classList.add('dark');
      el.addEventListener('animationend', () => el.classList.remove('hint', 'nope', 'land', 'unwrap'));
      potEls.set(p.id, el);
    }
    // a wrapped pot keeps its colour to itself until it's at the front
    const was = el.classList.contains('wrapped');
    el.classList.toggle('wrapped', !!p.wrap);
    if (was && !p.wrap) { el.classList.remove('unwrap'); void el.offsetWidth; el.classList.add('unwrap'); }
    el.querySelector('b').textContent = p.wrap ? '?' : p.ammo;
    el.setAttribute('aria-label', p.wrap ? 'Wrapped pot' : `${INK_NAMES[p.color]} pot, ${p.ammo} left`);
    return el;
  }

  // The picture is one canvas drawn at the screen's own pixels, every square
  // a whole number of them wide, so no seams or uneven lines at any size or zoom.
  function buildPicture() {
    frame.style.setProperty('--n', S.n);
    frame.classList.toggle('day', day());
    paintPicture();
  }
  function paintPicture() {
    const dpr = devicePixelRatio || 1, cd = Math.round(cell * dpr), side = S.n * cd;
    if (pic.width !== side) pic.width = pic.height = side;
    pic.getContext('2d').clearRect(0, 0, side, side);
    colours = inkColours(day());
    (printed || S.grid).forEach((c, k) => paintCell(k, c));
    if (!printed) (S.acorns || []).forEach(paintAcorn);
  }
  let colours = [];
  const day = () => isNew(S.number, S.from);
  const inkVar = (c) => (day() && DAY[c]) || INK_VARS[c];
  function paintCell(k, c) {
    if (c < 0 || c === ACORN) return;
    const dpr = devicePixelRatio || 1, cd = Math.round(cell * dpr), line = Math.max(1, Math.round(dpr / 2));
    const x = pic.getContext('2d'), marks = setting('inkMarks'), cols = colours;
    {
      const l = (k % S.n) * cd, t = Math.floor(k / S.n) * cd;
      x.fillStyle = cols[c]; x.fillRect(l, t, cd, cd);
      x.fillStyle = 'rgba(29,27,46,.2)';
      x.fillRect(l, t, cd, line); x.fillRect(l, t + cd - line, cd, line);
      x.fillRect(l, t + line, line, cd - 2 * line); x.fillRect(l + cd - line, t + line, line, cd - 2 * line);
      if (marks) { x.fillStyle = c === 4 ? '#f3ebdd' : '#1d1b2e'; markPath(x, c, l + cd * .27, t + cd * .27, cd * .46); x.fill(); }
      // a folded corner shows the colour underneath
      const low = printed ? -1 : S.under?.[k] ?? -1;
      if (low >= 0) {
        const f = Math.max(3, Math.round(cd * .46));
        x.fillStyle = cols[4]; x.beginPath(); x.moveTo(l + cd, t + cd - f - line); x.lineTo(l + cd, t + cd); x.lineTo(l + cd - f - line, t + cd); x.fill();
        x.fillStyle = cols[low]; x.beginPath(); x.moveTo(l + cd, t + cd - f); x.lineTo(l + cd, t + cd); x.lineTo(l + cd - f, t + cd); x.fill();
      }
    }
  }
  // two squares by two: a brown cup with a stalk over a mustard nut
  function paintAcorn(cells) {
    const cd = Math.round(cell * (devicePixelRatio || 1)), x = pic.getContext('2d'), k = cells[0], s = cd * 2;
    const l = (k % S.n) * cd, t = Math.floor(k / S.n) * cd;
    const path = (col, pts) => { x.fillStyle = col; x.beginPath(); pts.forEach(([a, b]) => x.lineTo(l + a * s, t + b * s)); x.fill(); };
    const nut = Array.from({ length: 13 }, (_, i) => { const a = i / 12 * Math.PI; return [.5 + Math.cos(a) * .36, .46 + Math.sin(a) * .48]; });
    const cup = Array.from({ length: 13 }, (_, i) => { const a = Math.PI + i / 12 * Math.PI; return [.5 + Math.cos(a) * .44, .5 + Math.sin(a) * .34]; });
    x.fillStyle = colours[BG]; x.fillRect(l, t, s, s);
    const grow = (pts, d) => pts.map(([a, b]) => [.5 + (a - .5) * d, .5 + (b - .5) * d]);
    path(INK, grow(nut, 1.0)); path('#f2b134', grow(nut, .8));
    path(INK, grow(cup, 1.06)); path('#8a5a3b', grow(cup, .84));
    path(INK, [[.44, .02], [.58, .02], [.56, .2], [.44, .2]]);
  }
  // a printed square pops off the canvas as a little tile of its own
  function popCell(k, color, next = -1) {
    const cd = Math.round(cell * (devicePixelRatio || 1));
    pic.getContext('2d').clearRect((k % S.n) * cd, Math.floor(k / S.n) * cd, cd, cd);
    if (next >= 0) paintCell(k, next);
    if (calm.matches) return;
    const el = h('i', { class: 'ib-cell pop' });
    Object.assign(el.style, { left: (k % S.n) * 100 / S.n + '%', top: Math.floor(k / S.n) * 100 / S.n + '%', background: inkVar(color) });
    frame.append(el);
    setTimeout(() => el.remove(), 170);
  }

  // an acorn drops off the bottom of the board
  const ACORN_ART = '<svg viewBox="0 0 40 40"><g stroke="#1d1b2e" stroke-width="3" stroke-linejoin="round"><path d="M8 18h24q0 14-12 19Q8 32 8 18z" fill="#f2b134"/><path d="M4 19Q5 7 20 7t16 12z" fill="#8a5a3b"/><path d="M20 7V2"/></g></svg>';
  function dropAcorn(cells) {
    const cd = Math.round(cell * (devicePixelRatio || 1)), k = cells[0], cx = k % S.n, cy = Math.floor(k / S.n);
    pic.getContext('2d').clearRect(cx * cd, cy * cd, cd * 2, cd * 2);
    sfx.acorn(); haptic(20);
    if (calm.matches) return;
    const el = h('i', { class: 'ib-acorn', html: ACORN_ART });
    Object.assign(el.style, { left: margin + cx * cell + 'px', top: margin + cy * cell + 'px', width: cell * 2 + 'px', height: cell * 2 + 'px' });
    fx.append(el);
    const fall = board.offsetHeight - margin - cy * cell, way = Math.random() < .5 ? -1 : 1;
    el.animate([
      { transform: 'none', easing: 'cubic-bezier(.2,.7,.4,1)' },
      { transform: `translate(${way * 10}px, -${cell * 1.5}px) rotate(${way * 40}deg) scale(1.5)`, offset: .3, easing: 'cubic-bezier(.5,0,.9,.6)' },
      { transform: `translate(${way * 34}px, ${fall}px) rotate(${way * 260}deg) scale(1.3)` },
    ], { duration: 620 }).finished.then(() => el.remove(), () => el.remove());
  }

  // tray slots and queues are rebuilt from state whenever they change
  function paintTray() {
    tray.replaceChildren(...S.tray.map((p, slot) => {
      const s = h('div', { class: 'ib-slot' });
      if (p) {
        const el = potEl(p);
        el.onclick = () => tapTray(slot);
        s.append(el);
      }
      return s;
    }));
    const used = S.tray.filter(Boolean).length;
    const nowDanger = used >= S.tray.length - 1 && used > 0;
    tray.classList.toggle('danger', nowDanger);
    if (nowDanger && !danger) haptic(25);
    danger = nowDanger;
  }
  function paintQueues() {
    queues.replaceChildren(...S.queues.map((qu, q) => {
      const col = h('div', { class: 'ib-queue' + (qu.length ? '' : ' empty') });
      col.addEventListener('pointerdown', (e) => { e.preventDefault(); tapQueue(q); });
      if (qu[0]?.wrap) delete qu[0].wrap;
      qu.slice(0, SHOW).forEach((p, i) => { const el = potEl(p); el.onclick = null; el.classList.toggle('front', i === 0); col.append(el); });
      if (qu.length > SHOW) col.append(h('span', { class: 'ib-more mono' }, `+${qu.length - SHOW}`));
      return col;
    }));
  }
  function paintStats() {
    const left = leftIn(S);
    paintHint(pbar.btns.hint, hintsLeft(HINTS[S.level], S.hintsUsed));
    stats.innerHTML = `<span><b>level</b>${S.number}</span><span><b>time</b>${fmtTime(S.t)}</span><span><b>left</b>${left}</span>`;
  }
  function paintLevel() { [...levelSeg.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.level === S.level)); }

  // ---------- geometry ----------
  // The belt runs a fixed number of pixels outside the picture, wide enough
  // for the pots, so the squares get all the room that's left.
  let off = 30, margin = 50;
  function fit() {
    const W = area.clientWidth, H = area.clientHeight, side = Math.min(W - 8, H - 8), dpr = devicePixelRatio || 1;
    for (const p of [30, 26, 22, 18]) { // the last two only for big pictures on tiny phones
      pot = p;
      const band = pot + 6;
      off = band / 2 + 5;              // picture edge to belt centre
      margin = off + band / 2 + 4;     // picture edge to board edge
      cell = Math.max(p > 18 ? 1 : 3.5, Math.floor((side - 2 * margin) / S.n * dpr) / dpr); // whole screen pixels
      if (cell >= (p > 26 ? 13 : 6)) break;
    }
    const band = pot + 6, size = S.n * cell + 2 * margin;
    board.style.width = board.style.height = size + 'px';
    board.style.setProperty('--cell', cell + 'px');
    board.style.setProperty('--pot', pot + 'px');
    const t = margin - off - band / 2, sz = S.n * cell + 2 * off + band;
    Object.assign(track.style, { left: t + 'px', top: t + 'px', width: sz + 'px', height: sz + 'px', borderWidth: band + 'px', borderRadius: band + 'px' });
    Object.assign(frame.style, { left: margin + 'px', top: margin + 'px', width: S.n * cell + 'px', height: S.n * cell + 'px' });
    // centring can land the picture between screen pixels; nudge it onto them
    board.style.left = board.style.top = '0px';
    const r = frame.getBoundingClientRect(), snap = (v) => (Math.round(v * dpr) - v * dpr) / dpr;
    board.style.left = snap(r.left) + 'px'; board.style.top = snap(r.top) + 'px';
    if (S.grid) paintPicture();
  }
  // cell units to pixels; the belt's -1 and n+1 lines sit `off` px outside
  const px = (u) => u < 0 ? margin - off : u > S.n ? margin + S.n * cell + off : margin + u * cell;
  function stopXY(pos) {
    const st = stops(S.n), k = Math.floor(pos), f = pos - k;
    const a = st[k % st.length], b = st[(k + 1) % st.length];
    const ax = px(a.x), ay = px(a.y);
    return { x: ax + (px(b.x) - ax) * f, y: ay + (px(b.y) - ay) * f };
  }
  function placeBelt() {
    for (const p of S.belt) {
      const el = potEl(p), { x, y } = stopXY(p.pos);
      el.style.transform = `translate(${x}px, ${y}px)`;
    }
    // pots waiting to get on queue up outside the start corner
    S.gate.forEach((p, i) => {
      const el = potEl(p), a = stops(S.n)[0];
      el.style.transform = `translate(${px(a.x) - (i + 1) * pot * 0.5}px, ${px(a.y) + (i + 1) * pot * 0.35}px)`;
    });
  }
  function adoptBeltEls() {
    for (const p of [...S.belt, ...S.gate]) { const el = potEl(p); el.classList.add('on-belt'); el.onclick = null; board.append(el); }
  }

  // ---------- input ----------
  function tapQueue(q) {
    if (S.over) return;
    if (!S.queues[q].length) return;
    send({ q });
  }
  function tapTray(slot) {
    if (S.over || !S.tray[slot]) return;
    send({ slot });
  }
  function send(where) {
    const from = where.q != null ? potEls.get(S.queues[where.q][0]?.id) : potEls.get(S.tray[where.slot]?.id);
    if (!canLaunch(S)) {
      sfx.nope(); toast('The belt is full');
      if (from) { from.classList.remove('nope'); void from.offsetWidth; from.classList.add('nope'); }
      return;
    }
    const r0 = from?.getBoundingClientRect();
    const p = launch(S, where);
    if (!p) return;
    if (!S.started) { S.started = true; keepFrom('inkbelt', S.level, S.from); startLoop(); }
    sfx.pick();
    const el = potEl(p);
    el.classList.add('on-belt'); el.classList.remove('front'); el.onclick = null;
    board.append(el);
    placeBelt();
    // fly from where it was tapped
    if (r0 && !calm.matches) {
      const r1 = el.getBoundingClientRect();
      el.animate([{ translate: `${r0.left - r1.left}px ${r0.top - r1.top}px` }, { translate: '0 0' }], { duration: 220, easing: 'cubic-bezier(.2,.8,.3,1)' });
    }
    if (where.q != null) paintQueues(); else paintTray();
    paintStats(); save();
  }

  // ---------- loop ----------
  let lastStamp = 0;
  function startLoop() {
    if (raf || closed) return;
    last = performance.now();
    raf = requestAnimationFrame(frameTick);
  }
  let saveClock = 0;
  function frameTick(now) {
    raf = 0;
    if (closed) return;
    // rAF's timestamp can be a touch older than the clock read when the loop
    // started, so never step backwards
    const dt = Math.max(0, Math.min(0.05, (now - last) / 1000)); last = Math.max(last, now);
    const ev = step(S, dt);
    ev.forEach(handle);
    placeBelt();
    saveClock += dt;
    if (saveClock > 1) { saveClock = 0; save(); paintStats(); }
    if (!S.over) raf = requestAnimationFrame(frameTick);
    else paintStats();
  }

  function handle(e) {
    if (e.kind === 'shot') {
      const el = potEls.get(e.pot.id);
      if (el) el.querySelector('b').textContent = e.pot.ammo;
      const now = performance.now();
      if (now - lastStamp > 30) { sfx.stamp(e.pot.shots = (e.pot.shots || 0) + 1); lastStamp = now; }
      shoot(e.pot, e.cell, e.next);
    } else if (e.kind === 'acorn') {
      const at = S;
      setTimeout(() => { if (!closed && S === at) dropAcorn(e.cells); }, calm.matches ? 0 : 120);
    } else if (e.kind === 'done') {
      S.run++; S.best = Math.max(S.best, S.run);
      combo.hit(S.run, { sound: sfx.potDone, buzz: false });
      const el = potEls.get(e.pot.id);
      potEls.delete(e.pot.id);
      if (el) { el.classList.add('gone'); setTimeout(() => el.remove(), 300); }
    } else if (e.kind === 'park') {
      S.parks++; S.run = 0; combo.hide();
      sfx.park();
      const el = potEls.get(e.pot.id);
      const r0 = el?.getBoundingClientRect();
      el?.classList.remove('on-belt'); if (el) el.style.transform = '';
      paintTray();
      if (el && r0 && !calm.matches) {
        const r1 = el.getBoundingClientRect();
        el.animate([{ translate: `${r0.left - r1.left}px ${r0.top - r1.top}px` }, { translate: '0 0' }], { duration: 240, easing: 'cubic-bezier(.2,.8,.3,1)' });
      }
    } else if (e.kind === 'cleared') {
      setTimeout(() => { if (closed || S.won) return; sfx.peak(); haptic(30); toast(`All the ${INK_NAMES[e.color]} is gone`); }, 160);
    } else if (e.kind === 'full') {
      lose(e.pot);
    } else if (e.kind === 'won') {
      setTimeout(win, 450);
    }
    if (e.kind !== 'shot') paintStats();
  }

  // a blob of ink flies from the pot to the square, which then pops
  function shoot(pot, k, next) {
    const el = potEls.get(pot.id);
    const cx = px((k % S.n) + 0.5), cy = px(Math.floor(k / S.n) + 0.5);
    const pos = stopXY(pot.pos ?? stops(S.n).length - 0.01);
    const done = () => popCell(k, pot.color, next);
    if (calm.matches || !el) return done();
    const blob = h('i', { class: 'ib-blob' });
    blob.style.background = inkVar(pot.color);
    fx.append(blob);
    blob.animate([{ transform: `translate(${pos.x}px, ${pos.y}px) scale(.6)` }, { transform: `translate(${cx}px, ${cy}px) scale(1)` }],
      { duration: 110, easing: 'cubic-bezier(.4,0,1,1)' }).finished.then(() => { blob.remove(); done(); }, () => blob.remove());
  }

  // ---------- endings ----------
  function lose(pot) {
    if (ended) return;
    ended = true; combo.hide();
    sfx.nope(); haptic(40);
    tray.classList.remove('shake'); void tray.offsetWidth; tray.classList.add('shake');
    const el = potEls.get(pot.id);
    el?.classList.add('nope');
    save();
    setTimeout(() => {
      const btns = [];
      if (!S.extra) btns.push({ label: 'Extra slot', kind: 'btn--teal', onClick: () => rescue() });
      btns.push({ label: 'Try again', kind: S.extra ? 'btn--teal' : '', deal: true, onClick: () => newRound(S.level, S.number) });
      btns.push({ label: 'Menu', onClick: exit });
      modal({ owner: root, stamp: 'Tray full', title: 'No room to park.',
        body: S.extra ? 'You already used the extra slot on this picture.' : 'You can add one extra slot to the tray, once per picture, and carry on.',
        buttons: btns });
    }, 500);
  }
  function rescue() {
    if (!extraSlot(S)) return;
    ended = false;
    sfx.open();
    const el = potEls.get(S.tray[S.tray.length - 1].id);
    el?.classList.remove('on-belt'); if (el) el.style.transform = '';
    paintTray(); save();
    startLoop();
  }

  function win() {
    if (closed) return;
    ended = true; combo.hide();
    const { rec, isBestTime, isFewest } = recordWin('inkbelt', S.level, S, { time: Math.floor(S.t), fewest: S.parks });
    // (a daily stays on its own number, so trying it again deals the same)
    if (!daily) store.set('inkbelt.next.' + S.level, Math.max(nextNumber(S.level), S.number + 1));
    save();
    const won = S, egg = S.twists?.includes('egg');
    const print = printOf(S.level, S.number, S.from, S.n);
    reprint(print, () => {
    frame.classList.add('done');
    sfx.win(); confetti(); haptic(40);
    if (egg || ANIMAL_NAMES.includes(S.name)) setTimeout(() => { if (!closed) sfx.freed(egg ? 4 : 1); }, 700);
    const r = frame.getBoundingClientRect(), b = board.getBoundingClientRect();
    shatter(fx, r.left - b.left + r.width / 2, r.top - b.top + r.height / 2, 12, cell * 3);
    setTimeout(() => S === won && modal({ owner: root,
      stamp: egg ? 'Hatched' : isBestTime || isFewest ? 'New best' : 'Printed',
      title: egg ? `Level ${S.number}: a ${S.name.toLowerCase()}!` : `Level ${S.number}: ${S.name}, printed.`,
      body: h('div', {},
        framed(print, S.n, { colours: inkColours(day()), label: `Your print: ${S.name}` }),
        h('p', { class: 'mono' }, `${fmtTime(S.t)} · ${S.parks} parked · best run ${S.best}`),
        h('p', {}, `Best (${LEVELS[S.level].label}): ${fmtTime(rec.bestTime)} · ${rec.fewest} parked`),
        h('p', { class: 'mono' }, streakLine(rec))),
      buttons: [{ label: `Level ${nextNumber(S.level)}`, kind: 'btn--teal', deal: true, onClick: () => newRound() },
        daily ? { label: 'Menu', onClick: exit } : { label: 'Levels', onClick: () => showLevels() }],
    }), 1100);
    });
  }
  // The whole picture is pulled once more in full colour, top to bottom, with
  // the roller running down ahead of it.
  function reprint(grid, then) {
    const n = S.n, won = S;
    printed = grid.map(() => -1);
    if (calm.matches) { printed = grid; paintPicture(); return then(); }
    paintPicture();
    const roller = h('i', { class: 'ib-roller' });
    frame.append(roller);
    const ms = 850, t0 = performance.now();
    let row = 0;
    const tick = () => {
      if (closed || S !== won) return roller.remove();
      const f = Math.min(1, (performance.now() - t0) / ms), to = Math.ceil(f * n);
      for (; row < to; row++) {
        for (let k = row * n; k < (row + 1) * n; k++) { printed[k] = grid[k]; paintCell(k, grid[k]); }
        if (row % 2 === 0) sfx.stamp(row / 2);
      }
      roller.style.top = f * 100 + '%';
      if (f < 1) return requestAnimationFrame(tick);
      roller.remove(); then();
    };
    requestAnimationFrame(tick);
  }

  function newRound(level = S.level, number) {
    cancelAnimationFrame(raf); raf = 0;
    if (S.started && !S.won) recordLoss('inkbelt', S.level, S);
    S = fresh(level, number, daily);
    printed = null;
    ended = false; danger = false;
    potEls.forEach(el => el.remove()); potEls.clear(); fx.replaceChildren();
    combo.hide(); frame.classList.remove('done');
    strip.paint(S.level); paintLevel();
    render(); save();
    sfx.shuffle();
    introduce();
  }
  // the first time a new idea turns up, a card says what it does
  function introduce() {
    if (daily || S.started || !S.twists) return;
    const news = unseen('inkbelt', S.twists);
    if (news.length) modal({ owner: root, title: news.map(k => TWISTS[k].name).join(' and '),
      body: h('div', {}, ...news.map(k => h('p', {}, TWISTS[k].note))), buttons: [{ label: 'Got it', kind: 'btn--teal', dismiss: true }] });
  }

  function confirmNew() {
    if (!S.started || S.over) return newRound(S.level, S.number);
    modal({ owner: root, title: 'Restart this level?', body: 'You get a fresh set of pots for the same picture.' + streakWarning('inkbelt', S.level), buttons: [
      { label: 'Restart', kind: 'btn--tomato', onClick: () => newRound(S.level, S.number) },
      { label: 'Keep going', dismiss: true },
    ] });
  }
  function pickLevel(k) {
    sfx.tap();
    store.set('inkbelt.level', k);
    if (k === S.level) return;
    if (!S.started || S.over) return newRound(k);
    modal({ owner: root, title: `Switch to ${LEVELS[k].label}?`, body: 'Each difficulty keeps its own level, so this round ends.' + streakWarning('inkbelt', S.level), buttons: [
      { label: 'Switch', kind: 'btn--tomato', onClick: () => newRound(k) },
      { label: 'Cancel', dismiss: true, onClick: () => store.set('inkbelt.level', S.level) },
    ] });
  }

  function hint() {
    if (S.over) return;
    if (!hintsLeft(HINTS[S.level], S.hintsUsed)) return noHintsLeft(LEVELS[S.level].label);
    sfx.tap();
    const pick = botPick(S);
    // waiting isn't worth a hint, so it doesn't use one up
    if (!pick) { toast(onBelt(S) ? 'Let the belt work for a moment' : 'Any pot will do'); return; }
    S.hintsUsed = (S.hintsUsed || 0) + 1; paintStats(); save();
    const el = potEls.get(pick.p.id);
    if (el) { el.classList.remove('hint'); void el.offsetWidth; el.classList.add('hint'); }
  }

  // ---------- level map ----------
  // Every level reached so far, each with a little print of its picture
  // (solved ones in full colour), plus the next few still to come. Tap one
  // to play or replay it.
  function showLevels() {
    sfx.tap();
    const lv = S.level, next = nextNumber(lv), from = daily ? null : newerFrom('inkbelt', lv);
    const isEgg = (num) => isNew(num, from) && (num - from) % 10 === 9;
    // a few still to come, as far as the next egg
    let last = next + 6;
    while (from != null && !isEgg(last)) last++;
    const newInks = inkColours(), oldInks = inkColours(false), met = new Set();
    const grid = h('div', { class: 'ib-levels' });
    let close = () => {};
    // newest first, so the next level is right at the top
    for (let num = last; num >= 1; num--) {
      const locked = num > next, done = num < next;
      const tile = h('button', { class: 'ib-lv' + (locked ? ' locked' : '') + (done ? ' done' : '') + (num === S.number ? ' here' : ''), 'aria-label': `Level ${num}` });
      if (!locked || isEgg(num)) {
        const scene = pictureFor(lv, num, from), n = 16, g = done ? printOf(lv, num, from, n) : pictureGrid(scene, n, true);
        const c = printCanvas(g, n, { colours: isNew(num, from) ? newInks : oldInks }), x = c.getContext('2d');
        if (!done) { x.fillStyle = 'rgba(243,235,221,.72)'; x.fillRect(0, 0, n, n); }
        else met.add(scene.name);
        tile.append(c);
      }
      if (!locked) {
        tile.addEventListener('click', () => { close(); pickNumber(num); });
      }
      tile.append(h('b', { class: 'mono' }, num));
      grid.append(tile);
    }
    // who has turned up so far on this difficulty
    const count = (names) => `${names.filter(x => met.has(x)).length} of ${names.length}`;
    const animals = from != null && next > from ? h('p', { class: 'mono' }, `Animals ${count(ANIMAL_NAMES)}`, h('br'), `Dragons ${count(DRAGONS.map(d => d.name))}`) : null;
    close = modal({ owner: root, title: `${LEVELS[lv].label} levels`,
      body: h('div', {}, h('p', { class: 'mono' }, `${next - 1} printed · pictures grow as you go`), animals, grid),
      buttons: [{ label: 'Close', dismiss: true }] });
  }
  function pickNumber(num) {
    if (num === S.number && !S.over) return;
    if (!S.started || S.over) return newRound(S.level, num);
    modal({ owner: root, title: `Play level ${num}?`, body: 'This round ends.' + streakWarning('inkbelt', S.level), buttons: [
      { label: 'Play', kind: 'btn--tomato', onClick: () => newRound(S.level, num) },
      { label: 'Keep going', dismiss: true },
    ] });
  }

  // ---------- save / render ----------
  function save() { store.set(KEY, S.won ? null : S); }
  function render() {
    fit(); buildPicture(); paintTray(); paintQueues(); adoptBeltEls(); placeBelt(); paintStats();
  }

  const ro = new ResizeObserver(() => { fit(); placeBelt(); });
  ro.observe(area);
  // zooming or moving to another screen changes how many pixels a square gets
  let zoom;
  const watchZoom = () => {
    zoom?.removeEventListener('change', onZoom);
    zoom = matchMedia(`(resolution: ${devicePixelRatio || 1}dppx)`);
    zoom.addEventListener('change', onZoom);
  };
  function onZoom() { watchZoom(); fit(); placeBelt(); }
  watchZoom();
  paintLevel(); strip.paint(S.level);
  requestAnimationFrame(() => {
    render();
    if (S.over && !S.won && S.lostPot) lose(S.lostPot);
    else if (S.started && !S.over) startLoop();
    else introduce();
  });
  if (!store.get(KEY)) save();

  return () => { closed = true; cancelAnimationFrame(raf); ro.disconnect(); zoom.removeEventListener('change', onZoom); unhear(); strip.dispose(); combo.hide(); save(); };
}
