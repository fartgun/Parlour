// The shared parts of the arcade and sports games: a canvas that fits any
// phone, a steady clock, touch and keys in the game's own units, pausing,
// animal sprites, and paper bits that fly about. The top bar, saves, records
// and cards still come from core/shell.js.
//
// A game keeps its rules in rules.js as plain functions on a plain object `S`
// (saved as it is), and gives this file:
//   id, title, noun, levels, exit, intro   as for gameShell()
//   wide, tall         the size of the board in the game's own units
//   fresh(level, seed) a new S; `fits(S)` says if a saved one can be used
//   step(S)            one tick (`hz` a second, 120 unless told otherwise)
//   draw(p, S)         draw everything that moves; `ground(p, S)` what doesn't
//   down, move, up     (x, y) in board units; `key(name, down)` true if used
//   live: true         it moves by itself, so it waits for a tap to start and
//                      can be paused; other games only run while `busy(S)`
//   start, startSub    what the waiting card says
//   free: true         nothing can be lost
//   many: true         several fingers at once; `cancel(e)` then says which went
//   head               an element above the board (see scoreboard())
import { h } from './ui.js';
import { sfx, haptic } from './audio.js';
import { onSetting } from './settings.js';
import { gameShell, loadGame } from './shell.js';
import { animalParts, animalSVG } from './cardbacks.js';
import { critterAgainst } from './critters.js';
import { readInks, mix, inked } from './inks.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const TAU = Math.PI * 2;
const RESUME = 650;   // ms to find the board again after a pause
const MOST_BITS = 150;

