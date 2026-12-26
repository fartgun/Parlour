// Dawn Chorus: the birds sing, you sing it back. Rules are in rules.js.
import { h } from '../../core/ui.js';
import { sfx, haptic } from '../../core/audio.js';
import { fmtTime } from '../../core/store.js';
import { gameShell, loadGame, replay } from '../../core/shell.js';
import { noteLine } from '../../core/puzzle.js';
import { noteFeat } from '../../core/achievements.js';
import { icon } from '../../core/icons.js';
import { LEVELS, newSong, sing } from './rules.js';

const HINTS = { easy: 5, medium: 4, hard: 3 }; // a hint is hearing it once more
const I = '#1d1b2e', P = '#f3ebdd', L = `stroke="${I}" stroke-width="3" stroke-linejoin="round" stroke-linecap="round"`;
const BIRDS = [
  { name: 'Robin', ink: 'tomato', top: '' , belly: 'tomato', body: 'brown' },
  { name: 'Bluebird', ink: 'sky', top: `<path d="M34 18Q30 6 22 6 26 12 25 20z" fill="var(--sky)" ${L}/>`, belly: null, body: 'sky' },
  { name: 'Canary', ink: 'mustard', top: '', belly: null, body: 'mustard' },
  { name: 'Finch', ink: 'moss', top: `<path d="M30 17q9-9 19 0-9 6-19 0z" fill="${I}"/>`, belly: 'mustard', body: 'moss' },
  { name: 'Hoopoe', ink: 'lilac', top: `<path d="M30 20L16 14 24 13 19 4 29 10 31 1 37 12z" fill="var(--mustard)" ${L}/>`, belly: null, body: 'lilac' },
  { name: 'Flamingo', ink: 'rose', top: '', belly: null, body: 'rose' },
];
const bird = (k) => { const b = BIRDS[k]; return `<svg viewBox="0 0 80 74" aria-hidden="true">
  <path d="M30 60v10M42 60v10" ${L}/><path d="M20 44L4 34 6 50z" fill="var(--${b.body})" ${L}/>${b.top}
  <path d="M16 46Q16 32 26 26 28 12 42 13 56 14 56 30 60 60 36 62 16 62 16 46z" fill="var(--${b.body})" ${L}/>
  ${b.belly ? `<path d="M55 32Q58 58 38 60 36 40 55 32z" fill="var(--${b.belly})"/>` : `<path d="M54 36Q55 58 39 60 38 44 54 36z" fill="${P}" opacity=".55"/>`}
  <path d="M20 42Q34 36 38 46 34 56 22 52z" fill="${I}" opacity=".25"/>
  <circle cx="45" cy="25" r="4" fill="${P}" stroke="${I}" stroke-width="2"/><circle cx="46" cy="25" r="1.8" fill="${I}"/>
  <g class="ch-shut"><path d="M55 25L70 30 55 34z" fill="var(--mustard)" ${L}/></g>
  <g class="ch-open"><path d="M54 24L70 17 60 29zM54 34L68 39 60 29z" fill="var(--mustard)" ${L}/></g></svg>`; };
const NOTE = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 18V5l10-2v12"/><ellipse cx="6.500" cy="18" rx="3.500" ry="2.800"/><ellipse cx="16.500" cy="15" rx="3.500" ry="2.800"/></svg>'.replace(/\.(\d)00/g, '.$1');
const HEART = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 21C3 14 2 9 4 6q4-4 8 1 4-5 8-1 2 3-8 15z"/></svg>';
const INTRO = [
  { art: `<div class="ch-mini"><i class="is-singing" style="--c:var(--tomato)">${bird(0)}</i><i style="--c:var(--sky)">${bird(1)}</i></div>`, text: 'Watch and listen: one bird sings, then it’s your turn to tap it.' },
  { art: `<div class="ch-mini"><i class="n">1</i><i class="n">2</i><i class="n">3</i></div>`, text: 'The song grows by a note each time. Sing it all back to the end. Three wrong notes and they fly off.' },
];

const usable = (g) => Array.isArray(g.song) && g.song.length === LEVELS[g.level].long && g.n >= 1 && g.n <= g.song.length;
const fresh = (level) => ({ level, ...newSong(level), time: 0, state: 'ready', hintsUsed: 0, undosUsed: 0 });

