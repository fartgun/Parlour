// Draws a wood: the ground once onto one canvas, and everything that moves
// onto another above it. It reads the game (rules.js) and never changes it.
// What just happened arrives as events, which become shots, bits and shakes
// that live only here.
import { COLS, ROWS, wood, along, canSit } from './maps.js';
import { BUGS, LEVELS, reach, stats, sitter, left } from './rules.js';
import { readInks, press } from './art.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)');
const TAU = Math.PI * 2;
const MOST_BITS = 170;

export function makeBoard(under, over, view) {
  const g0 = under.getContext('2d'), g = over.getContext('2d');
  let u = 30, dpr = 1, inks = readInks(), made = null, dirty = true, clock = 0, sharp = 2.75, shake = 0, W = null, drawnMap = null;
  let bits = [], marks = [], words = [];
  const flash = new Map(), moves = new Map(), faces = new Map(); // bug or animal id -> time left, action, way it faces
  const want = () => { dirty = true; };

  function fit(px) {
    u = px; dpr = Math.min(sharp, window.devicePixelRatio || 1);
    for (const c of [under, over]) { c.width = Math.round(COLS * u * dpr); c.height = Math.round(ROWS * u * dpr); c.style.width = COLS * u + 'px'; c.style.height = ROWS * u + 'px'; }
    made = press(inks, u * dpr, () => { ground(); want(); });
    ground(); want();
  }
  // a phone that can't keep up gets a coarser print, which is far less to draw
  function soften() { if (dpr <= 1.25) return false; sharp = dpr > 2 ? 1.75 : 1.25; fit(u); return true; }
  function reink() { inks = readInks(); fit(u); }
  function reset() { bits = []; marks = []; words = []; flash.clear(); moves.clear(); faces.clear(); shake = 0; if (drawnMap !== view.S().map) ground(); want(); }

  // ---------- the ground ----------
  const put = (c, pic, x, y, o = {}) => { // a print centred on x, y (in squares)
    if (!pic) return;
    const w = pic.wide * u * (o.sx || o.s || 1), hh = pic.tall * u * (o.sy || o.s || 1);
    c.save(); c.translate(x * u, y * u); if (o.turn) c.rotate(o.turn); if (o.flip) c.scale(-1, 1);
    if (o.a != null) c.globalAlpha = o.a;
    c.drawImage(pic, -w / 2, -hh / 2, w, hh); c.restore();
  };
  function trailPath(c, way) { c.beginPath(); for (let i = 0; i < way.xs.length; i += 2) c[i ? 'lineTo' : 'moveTo'](way.xs[i] * u, way.ys[i] * u); }
  function ground() {
    if (!made) return;
    const S = view.S(); W = wood(S.map); drawnMap = S.map;
    const c = g0, ink = inks['cb-ink'], pale = inks['cb-light'];
    c.setTransform(dpr, 0, 0, dpr, 0, 0); c.lineCap = c.lineJoin = 'round';
    c.fillStyle = inks.ground; c.fillRect(0, 0, COLS * u, ROWS * u);
    // halftone, and a faint tile on every square somebody could sit on
    c.fillStyle = inks.ground2;
    for (let y = 0, r = 0; y < ROWS * u; y += 7, r++) for (let x = r % 2 ? 3.5 : 0; x < COLS * u; x += 7) { c.beginPath(); c.arc(x, y, 1.5, 0, TAU); c.fill(); }
    // water, drawn as one shape
    const wet = (x, y) => ['water', 'lily'].includes(W.kind[y]?.[x]);
    for (const [grow, col] of [[2.4, ink], [0, inks.pond]]) {
      c.fillStyle = col;
      for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (wet(x, y)) {
        const p = 2.5 - grow; c.beginPath(); c.roundRect(x * u + p, y * u + p, u - 2 * p, u - 2 * p, u * .3); c.fill();
        if (wet(x + 1, y)) c.fillRect((x + .5) * u, y * u + p, u, u - 2 * p);
        if (wet(x, y + 1)) c.fillRect(x * u + p, (y + .5) * u, u - 2 * p, u);
        if (wet(x + 1, y) && wet(x, y + 1) && wet(x + 1, y + 1)) c.fillRect((x + .5) * u, (y + .5) * u, u, u);
      }
    }
    c.strokeStyle = pale; c.globalAlpha = .7; c.lineWidth = 2;
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (W.kind[y][x] === 'water') { c.beginPath(); c.moveTo((x + .28) * u, (y + .4 + (x * 7 % 5) * .05) * u); c.lineTo((x + .62) * u, (y + .4 + (x * 7 % 5) * .05) * u); c.stroke(); }
    c.globalAlpha = 1;
    // the trails: outline, then the way itself, then scuffs
    for (const [w, col] of [[.86, ink], [.86 - 5 / u, inks.trail]]) { c.lineWidth = w * u; c.strokeStyle = col; for (const way of W.ways) { trailPath(c, way); c.stroke(); } }
    c.fillStyle = inks.trail2;
    for (const way of W.ways) for (let d = .4, i = 0; d < way.len - .5; d += .37, i++) { const [x, y] = along(way, d); c.beginPath(); c.ellipse(x * u + ((i * 37) % 11 - 5) / 11 * u * .5, y * u + ((i * 53) % 13 - 6) / 13 * u * .5, u * .06, u * .035, 0, 0, TAU); c.fill(); }
    // which way they walk
    c.strokeStyle = inks.trail2; c.lineWidth = Math.max(2, u * .08);
    for (const way of W.ways) for (let d = 1.6; d < way.len - 1.4; d += 2.6) { const [x, y] = along(way, d), [bx, by] = along(way, d + .1), a = Math.atan2(by - y, bx - x); c.save(); c.translate(x * u, y * u); c.rotate(a); c.beginPath(); c.moveTo(-u * .08, -u * .14); c.lineTo(u * .08, 0); c.lineTo(-u * .08, u * .14); c.stroke(); c.restore(); }
    // odds and ends
    for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) {
      const k = W.kind[y][x], cx = x + .5, cy = y + .5, n = (x * 31 + y * 17 + x * y * 7) % 23;
      if (k === 'stone') put(c, made.thing('stone', .92), cx, cy);
      else if (k === 'stump') put(c, made.thing('stump', 1.02), cx, cy + .04);
      else if (k === 'lily') put(c, made.thing('lily', .92), cx, cy);
      else if (k === 'grass' && n < 6) put(c, made.thing('tuft', .5), cx + (n - 3) * .06, cy + .1, { a: .55 });
      else if (k === 'grass' && n === 9) put(c, made.thing('bloom', .5), cx, cy);
      else if (k === 'grass' && n === 14) put(c, made.thing('shroom', .46), cx, cy);
    }
    want();
  }

  // ---------- what just happened ----------
  function spray(x, y, n, col, force = 1, size = 1) {
    if (calm.matches) n = Math.min(n, 2);
    for (let i = 0; i < n && bits.length < MOST_BITS; i++) { const a = Math.random() * TAU, v = (1 + Math.random() * 2.4) * force; bits.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 1.6, t: .35 + Math.random() * .3, r: (.05 + Math.random() * .06) * size, c: col, sq: i % 2, a: a }); }
  }
  const say = (x, y, text, col, size = .36) => { if (words.length < 24) words.push({ x: Math.max(.6, Math.min(COLS - .6, x)), y: Math.max(.7, y), text, col, size, t: .9 }); };
  const mark = (o) => { if (marks.length < 80) marks.push({ age: 0, ...o }); };
  const turn = (id, x) => { const t = view.S().animals.find(a => a.id === id); if (t && Math.abs(x - t.x - .5) > .2) faces.set(id, x < t.x + .5 ? 1 : 0); return t; };
  const INKS = { ant: 'tomato', cricket: 'moss', beetle: 'sky', moth: 'lilac', snail: 'mustard', stick: 'brown', ladybird: 'rose', caterpillar: 'moss', stag: 'teal', queen: 'tomato', moonmoth: 'lilac' };
  function happened(ev) {
    for (const e of ev) switch (e.e) {
      case 'hit': flash.set(e.id, .12); if (e.hard && Math.random() < .5) mark({ k: 'tink', x: e.x, y: e.y, life: .16 }); else if (Math.random() < .4) spray(e.x, e.y, e.big ? 5 : 2, inks['cb-light'], .8); break;
      case 'beaten':
        if (!e.gulp) { spray(e.x, e.y, e.boss ? 40 : 7, inks[INKS[e.k]], e.boss ? 2.2 : 1.2, e.boss ? 1.8 : 1.2); mark({ k: 'pop', x: e.x, y: e.y, life: e.boss ? .4 : .2, r: e.boss ? 1.3 : .5 }); }
        if (e.boss) shake = .4;
        if (e.pay >= 6) say(e.x, e.y - .3, '+' + e.pay, inks.mustard, e.boss ? .7 : .36);
        break;
      case 'throw': moves.set(e.id, { k: 'hop', t: .16, of: .16 }); turn(e.id, e.x); break;
      case 'lob': moves.set(e.id, { k: 'heave', t: .26, of: .26 }); turn(e.id, e.x); break;
      case 'quills': moves.set(e.id, { k: 'puff', t: .22, of: .22 }); { const t = turn(e.id, 0); if (t) mark({ k: 'quills', x: t.x + .5, y: t.y + .5, r: e.r, life: .2 }); } break;
      case 'tongue': { const t = turn(e.id, e.x); moves.set(e.id, { k: 'gulp', t: .3, of: .3 }); if (t) mark({ k: 'tongue', x: t.x + .5, y: t.y + .62, tx: e.x, ty: e.y, life: .22 }); if (e.gulp) say(t.x + .5, t.y, 'gulp', inks['cb-light'], .3); break; }
      case 'swoop': { const t = turn(e.id, e.x); if (t) { moves.set(e.id, { k: 'swoop', t: .34, of: .34, x: e.x, y: e.y }); mark({ k: 'claw', x: e.x, y: e.y, life: .3, wait: .1 }); } break; }
      case 'steal': turn(e.id, e.x); moves.set(e.id, { k: 'swoop', t: .4, of: .4, x: e.x, y: e.y }); break;
      case 'flame': { const t = turn(e.id, e.x); if (t) { const was = marks.find(m => m.k === 'flame' && m.id === e.id); if (was) Object.assign(was, { tx: e.x, ty: e.y, age: 0 }); else mark({ k: 'flame', id: e.id, x: t.x + .5, y: t.y + .55, tx: e.x, ty: e.y, w: e.w, blue: e.blue, life: .3 }); } break; }
      case 'splat': mark({ k: 'splat', x: e.x, y: e.y, r: e.r, life: .5 }); if (e.bees) mark({ k: 'bees', x: e.x, y: e.y, r: e.r, life: .8 }); spray(e.x, e.y, 5, inks.mustard, 1.3); break;
      case 'crack': spray(e.x, e.y, 12, inks.mustard, 1.6, 1.5); say(e.x, e.y - .4, 'crack!', inks['cb-light'], .34); break;
      case 'hatch': spray(e.x, e.y, 12, inks['cb-light'], 1.4, 1.3); break;
      case 'prick': spray(e.x, e.y, 3, inks.rose, 1); break;
      case 'mend': mark({ k: 'ring', x: e.x, y: e.y, r: 1.5, life: .5, c: inks.rose }); break;
      case 'stamp': mark({ k: 'ring', x: e.x, y: e.y, r: 2, life: .45, c: inks['cb-ink'] }); shake = Math.max(shake, .3); break;
      case 'bite': spray(e.x, e.y - .2, 8, inks.brown, 1.4, 1.4); if (e.n) say(e.x, e.y - .8, '-' + e.n, inks.tomato, .62); shake = Math.max(shake, .22); break;
      case 'placed': spray(e.x, e.y + .3, 10, inks.ground2, 1.3, 1.3); moves.set(e.id, { k: 'land', t: .28, of: .28 }); break;
      case 'grown': spray(e.x, e.y, 14, inks.mustard, 1.7, 1.2); mark({ k: 'ring', x: e.x, y: e.y, r: .9, life: .35, c: inks.mustard }); moves.set(e.id, { k: 'land', t: .3, of: .3 }); break;
      case 'gone': spray(e.x, e.y, 10, inks['cb-light'], 1.2); break;
    }
    want();
  }

  // ---------- one frame ----------
  const ring = (x, y, r, col, w, fill) => { g.beginPath(); g.arc(x * u, y * u, r * u, 0, TAU); if (fill) { g.fillStyle = fill; g.fill(); } if (w) { g.strokeStyle = col; g.lineWidth = w; g.stroke(); } };
  function reachRing(x, y, r, ok) {
    g.save(); ring(x, y, r, null, 0, (ok ? inks['cb-light'] : inks.tomato) + '3d');
    g.setLineDash([u * .16, u * .14]); ring(x, y, r, ok ? inks['cb-light'] : inks.tomato, 2.5); g.restore();
  }
  function text(t, x, y, size, col) {
    g.font = `800 ${Math.max(11, size * u)}px Bricolage, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 4; g.strokeStyle = inks['cb-ink']; g.strokeText(t, x * u, y * u); g.fillStyle = col; g.fillText(t, x * u, y * u);
  }
  function drawAnimal(t, dt) {
    const m = moves.get(t.id), pic = made.animal(t.k, t.lv, t.br);
    let x = t.x + .5, y = t.y + .47, sx = 1, sy = 1, k = 0;
    if (m) { m.t -= dt; k = Math.max(0, m.t / m.of); if (m.t <= 0) moves.delete(t.id); }
    const up = Math.sin(k * Math.PI);
    if (m?.k === 'hop') { sy = 1 + up * .12; sx = 1 - up * .08; }
    if (m?.k === 'heave') { y -= up * .14; sy = 1 + up * .1; }
    if (m?.k === 'puff') { sx = sy = 1 + up * .2; }
    if (m?.k === 'gulp') { sx = 1 + up * .16; sy = 1 - up * .12; }
    if (m?.k === 'land') { sx = 1 + up * .22; sy = 1 - up * .2; }
    const away = m?.k === 'swoop' ? up * .85 : 0;
    g.fillStyle = inks['cb-ink'] + '38'; g.beginPath(); g.ellipse(x * u, (t.y + .88) * u, u * .4, u * .12, 0, 0, TAU); g.fill();
    if (away) { x += (m.x - x) * away; y += (m.y - y) * away; }
    if (W.kind[t.y][t.x] === 'stump') y -= .12;
    put(g, pic, x, y, { sx, sy, flip: faces.get(t.id) });
    if (t.haste && view.busy()) { g.strokeStyle = inks['cb-light']; g.lineWidth = 2; const p = (clock * 3 + t.id) % 1; g.globalAlpha = 1 - p; g.beginPath(); g.arc((t.x + .5) * u, (t.y + .5) * u, u * (.42 + p * .14), -2.2, -.9); g.stroke(); g.globalAlpha = 1; }
    // a pip for every step up
    for (let i = 0; i < t.lv - 1; i++) { const px = (t.x + .5 + (i - (t.lv - 2) / 2) * .2) * u, py = (t.y + .93) * u; g.beginPath(); g.arc(px, py, u * .075, 0, TAU); g.fillStyle = t.br ? (t.br === 'a' ? inks.mustard : inks.sky) : inks['cb-light']; g.fill(); g.lineWidth = 1.6; g.strokeStyle = inks['cb-ink']; g.stroke(); }
    if (t.zz > 0) put(g, made.thing('zz', .5), t.x + .8, t.y + .1 + Math.sin(clock * 5) * .04);
  }
  function drawBug(b, S) {
    const kind = BUGS[b.k], hidden = b.hid && !b.seen, size = kind.size;
    const name = b.spin > 0 ? 'cocoon' : b.k === 'snail' && !b.shell ? 'slug' : b.k;
    const quick = b.fly ? 9 : 3 + kind.speed * 5, frame = b.daze > 0 || !view.moving() ? 0 : Math.floor(clock * quick + b.id * .37) % 2;
    const pic = made.bug(name, name === 'cocoon' ? 0 : frame, size * 1.25);
    // face the way it's going
    const [ax] = b.from ? [b.x + (W.larder[0] + .5 - b.x)] : along(b.fly ? W.air : W.ways[b.way], b.d + .3);
    if (Math.abs(ax - b.x) > .08) faces.set(b.id, ax < b.x ? 1 : 0);
    const hop = b.k === 'cricket' ? Math.max(0, Math.sin((1 - (b.act % .9) / .58) * Math.PI)) * .34 * (b.act % .9 > .32 ? 1 : 0) : 0;
    const lift = b.fly ? .34 + Math.sin(clock * 4 + b.id) * .06 : hop;
    const f = flash.get(b.id) || 0, wob = b.daze > 0 ? Math.sin(clock * 40) * .04 : 0;
    g.fillStyle = inks['cb-ink'] + '38'; g.beginPath(); g.ellipse(b.x * u, (b.y + size * .42) * u, u * size * .42, u * size * .13, 0, 0, TAU); g.fill();
    if (b.slowFor > 0) { g.fillStyle = inks.mustard; g.beginPath(); g.ellipse(b.x * u, (b.y + size * .42) * u, u * size * .46, u * size * .16, 0, 0, TAU); g.fill(); g.lineWidth = 1.6; g.strokeStyle = inks['cb-ink']; g.stroke(); }
    const s = f ? 1.16 : 1;
    put(g, pic, b.x + wob, b.y - lift, { sx: s, sy: f ? .9 : 1, flip: faces.get(b.id), a: hidden ? .28 : b.hid ? .72 : 1 });
    if (hidden) { g.save(); g.setLineDash([3, 4]); ring(b.x, b.y - lift, size * .5, inks['cb-light'], 1.6); g.restore(); }
    if (b.burnFor > 0) { const col = b.fire ? inks.tomato : inks.mustard; for (let i = 0; i < 3; i++) { const a = clock * (b.fire ? 6 : 9) + i * 2.1 + b.id, px = (b.x + Math.cos(a) * size * .45) * u, py = (b.y - lift + Math.sin(a * 1.3) * size * .35) * u; g.beginPath(); g.arc(px, py, u * .07, 0, TAU); g.fillStyle = col; g.fill(); g.lineWidth = 1.4; g.strokeStyle = inks['cb-ink']; g.stroke(); } }
    if (b.mark) { ring(b.x, b.y - lift, size * .58, inks.tomato, 2.4); }
    const full = b.max + b.top, has = b.hp + b.shell;
    if (has < full && !kind.boss) { const w = u * Math.max(.46, size * .8), x = b.x * u - w / 2, y = (b.y - lift - size * .62) * u; g.fillStyle = inks['cb-ink']; g.fillRect(x - 1.5, y - 1.5, w + 3, 6); g.fillStyle = inks['cb-light']; g.fillRect(x, y, w, 3); g.fillStyle = b.shell > 0 ? inks.mustard : inks.tomato; g.fillRect(x, y, w * Math.max(0, has / full), 3); }
  }
  function drawMark(m) {
    const k = m.age / m.life, x = m.x * u, y = m.y * u;
    g.save();
    if (m.k === 'pop') { g.globalAlpha = 1 - k; g.strokeStyle = inks['cb-light']; g.lineWidth = 3 * (1 - k) + 1; for (let i = 0; i < 8; i++) { const a = i / 8 * TAU, r = m.r * u; g.beginPath(); g.moveTo(x + Math.cos(a) * r * (.3 + k * .6), y + Math.sin(a) * r * (.3 + k * .6)); g.lineTo(x + Math.cos(a) * r * (.6 + k * .6), y + Math.sin(a) * r * (.6 + k * .6)); g.stroke(); } }
    else if (m.k === 'tink') { g.strokeStyle = inks['cb-light']; g.lineWidth = 2; for (const a of [-2.4, -1.5, -.6]) { g.beginPath(); g.moveTo(x + Math.cos(a) * u * .28, y + Math.sin(a) * u * .28); g.lineTo(x + Math.cos(a) * u * .44, y + Math.sin(a) * u * .44); g.stroke(); } }
    else if (m.k === 'ring') { g.globalAlpha = 1 - k; ring(m.x, m.y, m.r * (.3 + .7 * k), m.c, 4); }
    else if (m.k === 'quills') { g.lineWidth = 2.6; for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, r = m.r * u * (.35 + k * .6); for (const [w, c] of [[4.6, inks['cb-ink']], [2, inks['cb-light']]]) { g.lineWidth = w; g.strokeStyle = c; g.beginPath(); g.moveTo(x + Math.cos(a) * r, y + Math.sin(a) * r); g.lineTo(x + Math.cos(a) * (r + u * .2), y + Math.sin(a) * (r + u * .2)); g.stroke(); } } }
    else if (m.k === 'tongue') { const out = Math.sin(Math.min(1, k * 1.15 + .25) * Math.PI), tx = x + (m.tx * u - x) * out, ty = y + (m.ty * u - y) * out; for (const [w, c] of [[u * .2, inks['cb-ink']], [u * .2 - 4, inks.rose]]) { g.lineCap = 'round'; g.lineWidth = Math.max(2, w); g.strokeStyle = c; g.beginPath(); g.moveTo(x, y); g.lineTo(tx, ty); g.stroke(); } }
    else if (m.k === 'claw') { if (m.age > m.wait) { g.globalAlpha = 1 - k; for (const [w, c] of [[6, inks['cb-ink']], [2.6, inks['cb-light']]]) { g.lineCap = 'round'; g.lineWidth = w; g.strokeStyle = c; for (const d of [-.2, 0, .2]) { g.beginPath(); g.moveTo(x + (d + .16) * u, y - u * .34); g.quadraticCurveTo(x + (d + .06) * u, y, x + (d - .16) * u, y + u * .34); g.stroke(); } } } }
    else if (m.k === 'splat') { g.globalAlpha = .75 * (1 - k * k); g.fillStyle = inks.mustard; g.beginPath(); g.ellipse(x, y, m.r * u * Math.min(1, .5 + k * 2), m.r * u * .8 * Math.min(1, .5 + k * 2), 0, 0, TAU); g.fill(); }
    else if (m.k === 'bees') { for (let i = 0; i < 7; i++) { const a = i * 2.4 + m.age * 9, r = m.r * u * (.3 + (i % 3) * .3); g.beginPath(); g.arc(x + Math.cos(a) * r, y + Math.sin(a * 1.2) * r - u * .2, u * .07, 0, TAU); g.fillStyle = inks.mustard; g.fill(); g.lineWidth = 1.5; g.strokeStyle = inks['cb-ink']; g.stroke(); } }
    else if (m.k === 'flame') { // licks of flat ink, wider as they go
      const dx = m.tx * u - x, dy = m.ty * u - y, len = Math.hypot(dx, dy); g.translate(x, y); g.rotate(Math.atan2(dy, dx));
      const lick = (w, l, c, line) => { const wob = Math.sin(clock * 34) * .12; g.beginPath(); g.moveTo(u * .3, 0); g.quadraticCurveTo(len * .4, -w * u * (.7 + wob), len * l * .8, -w * u * .9); g.quadraticCurveTo(len * l * .92, -w * u * .3, len * l, -w * u * .25 * wob); g.quadraticCurveTo(len * l * .92, w * u * .3, len * l * .8, w * u * .9); g.quadraticCurveTo(len * .4, w * u * (.7 - wob), u * .3, 0); if (line) { g.lineWidth = 5; g.strokeStyle = inks['cb-ink']; g.lineJoin = 'round'; g.stroke(); } g.fillStyle = c; g.fill(); };
      g.globalAlpha = Math.min(1, (1 - k) * 2.5); lick(m.w, 1, m.blue ? inks.sky : inks.tomato, true); lick(m.w * .55, .82, m.blue ? inks['cb-light'] : inks.mustard); }
    g.restore();
  }

  function paint(dt = 0) {
    if (!made || !W) return;
    if (!dirty && !busy()) return;
    dirty = false; clock += dt;
    const S = view.S();
    if (drawnMap !== S.map) ground();
    g.setTransform(dpr, 0, 0, dpr, 0, 0); g.clearRect(0, 0, COLS * u, ROWS * u); g.lineCap = g.lineJoin = 'round';
    if (shake > 0) { shake -= dt; if (!calm.matches) g.translate(Math.sin(clock * 70) * shake * u * .22, Math.cos(clock * 61) * shake * u * .16); }
    flash.forEach((t, id) => { if ((t -= dt) <= 0) flash.delete(id); else flash.set(id, t); });

    const { pick, ghost, sel, tip } = view.pointer();
    // where the chosen animal could go
    if (pick) for (let y = 0; y < ROWS; y++) for (let x = 0; x < COLS; x++) if (canSit(W, pick, x, y) && !sitter(S, x, y)) { g.beginPath(); g.roundRect((x + .07) * u, (y + .07) * u, u * .86, u * .86, u * .16); g.fillStyle = inks['cb-light'] + (W.kind[y][x] === 'grass' ? '66' : '40'); g.fill(); }
    // the way moths come, when some are due
    if (view.flight()) { g.save(); g.setLineDash([2, u * .24]); g.lineWidth = u * .1; g.strokeStyle = inks['cb-light']; g.globalAlpha = .9; trailPath(g, W.air); g.stroke(); g.restore(); }
    for (const p of S.pools) {
      const a = Math.min(1, p.for / .6);
      if (p.k === 'honey') { g.globalAlpha = .82 * a; g.fillStyle = inks.mustard; g.beginPath(); g.ellipse(p.x * u, p.y * u, p.r * u, p.r * u * .82, 0, 0, TAU); g.fill(); g.lineWidth = 2; g.strokeStyle = inks['cb-ink']; g.stroke(); g.strokeStyle = inks['cb-light']; g.beginPath(); g.arc((p.x - p.r * .3) * u, (p.y - p.r * .2) * u, p.r * u * .3, 3.4, 4.7); g.stroke(); g.globalAlpha = 1; }
      else if (p.k === 'burr') put(g, made.thing('burr', .52), p.x, p.y);
      else for (let i = 0; i < 3; i++) { const h = (.24 + .1 * Math.sin(clock * 12 + i * 2 + p.id)) * a, x = (p.x + (i - 1) * .24) * u, y = (p.y + .14) * u; g.beginPath(); g.moveTo(x - u * .13, y); g.quadraticCurveTo(x - u * .1, y - h * u, x, y - h * 1.7 * u); g.quadraticCurveTo(x + u * .1, y - h * u, x + u * .13, y); g.closePath(); g.fillStyle = i === 1 ? inks.mustard : inks.tomato; g.lineWidth = 2.4; g.strokeStyle = inks['cb-ink']; g.stroke(); g.fill(); }
    }
    // the larder, with fewer acorns as they go
    const [lx, ly] = W.larder, hoard = Math.min(9, Math.ceil(S.acorns / LEVELS[S.level].acorns * 9));
    put(g, made.thing('larder', 1.55), lx + .5, ly + .22);
    for (let i = 0; i < hoard; i++) { const row = i < 4 ? 0 : i < 7 ? 1 : 2, n = i - [0, 4, 7][row]; put(g, made.thing('acorn', .27), lx + .5 + (n - [1.5, 1, .5][row]) * .19, ly + .72 - row * .17); }

    const t = S.animals.find(a => a.id === sel);
    if (t) { reachRing(t.x + .5, t.y + .5, reach(S, t), true); g.lineWidth = 3; g.strokeStyle = inks.mustard; g.beginPath(); g.roundRect((t.x + .04) * u, (t.y + .04) * u, u * .92, u * .92, u * .18); g.stroke(); }

    const low = S.bugs.filter(b => !b.fly).sort((a, b) => a.y - b.y), high = S.bugs.filter(b => b.fly);
    for (const b of low) if (b.d > .05 || b.way != null) drawBug(b, S);
    for (const a of [...S.animals].sort((a, b) => a.y - b.y)) drawAnimal(a, dt);
    for (const b of high) drawBug(b, S);
    for (const o of S.shots) {
      if (o.k === 'cone') put(g, made.thing(o.hard ? 'nut' : 'cone', .34), o.x, o.y, { turn: clock * 18 + o.id });
      else { const lift = Math.sin(o.t * Math.PI) * .9; g.fillStyle = inks['cb-ink'] + '38'; g.beginPath(); g.ellipse(o.x * u, (o.y + .1) * u, u * .16, u * .07, 0, 0, TAU); g.fill(); put(g, made.thing('pot', .46), o.x, o.y - lift, { turn: o.t * 5 }); }
    }
    marks = marks.filter(m => { m.age += dt; if (m.age >= m.life) return false; drawMark(m); return true; });
    bits = bits.filter(b => { b.t -= dt; if (b.t <= 0) return false; b.vy += 9 * dt; b.x += b.vx * dt; b.y += b.vy * dt; g.fillStyle = b.c; g.strokeStyle = inks['cb-ink']; g.lineWidth = 1.2; const r = b.r * u; g.beginPath(); if (b.sq) g.rect(b.x * u - r, b.y * u - r, 2 * r, 1.5 * r); else g.arc(b.x * u, b.y * u, r, 0, TAU); g.fill(); g.stroke(); return true; });
    words = words.filter(w => { w.t -= dt; if (w.t <= 0) return false; const k = 1 - w.t / .9; g.globalAlpha = Math.min(1, w.t * 3); text(w.text, w.x, w.y - k * .5, w.size * (k < .12 ? .7 + k * 3 : 1), w.col); g.globalAlpha = 1; return true; });

    // the animal in your hand
    if (tip) { const p = .5 + .5 * Math.sin(performance.now() / 160); g.lineWidth = 3 + p * 2; g.strokeStyle = inks.mustard; g.beginPath(); g.roundRect((tip.x + .02) * u, (tip.y + .02) * u, u * .96, u * .96, u * .18); g.stroke(); }
    if (pick && ghost) {
      const ok = ghost.ok, perch = W.kind[ghost.y]?.[ghost.x] === 'stump' ? 1.22 : 1;
      reachRing(ghost.x + .5, ghost.y + .5, stats(pick, 1).range * perch, ok);
      put(g, made.animal(pick, 1, null), ghost.x + .5, ghost.y + .47, { a: ok ? .92 : .5 });
    }
    if (made.waiting()) dirty = true;
  }
  const busy = () => bits.length || marks.length || words.length || moves.size || shake > 0 || flash.size || view.moving() || view.pointer().tip;
  return { fit, soften, reink, reset, paint, happened, want, busy, unit: () => u };
}
