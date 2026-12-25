// Larder: a tower defence. Forest animals sit beside a trail and keep the
// bugs off a winter's worth of acorns. The rules are in rules.js, the woods
// in maps.js, the drawing in board.js and art.js; this file is the hands:
// picking, placing, growing, waves, speed, sounds and the cards.
import { h, toast, modal } from '../../core/ui.js';
import { icon } from '../../core/icons.js';
import { sfx, haptic } from '../../core/audio.js';
import { store, fmtTime, isScoped } from '../../core/store.js';
import { setting, onSetting } from '../../core/settings.js';
import { gameShell, loadGame, replay } from '../../core/shell.js';
import { say } from '../../core/a11y.js';
import { noteFeat } from '../../core/achievements.js';
import { ANIMALS, BUGS, LEVELS, ORDER, TICK, newGame, place, upgrade, sell, worthBack, steps, stats, free, sitter, reach, rally, callWave, canCall, earlyPay, step, wave, waveKinds, bestIdea, bookmark, goBack } from './rules.js';
import { MAPS, COLS, ROWS, mapById, wood } from './maps.js';
import { makeBoard } from './board.js';
import { animalArt, bugSVG, thingSVG } from './art.js';

const HINTS = { easy: null, medium: 6, hard: 3 };
const AIMS = { first: 'First', strong: 'Strongest', last: 'Last' };
const SPEEDS = [1, 2, 3];
const BACK = 3;        // waves a rewind goes back
const SLIP = 4;        // seconds a move made mid-wave can still be undone

const pics = (...a) => `<div class="intro-row ld-pics">${a.join('')}</div>`;
const INTRO = [
  { art: pics(animalArt('squirrel'), animalArt('bear')), text: 'Pick an animal, then tap a square beside the trail.' },
  { art: pics(bugSVG('ant'), bugSVG('beetle'), thingSVG('acorn')), text: 'Bugs want your acorns. Beat them for berries. Run out of acorns and it’s over.' },
  { art: pics(animalArt('owl'), animalArt('owl', 4, 'b')), text: 'Tap an animal to grow it. Halfway up you choose one of two paths.' },
];

const heldKey = (map, level) => `${map}.${level}`;
const held = () => store.get('larder.held', {});
const wonOn = (map, level) => (held()[heldKey(map, level)] || 0) >= LEVELS[level].waves;

const usable = (g) => g.S && Array.isArray(g.S.animals) && MAPS.some(m => m.id === g.S.map) && LEVELS[g.level];
function fresh(level) {
  const seed = Math.floor(Math.random() * 2 ** 31);
  // a daily picks its own wood, the same for everyone
  const map = isScoped() ? MAPS[seed % MAPS.length].id : mapById(store.get('larder.map', 'oak')).id;
  return { level, S: newGame(map, level, seed), marks: [], back: 0, time: 0, state: 'ready', hintsUsed: 0, undosUsed: 0 };
}