export function mount(root, { exit }) {
  let G = loadGame('chorus', usable, fresh);
  let phase = 'wait', timers = [], els = []; // wait (for Listen), song, yours
  const later = (fn, ms) => timers.push(setTimeout(() => { if (!sh.closed()) fn(); }, ms));
  const hush = () => { timers.forEach(clearTimeout); timers = []; els.forEach(e => e.classList.remove('is-singing')); };

  const note = noteLine();
  const lives = h('div', { class: 'ch-lives', role: 'img' });
  const bar = h('div', { class: 'ch-bar', 'aria-hidden': 'true' });
  const tree = h('div', { class: 'ch-tree' });
  const listen = h('button', { class: 'btn btn--teal ch-listen', onclick: () => { listen.hidden = true; sh.start(); play(150); } }, h('span', { html: icon.play }), 'Listen');
  const field = h('div', { class: 'pz-field ch-field' }, h('div', { class: 'ch-top' }, note.el, lives), bar, tree, h('div', { class: 'ch-foot' }, listen));

  const sh = gameShell(root, {
    id: 'chorus', title: 'Dawn Chorus', noun: 'song', levels: LEVELS, exit, field,
    game: () => G, fresh: (lv) => { G = fresh(lv); },
    hints: HINTS, onHint: again, intro: INTRO, paused: () => phase !== 'yours',
    stats: () => [['time', fmtTime(G.time)], ['song', `${G.n}/${G.song.length}`], ['slips', `${G.slips}/${LEVELS[G.level].lives}`]],
    onNew: () => { hush(); build(); },
  });

  function build() {
    const { birds } = LEVELS[G.level];
    phase = 'wait'; listen.hidden = !['ready', 'live'].includes(G.state);
    tree.dataset.n = birds;
    els = BIRDS.slice(0, birds).map((b, k) => h('button', { class: 'pz-cell ch-bird', 'data-i': k, 'aria-label': b.name, style: `--c:var(--${b.ink})`, onclick: (e) => { if (e.detail === 0) tap(k); }, onpointerdown: (e) => { if (e.button <= 0) tap(k); }, html: `${bird(k)}<u>${NOTE}</u>` }));
    tree.replaceChildren(...els);
    paint(); sh?.paint();
  }
  function paint(words) {
    const { lives: max } = LEVELS[G.level], n = max - G.slips;
    lives.innerHTML = Array.from({ length: max }, (_, k) => `<span class="${k < n ? 'is-on' : ''}">${HEART}</span>`).join('');
    lives.setAttribute('aria-label', `${n} ${n === 1 ? 'slip' : 'slips'} left`);
    bar.innerHTML = G.song.map((_, k) => `<i class="${k < G.n ? 'is-in' : ''}${k < G.at || G.state === 'won' ? ' is-on' : ''}"></i>`).join('');
    field.classList.toggle('is-yours', phase === 'yours');
    note.say(words || (phase === 'song' ? 'Listen' : phase === 'yours' ? (G.n === 1 ? 'Now you: tap the one that sang' : 'Now you, in the same order') : 'Ready when you are'));
  }
  const chirp = (k, ms) => { const el = els[k]; sfx.chirp(k, ms); el.classList.remove('is-singing'); void el.offsetWidth; el.classList.add('is-singing'); later(() => el.classList.remove('is-singing'), ms); };

  function play(wait = 700) {
    hush(); phase = 'song'; G.at = 0; paint();
    // a long song goes a little quicker
    const { beat } = LEVELS[G.level], gap = beat * (1 - Math.min(G.n, 12) * .018);
    G.song.slice(0, G.n).forEach((b, k) => later(() => chirp(b, gap * .72), wait + k * gap));
    later(() => { phase = 'yours'; paint(); }, wait + G.n * gap);
  }
  function tap(k) {
    if (!sh.live()) return;
    if (phase !== 'yours') { if (phase === 'wait') replay(listen, 'is-nudge'); return; }
    const last = G.song[G.at], r = sing(G, k);
    if (r === 'slip' || r === 'lost') {
      hush(); sfx.nope(); haptic(35); replay(els[k], 'is-shake'); phase = 'song';
      if (r === 'lost') {
        phase = 'wait'; paint('And off they fly');
        els.forEach((el, i) => later(() => { el.classList.add('is-off'); sfx.swoop(); }, 350 + i * 90));
        return sh.lose({ title: 'They’ve flown.', stamp: 'Off key', body: `You kept up for ${G.n - 1} of ${G.song.length} notes. It was the ${BIRDS[last].name} next.`, delay: 1300 });
      }
      paint(`That was the ${BIRDS[last].name}’s turn. Once more`); sh.paint(); sh.save();
      later(() => chirp(last, 380), 500);
      return later(() => play(300), 1400);
    }
    chirp(k, 300);
    if (r === 'note') { paint(); return sh.save(); }
    if (r === 'song') return win();
    phase = 'song'; haptic(14); paint('Lovely'); sh.paint(); sh.save();
    later(() => play(500), 650);
  }
  function again() {
    if (phase !== 'yours') return false;
    play(200);
  }
  function win() {
    phase = 'wait';
    if (!G.slips && !G.hintsUsed) noteFeat('chorus.perfect', 1, 'add');
    sh.win({ title: G.slips ? 'What a chorus.' : 'Note perfect.', stamp: 'Good morning', fewest: G.slips, countName: G.slips === 1 ? 'slip' : 'slips', delay: 1900 });
    paint('The whole chorus'); haptic([14, 60, 30]);
    for (let r = 0; r < 2; r++) els.forEach((_, k) => later(() => chirp(k, 220), 450 + (r * els.length + k) * 100));
  }
  const onKey = (e) => { const k = +e.key - 1; if (k >= 0 && k < els.length && !e.repeat && !document.querySelector('.modal-wrap')) tap(k); };
  document.addEventListener('keydown', onKey);
  // nothing sings to an empty room: leaving the app stops the song
  const away = () => { if (document.hidden && phase !== 'wait' && sh.live()) { hush(); phase = 'wait'; G.at = 0; listen.hidden = false; paint(); } };
  document.addEventListener('visibilitychange', away);

  build();
  return () => { hush(); document.removeEventListener('keydown', onKey); document.removeEventListener('visibilitychange', away); sh.dispose(); };
}