export function arcade(root, o) {
  const W = o.wide, H = o.tall, V = o.v || 1, TICK = 1000 / (o.hz || 120);
  const fresh = (level) => { const seed = Math.floor(Math.random() * 2 ** 31); return { v: V, level, S: o.fresh(level, seed), time: 0, state: 'ready', hintsUsed: 0, undosUsed: 0 }; };
  let G = loadGame(o.id, g => g.v === V && !!g.S && (!o.fits || o.fits(g.S)), fresh);
  let paused = o.live && G.state === 'playing', grace = 0, coast = 0;
  let u = 3, dpr = 1, sharp = 2.75, inks = readInks(), raf = 0, before = 0, owed = 0, slow = 0, frames = 0, pointer = null;

  const under = h('canvas', { class: 'ar-canvas', 'aria-hidden': 'true' });
  const over = h('canvas', { class: 'ar-canvas', tabindex: '0', role: 'img', 'aria-label': o.title + '. ' + (o.aria || '') });
  const noteHead = h('strong', {}), noteSub = h('span', {});
  const note = h('div', { class: 'ar-note panel', hidden: true }, noteHead, noteSub);
  const board = h('div', { class: 'ar-board' }, under, over, note);
  const field = h('div', { class: 'ar-field ar-' + o.id }, o.head || null, board);

  const sh = gameShell(root, {
    id: o.id, title: o.title, noun: o.noun, levels: o.levels, exit: o.exit, field, intro: o.intro?.map(s => ({ ...s, art: `<span class="intro-lit">${s.art}</span>` })), free: o.free,
    game: () => G, fresh: (lv) => { G = fresh(lv); },
    hints: o.hints, onHint: o.onHint && (() => { const r = o.onHint(G.S); wake(); return r; }),
    extra: [...(o.live ? [{ id: 'pause', icon: 'pause', label: 'Pause', onClick: () => { sfx.tap(); if (G.state === 'playing') setPaused(!paused); else if (G.state === 'ready') begin(); } }] : []), ...(o.extra || [])],
    stats: () => o.stats(G.S, G),
    paused: () => paused || grace > 0 || carded(),
    onNew: () => { paused = false; grace = coast = owed = 0; fx.clear(); o.onNew?.(G.S); ground(); paintNote(); wake(); },
    onPaint: () => { if (sh?.play?.btns.pause) sh.play.btns.pause.disabled = !sh.live(); o.onPaint?.(G.S, G); },
  });
  const carded = () => !!document.querySelector('.modal-wrap:not(.out)');

  // ---------- waiting, pausing ----------
  function paintNote() {
    const text = !o.live ? null : G.state === 'ready' ? [o.start || 'Tap to start', o.startSub || ''] : paused && G.state === 'playing' ? ['Paused', 'Tap to carry on'] : null;
    note.hidden = !text;
    if (text) { noteHead.textContent = text[0]; noteSub.textContent = text[1]; noteSub.hidden = !text[1]; }
  }
  function setPaused(on) {
    if (paused === on || G.state !== 'playing') return;
    paused = on; if (!on) grace = RESUME;
    if (on) { pointer = null; fingers.clear(); o.cancel?.(); sh.save(); }
    paintNote(); wake();
  }
  function begin() { sh.start(); paintNote(); sh.paint(); wake(); }

  // ---------- drawing ----------
  const pictures = new Map();
  const pen = (canvas) => {
    const c = canvas.getContext('2d');
    const p = {
      c, W, H, TAU, get inks() { return inks; }, get u() { return u; }, mix, get calm() { return calm.matches; },
      px: (n) => n / u,
      ink: (n) => inks[n] || n,
      line(w = 2.5, col = 'cb-ink') { c.lineWidth = w / u; c.strokeStyle = p.ink(col); c.stroke(); },
      fill(col, w = 2.5) { if (col) { c.fillStyle = p.ink(col); c.fill(); } if (w) p.line(w); },
      disc(x, y, r, col, w = 2.5) { c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); p.fill(col, w); },
      oval(x, y, rx, ry, col, w = 2.5, turn = 0) { c.beginPath(); c.ellipse(x, y, Math.max(0, rx), Math.max(0, ry), turn, 0, TAU); p.fill(col, w); },
      box(x, y, bw, bh, r, col, w = 2.5) { c.beginPath(); c.roundRect(x, y, bw, bh, r); p.fill(col, w); },
      shape(pts, col, w = 2.5) { c.beginPath(); pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); c.closePath(); p.fill(col, w); },
      path(pts, w = 2.5, col = 'cb-ink') { c.beginPath(); pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](x, y)); p.line(w, col); },
      at(x, y, turn, fn, sx = 1, sy = sx) { c.save(); c.translate(x, y); if (turn) c.rotate(turn); if (sx !== 1 || sy !== 1) c.scale(sx, sy); fn(); c.restore(); },
      // halftone: rows of dots, the house way to shade
      dots(x, y, bw, bh, col, gap = 7, r = 1.4) {
        const g = gap / u, R = r / u; c.fillStyle = p.ink(col); c.beginPath();
        for (let j = 0, yy = y + g / 2; yy < y + bh; yy += g, j++) for (let xx = x + (j % 2 ? g : g / 2); xx < x + bw; xx += g) { c.moveTo(xx + R, yy); c.arc(xx, yy, R, 0, TAU); }
        c.fill();
      },
      words(text, x, y, size, col = 'cb-ink', { font = 'Bricolage', weight = 800, align = 'center', ring = null } = {}) {
        c.font = `${weight} ${size}px ${font}, sans-serif`; c.textAlign = align; c.textBaseline = 'middle';
        if (ring) { c.lineWidth = 5 / u; c.strokeStyle = p.ink(ring); c.lineJoin = 'round'; c.strokeText(text, x, y); }
        c.fillStyle = p.ink(col); c.fillText(text, x, y);
      },
      // an SVG drawing printed once at the size it's used, then stamped
      pic(key, svg, x, y, size, { turn = 0, flip = false, sx = 1, sy = 1, a = 1 } = {}) {
        const px = Math.max(8, Math.round(size * u * dpr)), id = key + '@' + px;
        let img = pictures.get(id);
        if (!img) {
          if (pictures.size > 80) pictures.clear();
          const made = document.createElement('canvas'); made.width = made.height = px;
          pictures.set(id, img = { made, ready: false });
          const el = new Image();
          el.onload = () => { made.getContext('2d').drawImage(el, 0, 0, px, px); img.ready = true; if (canvas === under) ground(); wake(); };
          el.src = 'data:image/svg+xml,' + encodeURIComponent(inked(svg, inks).replace('<svg ', `<svg xmlns="http://www.w3.org/2000/svg" width="${px}" height="${px}" `));
        }
        if (!img.ready) return;
        c.save(); c.translate(x, y); if (turn) c.rotate(turn); c.scale((flip ? -1 : 1) * sx, sy); if (a !== 1) c.globalAlpha = a;
        c.drawImage(img.made, -size / 2, -size / 2, size, size); c.restore();
      },
      animal: (name, x, y, size, opt) => p.pic('a-' + name, animalSVG(name), x, y, size, opt),
      // just the animal's outline, for a coloured body under its details
      animalBox: (name) => animalParts(name),
    };
    return p;
  };
  const P0 = pen(under), P = pen(over);
  const reset = (c) => { c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, over.width, over.height); c.setTransform(u * dpr, 0, 0, u * dpr, 0, 0); c.lineCap = c.lineJoin = 'round'; c.globalAlpha = 1; };
  function ground() { reset(P0.c); o.ground?.(P0, G.S); }
  function fit() {
    const cs = getComputedStyle(field), w = field.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const taken = o.head ? o.head.offsetHeight + parseFloat(cs.rowGap || 0) : 0;
    const t = field.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom) - taken - 6;
    u = Math.max(.5, Math.min((w - 6) / W, t / H, (o.most || 720) / H));
    dpr = Math.min(sharp, window.devicePixelRatio || 1);
    const bw = Math.round(W * u), bh = Math.round(H * u);
    board.style.width = bw + 'px'; board.style.height = bh + 'px';
    if (o.head) o.head.style.width = Math.min(w, Math.max(bw, 300)) + 'px';
    for (const c of [under, over]) { c.width = Math.round(bw * dpr); c.height = Math.round(bh * dpr); c.style.width = bw + 'px'; c.style.height = bh + 'px'; }
    pictures.clear(); ground(); paint();
  }

  // ---------- paper bits, words, rings and shakes ----------
  let bits = [], said = [], rings = [], shake = 0;
  const fx = {
    spray(x, y, n, col, { force = 1, size = 1, up = 0 } = {}) {
      if (calm.matches) n = Math.min(n, 3);
      const k = W / 100;
      for (let i = 0; i < n && bits.length < MOST_BITS; i++) {
        const a = Math.random() * TAU, v = (12 + Math.random() * 34) * force * k;
        bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - up * 30 * k, t: .35 + Math.random() * .35, r: (.7 + Math.random() * .9) * size * k, col: Array.isArray(col) ? col[i % col.length] : col, a: a * 3, round: i % 3 === 0 });
      }
    },
    // `hold` keeps the words where they are, for that many times as long
    say(x, y, text, col = 'mustard', size = 7, hold = 0) { const s = { x, y, text: String(text), col, size: size * W / 100, t: 1, hold }; if (said.length < 12) said.push(s); return s; },
    ring(x, y, r, col = 'mustard') { if (rings.length < 20) rings.push({ x, y, r, col, t: 1 }); },
    shake(n = 1) { if (!calm.matches) shake = Math.max(shake, n * .3); },
    clear() { bits = []; said = []; rings = []; shake = 0; },
    get busy() { return bits.length + said.length + rings.length > 0 || shake > 0; },
  };
  function moveFx(dt) {
    const k = W / 100;
    for (const b of bits) { b.t -= dt; b.x += b.vx * dt; b.y += b.vy * dt; b.vy += 90 * k * dt; b.a += dt * 6; }
    for (const s of said) { s.t -= dt * 1.15 / (s.hold || 1); if (!s.hold) s.y -= dt * 12 * k; }
    for (const r of rings) r.t -= dt * 2.6;
    bits = bits.filter(b => b.t > 0); said = said.filter(s => s.t > 0); rings = rings.filter(r => r.t > 0);
    shake = Math.max(0, shake - dt);
  }
  function drawFx() {
    const c = P.c;
    for (const r of rings) { c.globalAlpha = Math.min(1, r.t * 1.6); c.beginPath(); c.arc(r.x, r.y, r.r * (1.25 - r.t * .9), 0, TAU); P.line(4, r.col); }
    c.globalAlpha = 1;
    for (const b of bits) { c.save(); c.translate(b.x, b.y); c.rotate(b.a); c.fillStyle = P.ink(b.col); if (b.round) { c.beginPath(); c.arc(0, 0, b.r, 0, TAU); c.fill(); } else c.fillRect(-b.r, -b.r * .6, b.r * 2, b.r * 1.2); c.restore(); }
    for (const s of said) {
      const pop = s.t > .85 ? 1 + (s.t - .85) * 3 : 1;
      c.globalAlpha = Math.min(1, s.t * 2.5); c.font = `800 ${s.size}px Bricolage, sans-serif`;
      const half = c.measureText(s.text).width / 2 + 2 / u;
      P.at(Math.max(half, Math.min(W - half, s.x)), Math.max(s.size, s.y), 0, () => P.words(s.text, 0, 0, s.size, s.col, { ring: 'cb-ink' }), pop);
    }
    c.globalAlpha = 1;
  }

  // ---------- the clock ----------
  function paint() {
    reset(P.c);
    if (shake > 0) { const s = shake * 9 / u; P.c.translate((Math.random() - .5) * 2 * s, (Math.random() - .5) * 2 * s); }
    o.draw(P, G.S, G); drawFx();
  }
  const moving = () => coast > 0 || (sh.live() && (o.live ? G.state === 'playing' && !paused : o.busy(G.S)));
  function wake() { if (!raf && !sh.closed()) { before = 0; raf = requestAnimationFrame(frame); } }
  function frame(t) {
    raf = 0;
    if (sh.closed()) return;
    const dt = before ? Math.min(60, t - before) : 0, gap = before ? t - before : 0; before = t;
    const held = carded();
    if (!held) {
      if (grace > 0) grace -= dt;
      else if (moving()) {
        owed += dt;
        while (owed >= TICK && moving()) { owed -= TICK; if (coast > 0) coast -= TICK; o.step(G.S, G); }
      } else owed = 0;
      moveFx(dt / 1000);
    }
    if (!held || !moving()) paint();
    // a phone that can't keep up gets a coarser print, which is far less to draw
    if (gap && gap < 200) { slow = slow * .95 + gap * .05; if (++frames > 90 && slow > 24 && dpr > 1.25) { sharp = dpr > 2 ? 1.75 : 1.25; frames = 0; fit(); } }
    if (moving() || grace > 0 || fx.busy) raf = requestAnimationFrame(frame);
  }

  // ---------- hands ----------
  const fingers = new Set();
  const spot = (e) => { const r = over.getBoundingClientRect(); return [(e.clientX - r.left) / u, (e.clientY - r.top) / u]; };
  field.addEventListener('pointerdown', (e) => {
    if (e.target.closest('button') || (pointer != null && !o.many) || !sh.live() || (e.pointerType === 'mouse' && e.button)) return;
    e.preventDefault(); board.classList.add('by-hand'); over.focus({ preventScroll: true });
    if (paused) { setPaused(false); return; }
    pointer = e.pointerId; fingers.add(e.pointerId);
    try { field.setPointerCapture(e.pointerId); } catch { /* pointer already gone */ }
    if (o.live && G.state === 'ready') { begin(); if (o.startOnly) { pointer = null; return; } }
    o.down?.(...spot(e), e); wake();
  });
  field.addEventListener('pointermove', (e) => {
    if (o.many ? fingers.has(e.pointerId) : e.pointerId === pointer) { o.move?.(...spot(e), e); wake(); }
    else if (pointer == null && e.pointerType === 'mouse' && o.hover && sh.live() && !paused) { o.hover(...spot(e)); wake(); }
  });
  const lift = (e, gone) => { if (!fingers.delete(e.pointerId) || (!o.many && e.pointerId !== pointer)) return; if (!fingers.size || !o.many) pointer = null; if (gone) o.cancel?.(e); else o.up?.(...spot(e), e); wake(); };
  field.addEventListener('pointerup', (e) => lift(e, false));
  field.addEventListener('pointercancel', (e) => lift(e, true));
  const held = new Set();
  function onKey(e) {
    const down = e.type === 'keydown', k = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    if (!down) { if (held.delete(k)) o.key?.(k, false); return; }
    board.classList.remove('by-hand');
    if (e.ctrlKey || e.metaKey || e.altKey || !sh.live() || carded()) return;
    if ((k === ' ' || k === 'Enter') && e.target.closest?.('button, a')) return;
    if (o.live && (k === 'p' || (paused && (k === ' ' || k === 'Enter')))) { e.preventDefault(); if (!e.repeat) { if (G.state === 'ready') begin(); else setPaused(!paused); } return; }
    if (paused || !o.keys?.includes(k)) return;
    e.preventDefault();
    if (e.repeat && !o.repeats) return;
    if (o.live && G.state === 'ready') { begin(); if (o.startOnly) return; }
    held.add(k); o.key(k, true); wake();
  }
  document.addEventListener('keydown', onKey); document.addEventListener('keyup', onKey);
  const onHide = () => { if (!document.hidden) return wake(); if (o.live) setPaused(true); if (sh.live()) sh.save(); };
  document.addEventListener('visibilitychange', onHide);
  const offInks = onSetting((key) => { if (key === 'theme') { inks = readInks(); fit(); } });
  const ro = new ResizeObserver(fit);

  const A = {
    sh, fx, field, board, wake, ground, fit, begin, pen: P0,
    fresh: () => sh.newGame(),
    pause: () => setPaused(true),
    get S() { return G.S; }, get G() { return G; }, get level() { return G.level; }, get paused() { return paused; },
    live: () => sh.live(),
    // start the clock in a game that waits for your move
    touch() { if (G.state === 'ready') { sh.start(); sh.paint(); } },
    stats: () => sh.paintStats(), save: () => sh.save(), paint: () => sh.paint(),
    win(x) { if (!sh.live()) return; coast = x.coast || 0; sh.win(x); wake(); },
    lose(x) { if (!sh.live()) return; coast = x.coast || 0; sh.lose(x); wake(); },
    // the end of a game between two sides: `who` won, 0 being you
    end(who, x) {
      if (o.levels[G.level].casual) { if (sh.live()) { sh.over({ title: `Player ${who + 1} wins.`, stamp: 'Winner', body: 'Swap seats and play again?', delay: x.delay, cheer: true }); coast = x.coast || 0; wake(); } }
      else if (who) A.lose(x.lose); else A.win(x.win);
    },
    // called by the game once everything is in place
    ready() {
      ro.observe(field); fit(); sh.paint(); paintNote(); wake();
      // words on a canvas don't change by themselves when the lettering arrives
      Promise.all([document.fonts?.load('800 16px Bricolage'), document.fonts?.load('500 16px InkMono')]).then(() => { if (!sh.closed()) { ground(); paint(); } }).catch(() => {});
    },
    dispose() {
      cancelAnimationFrame(raf); ro.disconnect(); offInks?.();
      document.removeEventListener('keydown', onKey); document.removeEventListener('keyup', onKey); document.removeEventListener('visibilitychange', onHide);
      sh.dispose();
    },
  };
  return A;
}

