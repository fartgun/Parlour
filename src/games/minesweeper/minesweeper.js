import { h, topBar, actionBtn, modal, confetti, toast, playBar, setPlayBtn, hintsLeft, paintHint, noHintsLeft } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { icon } from '../../core/icons.js';
import { store, fmtTime, everySecond } from '../../core/store.js';
import { recordWin, recordLoss, streakStrip, streakWarning, streakLine } from '../../core/stats.js';

const LEVELS = {
  easy:   { label: 'Easy',   r: 9,  c: 9,  m: 10 },
  medium: { label: 'Medium', r: 16, c: 16, m: 40 },
  hard:   { label: 'Hard',   r: 30, c: 16, m: 99 }, // tall, so it suits a phone held upright
};
const LONG_PRESS = 320;
// hints per field: each one digs a safe square for you (or points out a wrong flag)
const HINTS = { easy: 5, medium: 3, hard: 2 };

function blank(level) {
  const { r, c, m } = LEVELS[level];
  return { level, r, c, m, mines: null, open: Array(r * c).fill(0), flag: Array(r * c).fill(0), time: 0, state: 'ready', hintsUsed: 0 };
}

export function mount(root, { exit }) {
  let G = store.get('save.minesweeper') || blank(store.get('mines.level', 'easy'));
  let flagMode = false;
  let tick = null;

  const levelSeg = h('div', { class: 'seg' }, ...Object.entries(LEVELS).map(([k, v]) =>
    h('button', { 'data-level': k, onclick: () => pickLevel(k) }, v.label)));
  const play = playBar([
    { id: 'hint', icon: 'bulb', label: 'Hint', onClick: () => hint() },
    { id: 'mode', icon: 'shovel', label: 'Digging', onClick: () => toggleMode() },
  ]);
  const modeBtn = play.btns.mode;
  modeBtn.classList.add('is-flag');
  const { bar, stats } = topBar({ title: 'Mines', onBack: exit, game: 'minesweeper', actions: [actionBtn('redeal', 'New game', () => confirmNew())] });
  const strip = streakStrip('minesweeper');
  bar.append(strip.el);
  const grid = h('div', { class: 'ms-grid' });
  const scroller = h('div', { class: 'ms-scroll' }, h('div', { class: 'ms-frame' }, grid));
  const foot = h('div', { class: 'ms-foot game-foot' }, levelSeg, play.el);
  root.append(bar, scroller, foot);

  const N = (i) => {
    const out = [], y = Math.floor(i / G.c), x = i % G.c;
    for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) {
      if (!dx && !dy) continue;
      const ny = y + dy, nx = x + dx;
      if (ny >= 0 && ny < G.r && nx >= 0 && nx < G.c) out.push(ny * G.c + nx);
    }
    return out;
  };
  const count = (i) => N(i).filter(j => G.mines[j]).length;
  const save = () => store.set('save.minesweeper', G.state === 'playing' ? G : null);

  let cells = [];
  function build() {
    grid.style.setProperty('--cols', G.c);
    grid.style.setProperty('--rows', G.r);
    cells = Array.from({ length: G.r * G.c }, (_, i) => {
      const el = h('button', { class: 'ms-cell', 'data-i': i, 'aria-label': 'cell' });
      return el;
    });
    grid.replaceChildren(...cells);
    fit(); paintAll(); paintStats(); paintControls();
  }

  function fit() {
    // room left after scroller padding, frame padding and 2px grid gaps
    const pad = (el) => { const c = getComputedStyle(el); return [parseFloat(c.paddingLeft) + parseFloat(c.paddingRight), parseFloat(c.paddingTop) + parseFloat(c.paddingBottom)]; };
    const [sx, sy] = pad(scroller), [fx, fy] = pad(scroller.firstChild);
    const W = scroller.clientWidth - sx - fx - (G.c - 1) * 2;
    const H = scroller.clientHeight - sy - fy - (G.r - 1) * 2;
    let s = Math.floor(Math.min(W / G.c, H / G.r, 52));
    // never smaller than a finger (scroll up and down instead), but give a
    // little to avoid scrolling sideways, which loses your place
    const fitsWide = Math.floor(W / G.c);
    s = Math.max(s, fitsWide >= 22 ? Math.min(26, fitsWide) : 26);
    grid.style.setProperty('--cell', s + 'px');
  }

  function placeMines(safe) {
    const banned = new Set([safe, ...N(safe)]);
    const pool = [...Array(G.r * G.c).keys()].filter(i => !banned.has(i));
    G.mines = Array(G.r * G.c).fill(0);
    for (let k = 0; k < G.m; k++) {
      const j = k + Math.floor(Math.random() * (pool.length - k));
      [pool[k], pool[j]] = [pool[j], pool[k]];
      G.mines[pool[k]] = 1;
    }
  }

  function startClock() {
    clearInterval(tick);
    tick = everySecond(() => { G.time++; paintStats(); if (G.time % 5 === 0) save(); });
  }

  function reveal(i) {
    if (G.state === 'won' || G.state === 'lost' || G.open[i] || G.flag[i]) return;
    if (G.state === 'ready') { placeMines(i); G.state = 'playing'; startClock(); }
    if (G.mines[i]) return lose(i);
    // flood fill, remembering distance so the reveal ripples outward
    const order = [], dist = new Map([[i, 0]]), q = [i];
    G.open[i] = 1;
    while (q.length) {
      const j = q.shift(); order.push(j);
      if (count(j) === 0) for (const n of N(j)) {
        if (!G.open[n] && !G.flag[n] && !G.mines[n]) { G.open[n] = 1; dist.set(n, dist.get(j) + 1); q.push(n); }
      }
    }
    order.forEach(j => paint(j, Math.min(dist.get(j), 20) * 22));
    if (order.length > 1) { sfx.cascade(order.length); haptic(14); } else { sfx.dig(count(i)); haptic(6); }
    afterMove();
  }

  function chord(i) {
    const n = count(i);
    const around = N(i);
    if (around.filter(j => G.flag[j]).length !== n) { sfx.nope(); pulse(around.filter(j => !G.open[j] && !G.flag[j])); return; }
    const hit = around.find(j => !G.flag[j] && !G.open[j] && G.mines[j]);
    if (hit != null) return lose(hit);
    around.forEach(j => { if (!G.open[j] && !G.flag[j]) reveal(j); });
  }

  function toggleFlag(i) {
    if (G.open[i] || G.state === 'won' || G.state === 'lost') return;
    G.flag[i] = G.flag[i] ? 0 : 1;
    G.flag[i] ? sfx.flag() : sfx.unflag();
    haptic(G.flag[i] ? 18 : 6);
    paint(i); paintStats(); save();
  }

  // ---------- hints ----------
  // A wrong flag gets pointed out first. Otherwise dig a safe square: one the
  // numbers already give away if there is one, so the hint shows something you
  // could have worked out, else the one with the most open neighbours.
  function hint() {
    if (G.state === 'won' || G.state === 'lost') return;
    if (G.state === 'ready') { sfx.tap(); toast('Dig anywhere. The first dig is always safe.'); return; }
    if (!hintsLeft(HINTS[G.level], G.hintsUsed)) return noHintsLeft(LEVELS[G.level].label);
    const all = [...Array(G.r * G.c).keys()];
    const wrong = all.find(j => G.flag[j] && !G.mines[j]);
    let target = null;
    if (wrong == null) {
      const safe = all.filter(j => !G.open[j] && !G.flag[j] && !G.mines[j]);
      if (!safe.length) return;
      const openAround = (j) => N(j).filter(n => G.open[n]).length;
      const known = provable();
      target = safe.sort((a, b) => known.has(b) - known.has(a) || openAround(b) - openAround(a))[0];
    }
    G.hintsUsed = (G.hintsUsed || 0) + 1;
    sfx.hint();
    if (wrong != null) {
      toast('That flag is wrong');
      cells[wrong].scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
      mark(wrong);
      paintStats(); save();
      return;
    }
    cells[target].scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'smooth' });
    reveal(target);
    mark(target);
    paintStats();
  }
  // Squares the open numbers prove safe. Each number says how many mines sit
  // in its closed squares; where one number's squares lie inside another's,
  // the difference is known too. Repeats until nothing new turns up.
  function provable() {
    const safe = new Set(), mine = new Set();
    for (let again = true; again;) {
      again = false;
      const facts = [];
      G.open.forEach((o, i) => {
        if (!o || !count(i)) return;
        const shut = N(i).filter(j => !G.open[j] && !safe.has(j));
        const left = shut.filter(j => !mine.has(j));
        if (left.length) facts.push({ at: i, s: left, m: count(i) - (shut.length - left.length) });
      });
      const learn = (s, m) => {
        if (m !== 0 && m !== s.length) return;
        s.forEach(j => { const to = m ? mine : safe; if (!to.has(j)) { to.add(j); again = true; } });
      };
      facts.forEach(f => learn(f.s, f.m));
      if (again) continue;
      for (const a of facts) for (const b of facts) {
        if (a === b || a.s.length >= b.s.length || Math.abs(a.at % G.c - b.at % G.c) > 2 || Math.abs(Math.floor(a.at / G.c) - Math.floor(b.at / G.c)) > 2) continue;
        if (a.s.every(j => b.s.includes(j))) learn(b.s.filter(j => !a.s.includes(j)), b.m - a.m);
      }
    }
    return safe;
  }
  function mark(j) { cells[j].classList.remove('hinted'); void cells[j].offsetWidth; cells[j].classList.add('hinted'); setTimeout(() => cells[j].classList.remove('hinted'), 1200); }

  function afterMove() {
    paintStats();
    const safeLeft = G.open.reduce((a, o, i) => a + (!o && !G.mines[i] ? 1 : 0), 0);
    if (safeLeft === 0) win(); else save();
  }

  function lose(i) {
    const was = G; // a new board may be dealt before the last mine has shown
    G.state = 'lost'; clearInterval(tick); save();
    recordLoss('minesweeper', G.level, G);
    G.open[i] = 1; paint(i); cells[i].classList.add('ms-boom');
    sfx.boom(); haptic(120);
    scroller.classList.add('ms-shake');
    const rest = G.mines.map((m, j) => m && j !== i ? j : -1).filter(j => j >= 0)
      .sort((a, b) => dist(a, i) - dist(b, i));
    rest.forEach((j, k) => setTimeout(() => { if (G === was && !G.flag[j]) { G.open[j] = 1; paint(j); if (k % 6 === 0) sfx.dig(0); } }, 300 + k * 35));
    G.flag.forEach((f, j) => { if (f && !G.mines[j]) cells[j].classList.add('ms-wrong'); });
    setTimeout(() => G === was && modal({ owner: root,
      stamp: 'Boom', title: 'Dug a mine.', body: h('div', {}, h('p', { class: 'mono' }, fmtTime(G.time)), h('p', {}, 'Streak reset.')),
      buttons: [{ label: 'Try again', kind: 'btn--tomato', deal: true, onClick: () => newGame() }, { label: 'Look at board', dismiss: true }],
    }), 700 + rest.length * 35);
  }
  const dist = (a, b) => Math.hypot(a % G.c - b % G.c, Math.floor(a / G.c) - Math.floor(b / G.c));

  function win() {
    const was = G;
    G.state = 'won'; clearInterval(tick); save();

    G.mines.forEach((m, j) => { if (m && !G.flag[j]) { G.flag[j] = 1; paint(j); } });
    paintStats();
    const { rec, isBestTime } = recordWin('minesweeper', G.level, G, { time: G.time });
    sfx.win(); confetti(); haptic(40);
    setTimeout(() => G === was && modal({ owner: root,
      stamp: isBestTime ? 'New best' : 'Clear', title: 'Field cleared.',
      body: h('div', {}, h('p', { class: 'mono' }, fmtTime(G.time)), h('p', {}, `Best on ${LEVELS[G.level].label}: ${fmtTime(rec.bestTime)}`), h('p', { class: 'mono' }, streakLine(rec))),
      buttons: [{ label: 'Again', kind: 'btn--teal', deal: true, onClick: () => newGame() }, { label: 'Menu', onClick: exit }],
    }), 900);
  }

  function newGame(level = G.level) {
    clearInterval(tick);
    if (G.state === 'playing') recordLoss('minesweeper', G.level, G);
    G = blank(level); store.set('mines.level', level);
    strip.paint(level);
    scroller.classList.remove('ms-shake');
    save(); build(); sfx.shuffle();
    cells.forEach((el, i) => { el.style.animationDelay = (Math.floor(i / G.c) + i % G.c) * 12 + 'ms'; el.classList.add('ms-in'); });
  }

  function pickLevel(k) {
    sfx.tap();
    if (k === G.level && G.state === 'ready') return;
    if (G.state !== 'playing') return newGame(k);
    modal({ owner: root, title: `Switch to ${LEVELS[k].label}?`, body: 'This field will be abandoned.' + streakWarning('minesweeper', G.level), buttons: [
      { label: 'Switch', kind: 'btn--tomato', onClick: () => newGame(k) }, { label: 'Cancel', dismiss: true }] });
  }
  function confirmNew() {
    if (G.state !== 'playing') return newGame();
    modal({ owner: root, title: 'New field?', body: 'This field will be abandoned.' + streakWarning('minesweeper', G.level), buttons: [
      { label: 'New field', kind: 'btn--tomato', onClick: () => newGame() }, { label: 'Keep digging', dismiss: true }] });
  }
  function toggleMode() { flagMode = !flagMode; sfx.tap(); haptic(5); paintControls(); }

  // ---------- painting ----------
  function paint(i, delay = 0) {
    const el = cells[i], was = G;
    el.setAttribute('aria-label', `Row ${Math.floor(i / G.c) + 1}, column ${i % G.c + 1}, ` + (!G.open[i] ? (G.flag[i] ? 'flagged' : 'covered') : G.mines?.[i] ? 'mine' : count(i) || 'clear'));
    if (G.open[i]) {
      const apply = () => {
        el.className = 'ms-cell is-open'; el.style.animationDelay = '';
        if (G.mines && G.mines[i]) { el.classList.add('is-mine'); el.innerHTML = '<i class="ms-mine"></i>'; return; }
        const n = count(i);
        el.textContent = n || '';
        if (n) el.dataset.n = n;
      };
      if (delay) setTimeout(() => { if (G === was) apply(); }, delay);
      else apply();
    } else {
      el.className = 'ms-cell' + (G.flag[i] ? ' is-flag' : '');
      el.innerHTML = G.flag[i] ? icon.flag : '';
    }
  }
  function paintAll() { cells.forEach((_, i) => paint(i)); }
  function paintStats() {
    const left = G.m - G.flag.reduce((a, b) => a + b, 0);
    stats.innerHTML = `<span><b>mines</b>${left}</span><span><b>time</b>${fmtTime(G.time)}</span>`;
    paintHint(play.btns.hint, hintsLeft(HINTS[G.level], G.hintsUsed));
    play.btns.hint.disabled = G.state === 'won' || G.state === 'lost';
  }
  function paintControls() {
    [...levelSeg.children].forEach(b => b.setAttribute('aria-pressed', b.dataset.level === G.level));
    setPlayBtn(modeBtn, { icon: flagMode ? 'flag' : 'shovel', label: flagMode ? 'Flagging' : 'Digging' });
    modeBtn.setAttribute('aria-pressed', flagMode);
  }
  function pulse(list) { list.forEach(j => { cells[j].classList.remove('pulse'); void cells[j].offsetWidth; cells[j].classList.add('pulse'); }); }

  // ---------- input ----------
  let press = null;
  grid.addEventListener('contextmenu', (e) => e.preventDefault());
  grid.addEventListener('pointerdown', (e) => {
    const el = e.target.closest('.ms-cell'); if (!el) return;
    const i = +el.dataset.i;
    if (e.button === 2) { toggleFlag(i); return; }
    el.classList.add('is-down');
    press = { i, el, x: e.clientX, y: e.clientY, long: false };
    press.timer = setTimeout(() => {
      if (!press) return;
      press.long = true; el.classList.remove('is-down');
      if (!G.open[i]) flagMode ? reveal(i) : toggleFlag(i);
    }, LONG_PRESS);
  });
  const cancel = () => { if (press) { clearTimeout(press.timer); press.el.classList.remove('is-down'); press = null; } };
  grid.addEventListener('pointermove', (e) => { if (press && Math.hypot(e.clientX - press.x, e.clientY - press.y) > 10) cancel(); });
  grid.addEventListener('pointercancel', cancel);
  grid.addEventListener('pointerleave', cancel);
  grid.addEventListener('pointerup', (e) => {
    if (!press || e.button === 2) return;
    const { i, long } = press; cancel();
    if (long) return;
    if (G.open[i]) { if (G.state === 'playing' && count(i)) chord(i); return; }
    flagMode ? toggleFlag(i) : reveal(i);
  });

  const ro = new ResizeObserver(() => fit());
  ro.observe(scroller);
  strip.paint(G.level);
  requestAnimationFrame(() => { build(); if (G.state === 'playing') startClock(); });

  return () => { clearInterval(tick); ro.disconnect(); strip.dispose(); save(); };
}