export function mount(root, { exit }) {
  let G = loadGame('larder', usable, fresh);
  let pick = null, ghost = null, sel = null, tip = null, cursor = null;  // what's in hand, where, who's open, the hint
  let paused = G.S.phase === 'wave', speed = Math.min(3, store.get('larder.speed', 1)), auto = 0;
  let raf = 0, before = 0, owed = 0, drag = null, slips = [], chain = 0, chainAt = -9, shownBerries = null;
  const S = () => G.S, L = () => LEVELS[G.level], running = () => S().phase === 'wave' && !paused && !S().over;

  // ---------- the page ----------
  const under = h('canvas', { class: 'ld-canvas' }), over = h('canvas', { class: 'ld-canvas', role: 'application', tabindex: '0', 'aria-label': 'The wood. Number keys pick an animal, arrow keys move, Enter places or opens, Space starts a wave.' });
  const bossName = h('span', { class: 'mono' }), bossFill = h('i'), bossBar = h('div', { class: 'ld-boss', hidden: true }, bossName, h('div', { class: 'ld-boss-bar' }, bossFill));
  const chainEl = h('div', { class: 'ld-chain mono', 'aria-hidden': 'true' }), stamp = h('div', { class: 'stamp ld-paused', hidden: true }, 'Paused');
  const board = h('div', { class: 'ld-board' }, under, over, bossBar, chainEl, stamp);
  const acorns = h('b'), berries = h('b');
  const acornBox = h('span', { class: 'ld-count', html: thingSVG('acorn') }, acorns), berryBox = h('span', { class: 'ld-count', html: thingSVG('berry') }, berries);
  const nextBox = h('button', { class: 'ld-next', onclick: () => { sfx.tap(); showNext(); } });
  const send = h('button', { class: 'btn btn--mustard ld-send', onclick: () => go(true) });
  const top = h('div', { class: 'ld-top' }, acornBox, berryBox, nextBox, send);
  const cards = Object.fromEntries(ORDER.map((k, i) => [k, h('button', { class: 'ld-card', 'data-k': k, 'aria-label': `${ANIMALS[k].name}, ${ANIMALS[k].cost} berries`, title: `${ANIMALS[k].name} (${i + 1})` }, h('span', { class: 'ld-face', html: animalArt(k) }), h('span', { class: 'ld-name' }, ANIMALS[k].name), h('span', { class: 'ld-cost mono' }, String(ANIMALS[k].cost)))]));
  const tray = h('div', { class: 'ld-tray' }, ...Object.values(cards)), info = h('div', { class: 'ld-info' });
  const hand = h('div', { class: 'ld-hand' }, tray, info), panel = h('div', { class: 'ld-panel', hidden: true });
  const dock = h('div', { class: 'ld-dock' }, hand, panel);
  const field = h('div', { class: 'ld-field' }, h('div', { class: 'ld-main' }, top, board), dock);

  const art = makeBoard(under, over, {
    S, moving: running, busy: () => S().phase === 'wave',
    pointer: () => ({ pick, ghost, sel, tip }),
    flight: () => S().phase === 'build' && !S().over && wave(S(), S().wave + 1).some(g => BUGS[g.k].fly || BUGS[g.k].spins),
  });

  const sh = gameShell(root, {
    id: 'larder', title: 'Larder', noun: 'wood', levels: LEVELS, exit, field,
    game: () => G, fresh: (lv) => { G = fresh(lv); },
    hints: HINTS, onHint: hint, intro: INTRO,
    paused: () => paused && S().phase === 'wave',
    extra: [
      { id: 'go', icon: 'play', label: 'Start', onClick: () => go() },
      { id: 'speed', icon: 'gauge', label: '1x', onClick: faster },
      { id: 'back', icon: 'undo', label: 'Undo', onClick: takeBack },
      ...(isScoped() ? [] : [{ id: 'woods', icon: 'levels', label: 'Woods', onClick: () => { sfx.tap(); showWoods(); } }]),
    ],
    stats: () => [['time', fmtTime(G.time)], ['wave', S().endless ? S().wave : `${S().wave}/${L().waves}`], [mapById(S().map).name, '']],
    onNew: () => { paused = false; slips = []; auto = 0; chain = 0; drop(); art.reset(); paintAll(); },
    onPaint: paintAll,
  });
  sh.play.el.prepend(sh.play.btns.go);

  // ---------- painting what isn't the board ----------
  const setText = (el, t) => { t = String(t); if (el.textContent !== t) el.textContent = t; };
  function paintAll() {
    if (!sh?.play) return;
    const s = S(), n = s.wave + 1, go = sh.play.btns.go, live = !s.over;
    setText(acorns, s.acorns); setText(berries, s.berries);
    acornBox.setAttribute('aria-label', `${s.acorns} acorns`); berryBox.setAttribute('aria-label', `${s.berries} berries`);
    if (shownBerries !== s.berries) { shownBerries = s.berries; afford(); }
    const word = s.phase === 'build' ? 'Start' : paused ? 'Resume' : 'Pause';
    if (go.dataset.word !== word) { go.dataset.word = word; go.querySelector('.play-ico').innerHTML = icon[word === 'Pause' ? 'pause' : 'play']; go.querySelector('.play-label').textContent = word; go.setAttribute('aria-label', word === 'Start' ? `Start wave ${n}` : word); }
    go.classList.toggle('btn--tomato', word !== 'Pause'); go.disabled = !live;
    const sp = sh.play.btns.speed; setText(sp.querySelector('.play-label'), speed + 'x'); sp.setAttribute('aria-label', `Speed ${speed}`); sp.setAttribute('aria-pressed', String(speed > 1));
    sh.play.btns.back.disabled = !live || !canTakeBack();
    stamp.hidden = !(paused && s.phase === 'wave' && live);
    paintNext(); paintInfo(); paintPanel(); art.want();
  }
  let nextWas = '';
  function paintNext() {
    const s = S(), n = s.wave + 1, more = !s.over && (s.endless || n <= L().waves);
    const early = s.phase === 'wave' && canCall(s);
    const key = [s.seed, n, more, early, s.phase].join();
    if (key === nextWas) return;
    nextWas = key;
    nextBox.replaceChildren(...(more ? [h('small', { class: 'mono' }, s.phase === 'build' ? `wave ${n}` : 'next'), ...waveKinds(s, n).map(([k, c]) => h('span', { class: 'ld-bug' + (BUGS[k].boss ? ' is-boss' : ''), html: bugSVG(k) }, h('i', { class: 'mono' }, String(c))))]
      : [h('small', { class: 'mono' }, s.over ? 'done' : 'last wave')]));
    nextBox.setAttribute('aria-label', more ? `Wave ${n}: ` + waveKinds(s, n).map(([k, c]) => `${c} ${BUGS[k].name}`).join(', ') + '. Tell me more' : 'Last wave');
    nextBox.disabled = !more;
    send.hidden = !early;
    if (early) { send.innerHTML = `<span>Send</span><b class="mono">+${earlyPay(s)}</b>`; send.setAttribute('aria-label', `Send wave ${n} early for ${earlyPay(s)} berries`); }
  }
  function afford() {
    for (const k of ORDER) cards[k].classList.toggle('is-dear', S().berries < ANIMALS[k].cost);
    panel.querySelectorAll('[data-cost]').forEach(b => b.classList.toggle('is-dear', S().berries < +b.dataset.cost));
  }
  // the line under the tray: who's in your hand, or what's coming
  let infoWas = '', noted = null, noteTimer = null;
  // something said there for a moment, where it hides none of the wood
  function note(title, text, ms = 3600) {
    noted = { title, text }; clearTimeout(noteTimer); say(`${title}. ${text}`);
    noteTimer = setTimeout(() => { noted = null; if (!sh.closed()) paintInfo(); }, ms);
    paintInfo();
  }
  function paintInfo() {
    const s = S(), n = s.wave + 1;
    let art = '', title = '', text = '';
    if (pick && !noted) { const a = ANIMALS[pick], short = a.cost - s.berries; title = a.name; text = short > 0 ? `${a.job} You need ${short} more berries.` : a.job; }
    else if (noted) ({ title, text } = noted);
    else {
      const before = new Set(); for (let i = 1; i < n; i++) wave(s, i).forEach(g => before.add(g.k));
      const debut = s.phase === 'build' && !s.over && (s.endless || n <= L().waves) ? wave(s, n).map(g => g.k).filter(k => !before.has(k)).sort((a, b) => (BUGS[b].boss || 0) - (BUGS[a].boss || 0))[0] : null;
      if (n === 1 && !s.animals.length) { title = mapById(s.map).name; text = mapById(s.map).note; }
      else if (debut) { art = bugSVG(debut); title = BUGS[debut].name; text = BUGS[debut].tip; }
      else { title = s.over ? 'All quiet' : s.phase === 'build' ? 'Take your time' : 'Hold on'; text = s.over ? '' : 'Tap an animal in the wood to grow it, or pick another from here.'; }
    }
    const key = title + text;
    if (key === infoWas) return;
    infoWas = key;
    info.replaceChildren(...(art ? [h('span', { class: 'ld-info-art', html: art })] : []), h('p', {}, h('strong', {}, title + (text ? '. ' : '')), text));
  }
  let panelWas = '';
  function paintPanel() {
    const t = S().animals.find(a => a.id === sel);
    panel.hidden = !t; hand.hidden = !!t && !field.classList.contains('is-wide');
    if (!t) { panelWas = ''; return; }
    const a = ANIMALS[t.k], back = worthBack(t), key = [t.id, t.lv, t.br, t.mode, back, tip?.br].join();
    setText(panel.querySelector('.ld-kills') || {}, killed(t));
    if (key === panelWas) return;
    panelWas = key;
    const ups = steps(t);
    panel.replaceChildren(
      h('div', { class: 'ld-who' },
        h('span', { class: 'ld-face', html: animalArt(t.k, t.lv, t.br) }),
        h('div', { class: 'ld-title' }, h('strong', {}, t.br ? a.at[t.br].name + (t.lv === 4 ? ' II' : '') : t.lv === 2 ? a.at[2].name : a.name), h('small', { class: 'mono ld-kills' }, killed(t))),
        a.aims ? h('button', { class: 'btn ld-small', 'aria-label': `Goes for: ${AIMS[t.mode]}. Change`, onclick: () => { const all = Object.keys(AIMS); t.mode = all[(all.indexOf(t.mode) + 1) % all.length]; sfx.tap(); paintPanel(); sh.save(); } }, h('small', { class: 'mono' }, 'goes for'), AIMS[t.mode]) : null,
        h('button', { class: 'btn ld-small', 'aria-label': `Send home for ${back} berries`, onclick: () => sendHome(t.id) }, h('small', { class: 'mono' }, 'send home'), '+' + back),
        h('button', { class: 'btn ld-small ld-close', 'aria-label': 'Close', html: icon.close, onclick: () => { sfx.tap(); drop(); paintAll(); } })),
      h('div', { class: 'ld-ups' }, ups.length ? ups.map(up => h('button', { class: 'ld-up' + (up.br ? ' is-' + up.br : '') + (tip && tip.br === up.br ? ' is-tip' : '') + (S().berries < up.cost ? ' is-dear' : ''), 'data-cost': up.cost, onclick: () => grow(t.id, up.br) },
        h('span', { class: 'ld-up-text' }, h('strong', {}, up.name), h('span', {}, up.text)), h('span', { class: 'ld-cost mono' }, String(up.cost)))) : h('p', { class: 'ld-done' }, 'Fully grown. There’s nothing this one can’t handle.')));
  }
  const killed = (t) => t.k === 'raccoon' ? 'finds berries' : t.k === 'bunny' ? 'keeps the beat' : `${t.kills} ${t.kills === 1 ? 'bug' : 'bugs'} beaten`;

  // ---------- your moves ----------
  function drop() { pick = null; ghost = null; sel = null; tip = null; for (const k of ORDER) { cards[k].classList.remove('is-picked'); cards[k].setAttribute('aria-pressed', 'false'); } }
  function take(k) { // an animal into your hand, or back
    noted = null;
    const same = pick === k;
    drop();
    if (!same) { pick = k; cards[k].classList.add('is-picked'); cards[k].setAttribute('aria-pressed', 'true'); }
    sfx.pick(); paintAll();
  }
  const aimAt = (x, y) => { ghost = x >= 0 && y >= 0 && x < COLS && y < ROWS ? { x, y, ok: free(S(), pick, x, y) && S().berries >= ANIMALS[pick].cost } : null; art.want(); };
  function put(x, y) {
    if (!sh.live()) return;
    const k = pick, a = ANIMALS[k];
    if (S().berries < a.cost) { sfx.nope(); toast(`${a.name} costs ${a.cost} berries`); ghost = null; return art.want(); }
    const kind = wood(S().map).kind[y]?.[x];
    if (!free(S(), k, x, y)) { sfx.nope(); toast(sitter(S(), x, y) ? 'Somebody’s sitting there' : kind === 'trail' ? 'Not on the trail' : kind === 'lily' ? 'Only a frog can sit on a lily pad' : kind === 'water' ? 'Too wet' : 'Nobody can sit on a stone'); ghost = null; return art.want(); }
    sh.start();
    const t = place(S(), k, x, y);
    slips.push({ was: 'place', id: t.id, cost: a.cost, at: S().clock });
    sfx.place(); sfx.sprout(ORDER.indexOf(k)); haptic(14);
    art.happened([{ e: 'placed', id: t.id, x: x + .5, y: y + .5 }]);
    say(`${a.name} on row ${y + 1}, column ${x + 1}. ${S().berries} berries left`);
    drop(); sh.paint(); sh.save();
  }
  function grow(id, br) {
    const t = S().animals.find(a => a.id === id), up = t && steps(t).find(s => s.br === br);
    if (!up || !sh.live()) return;
    if (S().berries < up.cost) { sfx.nope(); toast(`You need ${up.cost - S().berries} more berries`); return; }
    const was = t.br; sh.start();
    upgrade(S(), id, br);
    slips.push({ was: 'grow', id, cost: up.cost, br: was, at: S().clock });
    sfx.grow(t.lv); haptic(t.lv === 4 ? [18, 40, 30] : 18); tip = null;
    art.happened([{ e: 'grown', id, x: t.x + .5, y: t.y + .5 }]);
    if (t.lv === 4) noteFeat('larder.grown', S().animals.filter(a => a.lv === 4).length);
    sh.paint(); sh.save();
  }
  function sendHome(id) {
    if (!sh.live()) return;
    const t = S().animals.find(a => a.id === id), back = worthBack(t);
    sell(S(), id); slips.push({ was: 'sell', t, cost: back, at: S().clock });
    sfx.undo(); art.happened([{ e: 'gone', x: t.x + .5, y: t.y + .5 }]);
    drop(); sh.paint(); sh.save();
  }
  // Undo works on anything done since the last wave began, or in the last few
  // seconds once bugs are about.
  const canTakeBack = () => { const s = slips.at(-1); return !!s && !S().over && (S().phase === 'build' || S().clock - s.at < SLIP) && (s.was !== 'sell' || S().berries >= s.cost); };
  function takeBack() {
    if (!canTakeBack()) return;
    const s = slips.pop(), t = S().animals.find(a => a.id === s.id);
    if (s.was === 'place') { S().animals = S().animals.filter(a => a !== t); S().berries += s.cost; }
    else if (s.was === 'grow') { t.lv--; t.br = s.br; t.spent -= s.cost; S().berries += s.cost; }
    else { S().animals.push(s.t); S().berries -= s.cost; }
    rally(S()); drop(); sfx.undo(); sh.paint(); sh.save();
  }
  function hint() {
    const i = bestIdea(S());
    if (!i || S().over) { toast('You’ve thought of everything'); return false; }
    if (i.wait) { toast(`Save up. ${i.do === 'up' ? 'Growing your ' + ANIMALS[i.k].name.toLowerCase() : 'Another ' + ANIMALS[i.k].name.toLowerCase()} at ${i.cost} berries is worth the wait`); return false; }
    drop();
    const why = reason(i);
    if (i.do === 'place') { take(i.k); aimAt(i.x, i.y); tip = { x: i.x, y: i.y }; note(`${ANIMALS[i.k].name} here`, why, 6000); }
    else { sel = i.id; tip = { x: i.x, y: i.y, br: i.br }; const up = steps(S().animals.find(t => t.id === i.id)).find(s => s.br === i.br); toast(`Grow this one: ${up.name}. ${up.text}`, 4200); }
    return true;
  }
  function reason(i) {
    const kinds = waveKinds(S(), S().wave + 1).map(k => k[0]), has = (f) => kinds.find(k => BUGS[k][f]), st = stats(i.k, 1), kind = wood(S().map).kind[i.y][i.x];
    if (st.sees && has('hid')) return 'Hidden bugs are next.';
    if (st.air && has('fly') && i.k !== 'squirrel') return 'It can reach the ones that fly.';
    if (st.pierce && has('armour')) return 'Its strikes go through armour.';
    if (kind === 'stump') return 'The stump lets it reach further.';
    return { bear: 'Slowing them helps everyone nearby.', hedgehog: 'There’s a lot of trail all round it.', bunny: 'It speeds up everyone beside it.', raccoon: 'Berries now pay for more later.' }[i.k] || 'It covers a good stretch of trail.';
  }

  // ---------- waves ----------
  function go(early = false) {
    if (!sh.live()) return;
    const s = S();
    if (s.phase === 'wave' && !early) { paused = !paused; before = 0; sfx.tap(); paintAll(); if (paused) sh.save(); return; }
    if (!canCall(s)) return;
    if (!s.animals.length) { sfx.nope(); toast('Put an animal beside the trail first'); return; }
    sh.start();
    if (s.phase === 'build') { G.marks.push(bookmark(s)); G.marks = G.marks.slice(-BACK - 1); }
    callWave(s); slips = []; paused = false; auto = 0; before = 0;
    if (pick && s.berries < ANIMALS[pick].cost) drop();
    tip = null;
    sfx.horn(wave(s, s.wave).some(g => BUGS[g.k].boss)); haptic(20);
    sh.paint(); sh.save(); wake();
  }
  function faster() { speed = SPEEDS[(SPEEDS.indexOf(speed) + 1) % SPEEDS.length]; store.set('larder.speed', speed); sfx.tap(); paintAll(); }

  // sounds: a crowd can set off dozens at once, so each kind waits its turn
  const lastHeard = {};
  function hear(name, gap, ...a) { const now = performance.now(); if (now - (lastHeard[name] || 0) < gap) return; lastHeard[name] = now; sfx[name](...a); }
  const HEARD = {
    throw: () => hear('cone', 70), lob: () => hear('lob', 90), quills: () => hear('quills', 90), swoop: () => hear('swoop', 100), flame: () => hear('flame', 230),
    splat: () => hear('splat', 90), prick: () => hear('stamp', 90, 2), steal: () => hear('flip', 120), crack: () => { hear('shellcrack', 90); haptic(12); },
    tongue: (e) => { if (e.gulp) { hear('gulp', 90); haptic(12); } else hear('lick', 90); },
    hit: (e) => { if (e.hard) hear('tink', 110); }, mend: () => hear('hint', 600), spin: () => hear('flip', 200), hatch: () => hear('freed', 200, 0),
    stamp: () => { hear('stomp', 200); haptic([30, 30, 20]); }, boss: (e) => { sfx.stomp(); note(BUGS[e.k].name, BUGS[e.k].tip, 5000); haptic([30, 50, 40]); },
    bite: () => { hear('munch', 120); haptic(45); replay(acornBox, 'is-hurt'); },
  };
  function beaten(e) {
    // beating bugs quickly, one after another, climbs a scale
    chain = S().clock - chainAt < .9 ? chain + 1 : 1; chainAt = S().clock;
    if (e.boss) { sfx.peak(); sfx.win(); haptic([40, 40, 40, 40, 70]); } else if (!e.gulp) hear('burst', 45, Math.min(14, chain - 1));
    if (chain >= 5) { chainEl.innerHTML = `<b>${chain}</b> in a row`; if (chain % 5 === 0) { replay(chainEl, 'is-pop'); sfx.combo(Math.floor(chain / 5) - 1); haptic(16 + Math.min(20, chain)); } chainEl.classList.add('is-on'); noteFeat('larder.chain', chain); }
  }
  function tell(ev) {
    for (const e of ev) {
      HEARD[e.e]?.(e);
      if (e.e === 'beaten') beaten(e);
      if (e.e === 'cleared') clear(e);
      if (e.e === 'lost') lost();
      if (e.e === 'won') won();
    }
  }
  function clear(e) {
    const s = S();
    if (!isScoped()) { const all = held(), k = heldKey(s.map, G.level); if ((all[k] || 0) < s.wave) store.set('larder.held', { ...all, [k]: s.wave }); }
    if (!s.over) { sfx.cleared(e.wave); haptic([16, 40, 24]); note(`Wave ${e.wave} seen off`, `+${e.pay} berries` + (e.wages ? `, and ${e.wages} more from the raccoons.` : '.'), 3200); auto = setting('larderAuto') ? 3 : 0; }
    slips = []; sh.paint(); sh.save();
  }
  function won() {
    drop();
    const map = S().map, at = MAPS.findIndex(m => m.id === map), next = [...MAPS.slice(at + 1), ...MAPS.slice(0, at + 1)].find(m => !wonOn(m.id, G.level)) || MAPS[(at + 1) % MAPS.length];
    if (!isScoped()) store.set('larder.map', next.id);
    G.marks = [];
    sh.win({ fewest: S().lost, countName: S().lost === 1 ? 'acorn lost' : 'acorns lost', title: 'The larder’s safe!', stamp: 'Held', delay: 700,
      line: S().lost ? `${S().acorns} acorns for the winter, and ${S().eaten} bugs seen off.` : `Not one acorn lost, and ${S().eaten} bugs seen off.`,
      more: [{ label: 'Hold on longer', onClick: longer }] });
  }
  // keep going past the last wave, for as long as you can hold
  function longer() {
    G.S.over = null; G.S.endless = true; G.state = 'ready'; nextWas = '';
    sh.start(); sh.paint(); sh.save();
    toast('The waves keep coming, and a boss every five. See how long you last', 3600);
  }
  function lost() {
    drop();
    const s = S(), left = L().rewinds - G.back, mark = G.marks[0];
    if (!s.endless && left > 0 && mark) {
      sfx.nope(); haptic(60);
      return setTimeout(() => modal({ owner: root, stamp: 'Oh no', title: 'They’re in the larder.', body: `Wave ${s.wave} got through. You can go back to the start of wave ${mark.wave + 1} and try something else${left > 1 ? `, ${left} more times` : ', this once'}.`,
        buttons: [{ label: 'Go back', kind: 'btn--teal', onClick: rewind }, { label: 'Give up', onClick: giveUp }] }), 900);
    }
    giveUp();
  }
  function rewind() {
    G.back++; goBack(S(), G.marks[0]); G.marks = []; paused = false; slips = []; nextWas = '';
    art.reset(); sfx.undo(); sh.paint(); sh.save();
    toast('Back a few waves. Your berries and animals are as they were', 3200);
  }
  function giveUp() {
    const s = S();
    if (s.endless) noteFeat('larder.wave', s.wave - 1);
    sh.lose({ stamp: s.endless ? 'Well held' : 'Lost', title: s.endless ? `${s.wave - 1} waves!` : 'The larder’s empty.', delay: 500,
      body: s.endless ? `You held ${mapById(s.map).name} long after winter was safe. Best here: ${held()[heldKey(s.map, G.level)] || s.wave - 1} waves.` : `You held out to wave ${s.wave} of ${L().waves}.` });
  }

  // ---------- the clock ----------
  function wake() { if (!raf && !sh.closed()) { before = 0; raf = requestAnimationFrame(frame); } }
  let painted = 0, slow = 0;
  function frame(now) {
    raf = 0;
    if (sh.closed()) return;
    let dt = before ? Math.min(.1, (now - before) / 1000) : 0;
    slow = running() && dt ? slow * .98 + dt * .02 : 0;
    if (slow > .03) { slow = 0; art.soften(); }
    before = now;
    if (document.querySelector('.modal-wrap')) dt = 0;       // a card is up: hold everything
    if (running() && dt) {
      owed = Math.min(owed + dt * speed, .25);
      const ev = [];
      while (owed >= TICK && !S().over && S().phase === 'wave') { owed -= TICK; step(S(), ev); }
      art.happened(ev); tell(ev);
      if (now - painted > 90) { painted = now; paintLive(); }
    } else if (auto && dt && S().phase === 'build' && !S().over && !pick && !sel) { auto -= dt; if (auto <= 0) { auto = 0; go(); } }
    if (chain >= 5 && S().clock - chainAt > .9 || S().phase === 'build') chainEl.classList.remove('is-on');
    art.paint(dt * (running() ? Math.sqrt(speed) : 1));
    raf = requestAnimationFrame(frame);
  }
  // the few things that move during a wave
  function paintLive() {
    const s = S();
    setText(acorns, s.acorns); setText(berries, s.berries);
    if (shownBerries !== s.berries) { shownBerries = s.berries; afford(); }
    paintNext(); if (sel) paintPanel();
    sh.play.btns.back.disabled = !canTakeBack();
    const boss = s.bugs.find(b => BUGS[b.k].boss);
    bossBar.hidden = !boss;
    if (boss) { setText(bossName, BUGS[boss.k].name); bossFill.style.transform = `scaleX(${Math.max(0, boss.hp / boss.max)})`; }
  }
  function onHide() { if (document.hidden && running()) { paused = true; paintAll(); sh.save(); } }

  // ---------- cards ----------
  function showNext() {
    const s = S(), n = s.wave + 1;
    modal({ owner: root, title: `Wave ${n}`,
      body: h('ul', { class: 'ld-list' }, ...waveKinds(s, n).map(([k, c]) => h('li', {}, h('span', { class: 'ld-list-art', html: bugSVG(k) }), h('span', {}, h('strong', {}, `${c} × ${BUGS[k].name}`), h('span', {}, BUGS[k].tip))))),
      buttons: [{ label: 'Right', kind: 'btn--teal', dismiss: true }] });
  }
  function mapSVG(m) {
    const line = (t) => t.map(([x, y]) => `${x + .5},${y + .5}`).join(' ');
    return `<svg viewBox="0 0 ${COLS} ${ROWS}" aria-hidden="true"><rect width="${COLS}" height="${ROWS}" class="m-g"/>${m.water.map(([x, y]) => `<rect x="${x}" y="${y}" width="1.04" height="1.04" class="m-w"/>`).join('')}${['m-o', 'm-t'].map(c => m.trails.map(t => `<polyline points="${line(t)}" class="${c}"/>`).join('')).join('')}${m.stumps.map(([x, y]) => `<circle cx="${x + .5}" cy="${y + .5}" r=".32" class="m-s"/>`).join('')}<circle cx="${m.trails[0].at(-1)[0] + .5}" cy="${m.trails[0].at(-1)[1] + .5}" r=".85" class="m-l"/></svg>`;
  }
  function showWoods() {
    const wrap = h('div', { class: 'modal-wrap sheet-wrap' }), close = () => { wrap.classList.add('out'); setTimeout(() => wrap.remove(), 180); };
    let level = G.level;
    const seg = h('div', { class: 'seg' }, ...Object.entries(LEVELS).map(([k, v]) => h('button', { 'data-k': k, onclick: () => { sfx.tap(); level = k; draw(); } }, h('span', {}, v.label), h('small', { class: 'seg-sub' }, v.sub))));
    const list = h('div', { class: 'ld-woods' });
    const choose = (id) => {
      sfx.tap();
      const start = () => { store.set('larder.map', id); sh.newGame(level); };
      close();
      if (G.state !== 'playing') return start();
      modal({ owner: root, title: `Off to ${mapById(id).name}?`, body: G.rec ? 'You’ll leave this wood behind.' : 'This wood will be thrown away, and it counts as a loss.', buttons: [{ label: 'Go', kind: 'btn--tomato', onClick: start }, { label: 'Stay', dismiss: true }] });
    };
    function draw() {
      [...seg.children].forEach(b => b.setAttribute('aria-pressed', String(b.dataset.k === level)));
      list.replaceChildren(...MAPS.map(m => { const best = held()[heldKey(m.id, level)] || 0, won = wonOn(m.id, level);
        return h('button', { class: 'ld-wood' + (m.id === S().map && level === G.level ? ' is-here' : ''), 'aria-label': `${m.name}. ${m.note} ${won ? 'Held.' : best ? `Best wave ${best}.` : ''}`, onclick: () => choose(m.id) },
          h('span', { class: 'ld-wood-map', html: mapSVG(m) }), h('strong', {}, m.name), h('small', { class: 'mono' }, won ? (best > LEVELS[level].waves ? `held · ${best}` : 'held') : best ? `wave ${best}/${LEVELS[level].waves}` : 'not tried'), won ? h('i', { class: 'ld-tick', html: icon.check }) : null); }));
    }
    draw();
    wrap.dismiss = close;
    wrap.append(h('div', { class: 'sheet panel' }, h('div', { class: 'sheet-head' }, h('h2', { class: 'ink-title' }, 'Woods'), h('button', { class: 'btn btn--icon', 'aria-label': 'Close', html: icon.close, onclick: () => { sfx.tap(); close(); } })), h('div', { class: 'ld-levels' }, seg), list));
    wrap.addEventListener('click', (e) => { if (e.target === wrap) close(); });
    document.body.append(wrap); sfx.open();
  }

  // ---------- fingers, mouse and keys ----------
  const cell = (e, lift = 0) => { const r = over.getBoundingClientRect(), u = art.unit(); return [Math.floor((e.clientX - r.left) / u), Math.floor((e.clientY - r.top) / u - lift)]; };
  const onBoard = (e) => { const r = over.getBoundingClientRect(); return e.clientX >= r.left && e.clientX < r.right && e.clientY >= r.top && e.clientY < r.bottom; };
  let pressing = false;
  over.addEventListener('pointerdown', (e) => {
    if (e.button) return;
    pressing = true;
    if (pick) { tip = null; aimAt(...cell(e)); try { over.setPointerCapture(e.pointerId); } catch { /* gone */ } }
  });
  over.addEventListener('pointermove', (e) => { if (pick && !tip && (pressing || e.pointerType === 'mouse')) aimAt(...cell(e)); else if (pick && tip && pressing) { tip = null; aimAt(...cell(e)); } });
  over.addEventListener('pointerleave', (e) => { if (pick && !pressing && !tip && e.pointerType === 'mouse') { ghost = null; art.want(); } });
  over.addEventListener('pointerup', (e) => {
    if (!pressing) return;
    pressing = false;
    const [x, y] = cell(e);
    if (pick) { if (onBoard(e)) put(x, y); else { ghost = null; art.want(); } return; }
    // a square is small under a thumb: the nearest animal will do
    let at = [x, y];
    if (!sitter(S(), x, y) && e.pointerType !== 'mouse') {
      const r = over.getBoundingClientRect(), u = art.unit(), fx = (e.clientX - r.left) / u - .5, fy = (e.clientY - r.top) / u - .5;
      const near = S().animals.map(t => [Math.hypot(t.x - fx, t.y - fy), t]).sort((a, b) => a[0] - b[0])[0];
      if (near && near[0] < .95) at = [near[1].x, near[1].y];
    }
    tapAt(...at);
  });
  over.addEventListener('pointercancel', () => { pressing = false; if (!tip) ghost = null; art.want(); });
  function tapAt(x, y) {
    const t = sitter(S(), x, y);
    if (t) { const same = sel === t.id; drop(); if (!same) sel = t.id; sfx.pick(); say(same ? 'Closed' : `${ANIMALS[t.k].name}, step ${t.lv}`); }
    else if (sel || tip) drop();
    else return;
    paintAll();
  }
  // a card can be tapped, or dragged straight out onto the wood
  tray.addEventListener('pointerdown', (e) => { const c = e.target.closest('.ld-card'); if (c && !e.button) drag = { k: c.dataset.k, x: e.clientX, y: e.clientY, id: e.pointerId, on: false, touch: e.pointerType !== 'mouse' }; });
  function onMove(e) {
    if (!drag || e.pointerId !== drag.id) return;
    if (!drag.on) { if (Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < 10) return; drag.on = true; if (pick !== drag.k) take(drag.k); }
    aimAt(...cell(e, drag.touch ? 1.1 : 0)); // above the finger, where you can see it
  }
  function onUp(e) {
    if (!drag || e.pointerId !== drag.id) return;
    const d = drag; drag = null;
    if (!d.on) return;
    swallow = performance.now();
    const [x, y] = cell(e, d.touch ? 1.1 : 0);
    if (e.type === 'pointerup' && x >= 0 && y >= 0 && x < COLS && y < ROWS) put(x, y); else { drop(); paintAll(); }
  }
  let swallow = -999;
  tray.addEventListener('click', (e) => { const c = e.target.closest('.ld-card'); if (c && performance.now() - swallow > 250) take(c.dataset.k); });
  document.addEventListener('pointermove', onMove); document.addEventListener('pointerup', onUp); document.addEventListener('pointercancel', onUp);
  function onKey(e) {
    if (document.querySelector('.modal-wrap') || e.ctrlKey || e.metaKey || e.altKey || e.target.matches?.('input, textarea')) { if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && !document.querySelector('.modal-wrap')) { e.preventDefault(); takeBack(); } return; }
    const k = e.key, onBtn = e.target.closest?.('button'), dir = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[k];
    if (k >= '1' && k <= '8') take(ORDER[k - 1]);
    else if (k === 'Escape') { drop(); paintAll(); }
    else if (k === ' ' && !onBtn) go();
    else if (k.toLowerCase() === 'f') faster();
    else if (k.toLowerCase() === 'n') go(true);
    else if (k.toLowerCase() === 'u' && sel) { const t = S().animals.find(a => a.id === sel), up = steps(t); if (up.length === 1) grow(sel, up[0].br); }
    else if (k.toLowerCase() === 'x' && sel) sendHome(sel);
    else if (dir) {
      over.focus({ preventScroll: true }); // so Enter goes to the wood, not to the last button pressed
      cursor = cursor ? { x: Math.max(0, Math.min(COLS - 1, cursor.x + dir[0])), y: Math.max(0, Math.min(ROWS - 1, cursor.y + dir[1])) } : { x: 4, y: 5 };
      if (pick) { tip = null; aimAt(cursor.x, cursor.y); } else { tip = { ...cursor }; art.want(); }
      const t = sitter(S(), cursor.x, cursor.y); say(t ? `${ANIMALS[t.k].name}, step ${t.lv}` : wood(S().map).kind[cursor.y][cursor.x] + `, row ${cursor.y + 1}, column ${cursor.x + 1}`);
    }
    else if (k === 'Enter' && !onBtn && cursor) { if (pick) put(cursor.x, cursor.y); else tapAt(cursor.x, cursor.y); }
    else return;
    e.preventDefault();
  }
  document.addEventListener('keydown', onKey);
  document.addEventListener('visibilitychange', onHide);

  function fit() {
    const w = field.clientWidth, hh = field.clientHeight, wide = w >= 760 && hh < w * 1.15;
    field.classList.toggle('is-wide', wide);
    const main = field.firstChild, cs = getComputedStyle(field), padX = parseFloat(cs.paddingLeft) * 2, padY = parseFloat(cs.paddingTop) + parseFloat(cs.paddingBottom);
    const roomW = wide ? w - padX - dock.offsetWidth - 28 : w - padX, roomH = hh - padY - top.offsetHeight - (wide ? 10 : dock.offsetHeight + 16);
    const u = Math.max(11, Math.min(64, Math.floor(Math.min(roomW / COLS, roomH / ROWS) * 4) / 4));
    main.style.width = Math.max(u * COLS, Math.min(roomW, wide ? 250 : 460)) + 'px';
    board.style.width = u * COLS + 'px'; board.style.height = u * ROWS + 'px';
    art.fit(u); art.paint(0); paintPanel();
  }
  const ro = new ResizeObserver(fit); ro.observe(field);
  const offInk = onSetting((key) => { if (key === 'theme') setTimeout(() => art.reink(), 60); });

  rally(S()); fit(); art.reset(); sh.paint(); paintLive(); wake();
  // closed on the loss card: put the choice up again
  if (S().over === 'lost' && G.state === 'playing') lost();
  return () => {
    cancelAnimationFrame(raf); clearTimeout(noteTimer); ro.disconnect(); offInk();
    document.removeEventListener('keydown', onKey); document.removeEventListener('visibilitychange', onHide);
    document.removeEventListener('pointermove', onMove); document.removeEventListener('pointerup', onUp); document.removeEventListener('pointercancel', onUp);
    sh.dispose();
  };
}