// Who's playing and the score, for games against an animal. `foes` gives the
// animal for each level: { easy: ['frog', 'Frog'], ... }. PAIR is the extra
// level for two people on one phone.
export function scoreboard(foes) {
  const side = (cls) => { const face = h('span', { class: 'ar-face', 'aria-hidden': 'true' }), name = h('b', {}), sub = h('small', {}), n = h('span', { class: 'ar-score mono' }); return { el: h('div', { class: 'ar-side ' + cls }, face, h('span', { class: 'ar-who' }, name, sub), n), face, name, sub, n }; };
  const sides = [side('is-me'), side('is-foe')], el = h('div', { class: 'ar-head' }, sides[0].el, sides[1].el);
  let drawn = null;
  return {
    el,
    // turn: 0 you, 1 the animal, null nobody. `subs` are the small lines.
    paint(level, scores, turn = null, subs = ['', '']) {
      if (drawn !== level) {
        const [id, name] = foes[level] || ['robin', 'Player 2']; drawn = level;
        sides[0].face.innerHTML = critterAgainst(id); sides[1].face.innerHTML = animalSVG(id);
        sides[0].name.textContent = foes[level] ? 'You' : 'Player 1'; sides[1].name.textContent = name;
      }
      sides.forEach((s, i) => { s.n.textContent = scores[i]; s.sub.textContent = subs[i] || ''; s.sub.hidden = !subs[i]; s.el.classList.toggle('is-turn', turn === i); });
    },
  };
}
export { haptic, sfx };
