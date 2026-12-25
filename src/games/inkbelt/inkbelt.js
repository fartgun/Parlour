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
import { INK_VARS, INK_NAMES, pictureGrid } from './pictures.js';
import { sceneFor } from './scenes.js';
import { stops, LEVELS, sizeFor, newGame, launch, step, canLaunch, onBelt, botPick, extraSlot } from './belt.js';

const KEY = 'save.inkbelt';
const SHOW = 2;            // pots shown per queue
const calm = matchMedia('(prefers-reduced-motion: reduce)');

// Levels go on and on: each difficulty keeps its own level number, and the
// pictures come round in order, each a little different every time.
const HINTS = { easy: null, medium: 5, hard: 3 };
const nextNumber = (level) => store.get('inkbelt.next.' + level, 1);
function fresh(level, number = nextNumber(level)) {
  return { ...newGame(level, number), parks: 0, run: 0, best: 0, started: false, hintsUsed: 0 };
}

export function mount(root, { exit }) {
  let S = store.get(KEY);
  if (!S || !S.name) S = fresh(store.get('inkbelt.level', 'easy')); // saves from before levels grew are dropped
  let closed = false, raf = 0, last = 0, cell = 24, pot = 30, danger = false, ended = false;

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
      el.style.setProperty('--c', INK_VARS[p.color]);
      el.style.setProperty('--mk', markClip(p.color));
      if (p.color === 4) el.classList.add('dark');
      el.addEventListener('animationend', () => el.classList.remove('hint', 'nope', 'land'));
      potEls.set(p.id, el);
    }
    el.querySelector('b').textContent = p.ammo;
    el.setAttribute('aria-label', `${INK_NAMES[p.color]} pot, ${p.ammo} left`);
    return el;
  }

  // The picture is one canvas drawn at the screen's own pixels, every square
  // a whole number of them wide, so no seams or uneven lines at any size or zoom.
  function buildPicture() {
    frame.style.setProperty('--n', S.n);
    paintPicture();
  }
  function paintPicture() {
    const dpr = devicePixelRatio || 1, cd = Math.round(cell * dpr), side = S.n * cd;
    if (pic.width !== side) pic.width = pic.height = side;
    const x = pic.getContext('2d'), css = getComputedStyle(frame);
    const cols = INK_VARS.map(v => css.getPropertyValue(v.slice(4, -1)).trim());
    const line = Math.max(1, Math.round(dpr / 2));
    x.clearRect(0, 0, side, side);
    const marks = setting('inkMarks');
    S.grid.forEach((c, k) => {
      if (c < 0) return;
      const l = (k % S.n) * cd, t = Math.floor(k / S.n) * cd;
      x.fillStyle = cols[c]; x.fillRect(l, t, cd, cd);
      x.fillStyle = 'rgba(29,27,46,.2)';
      x.fillRect(l, t, cd, line); x.fillRect(l, t + cd - line, cd, line);
      x.fillRect(l, t + line, line, cd - 2 * line); x.fillRect(l + cd - line, t + line, line, cd - 2 * line);
      if (marks) { x.fillStyle = c === 4 ? '#f3ebdd' : '#1d1b2e'; markPath(x, c, l + cd * .27, t + cd * .27, cd * .46); x.fill(); }
    });
  }
  // a printed square pops off the canvas as a little tile of its own
  function popCell(k, color) {
    const cd = Math.round(cell * (devicePixelRatio || 1));
    pic.getContext('2d').clearRect((k % S.n) * cd, Math.floor(k / S.n) * cd, cd, cd);
    if (calm.matches) return;
    const el = h('i', { class: 'ib-cell pop' });
    Object.assign(el.style, { left: (k % S.n) * 100 / S.n + '%', top: Math.floor(k / S.n) * 100 / S.n + '%', background: INK_VARS[color] });
    frame.append(el);
    setTimeout(() => el.remove(), 170);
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
      qu.slice(0, SHOW).forEach((p, i) => { const el = potEl(p); el.onclick = null; el.classList.toggle('front', i === 0); col.append(el); });
      if (qu.length > SHOW) col.append(h('span', { class: 'ib-more mono' }, `+${qu.length - SHOW}`));
      return col;
    }));
  }
  function paintStats() {
    const left = S.grid.filter(c => c >= 0).length;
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
    for (const p of [30, 26]) {
      pot = p;
      const band = pot + 6;
      off = band / 2 + 5;              // picture edge to belt centre
      margin = off + band / 2 + 4;     // picture edge to board edge
      cell = Math.max(6, Math.floor((side - 2 * margin) / S.n * dpr) / dpr); // whole screen pixels
      if (cell >= 13) break;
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
    if (!S.started) { S.started = true; startLoop(); }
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
      shoot(e.pot, e.cell);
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
  function shoot(pot, k) {
    const el = potEls.get(pot.id);
    const cx = px((k % S.n) + 0.5), cy = px(Math.floor(k / S.n) + 0.5);
    const pos = stopXY(pot.pos ?? stops(S.n).length - 0.01);
    const done = () => popCell(k, pot.color);
    if (calm.matches || !el) return done();
    const blob = h('i', { class: 'ib-blob' });
    blob.style.background = INK_VARS[pot.color];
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
      btns.push({ label: 'Try again', kind: S.extra ? 'btn--teal' : '', onClick: () => newRound(S.level, S.number) });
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
    store.set('inkbelt.next.' + S.level, Math.max(nextNumber(S.level), S.number + 1));
    save();
    frame.classList.add('done');
    sfx.win(); confetti(); haptic(40);
    const r = frame.getBoundingClientRect(), b = board.getBoundingClientRect();
    shatter(fx, r.left - b.left + r.width / 2, r.top - b.top + r.height / 2, 12, cell * 3);
    setTimeout(() => modal({ owner: root,
      stamp: isBestTime || isFewest ? 'New best' : 'Printed',
      title: `Level ${S.number}: ${S.name}, printed.`,
      body: h('div', {},
        h('p', { class: 'mono' }, `${fmtTime(S.t)} · ${S.parks} parked · best run ${S.best}`),
        h('p', {}, `Best (${LEVELS[S.level].label}): ${fmtTime(rec.bestTime)} · ${rec.fewest} parked`),
        h('p', { class: 'mono' }, streakLine(rec))),
      buttons: [{ label: `Level ${nextNumber(S.level)}`, kind: 'btn--teal', onClick: () => newRound() }, { label: 'Levels', onClick: () => showLevels() }],
    }), 900);
  }

  function newRound(level = S.level, number) {
    cancelAnimationFrame(raf); raf = 0;
    if (S.started && !S.won) recordLoss('inkbelt', S.level, S);
    S = fresh(level, number);
    ended = false; danger = false;
    potEls.forEach(el => el.remove()); potEls.clear(); fx.replaceChildren();
    combo.hide(); frame.classList.remove('done');
    strip.paint(S.level); paintLevel();
    render(); save();
    sfx.shuffle();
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
    const lv = S.level, next = nextNumber(lv), last = next + 6;
    const cols = ['#e8462b', '#0e7c7b', '#f2b134', '#9c8fd6', '#1d1b2e', '#dccdb2'];
    const grid = h('div', { class: 'ib-levels' });
    let close = () => {};
    // newest first, so the next level is right at the top
    for (let num = last; num >= 1; num--) {
      const locked = num > next, done = num < next;
      const tile = h('button', { class: 'ib-lv' + (locked ? ' locked' : '') + (done ? ' done' : '') + (num === S.number ? ' here' : ''), 'aria-label': `Level ${num}` });
      if (!locked) {
        const scene = sceneFor(num), n = 16, g = pictureGrid(scene, n, true);
        const c = h('canvas', { width: n, height: n }), x = c.getContext('2d');
        g.forEach((v, k) => { x.fillStyle = cols[v]; x.fillRect(k % n, Math.floor(k / n), 1, 1); });
        if (!done) { x.fillStyle = 'rgba(243,235,221,.72)'; x.fillRect(0, 0, n, n); }
        tile.append(c);
        tile.addEventListener('click', () => { close(); pickNumber(num); });
      }
      tile.append(h('b', { class: 'mono' }, num));
      grid.append(tile);
    }
    close = modal({ owner: root, title: `${LEVELS[lv].label} levels`,
      body: h('div', {}, h('p', { class: 'mono' }, `${next - 1} printed · pictures grow as you go`), grid),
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
  });
  if (!store.get(KEY)) save();

  return () => { closed = true; cancelAnimationFrame(raf); ro.disconnect(); zoom.removeEventListener('change', onZoom); unhear(); strip.dispose(); combo.hide(); save(); };
}
