// Settings screen: sound, volume, music, theme, vibration and progress
// backups. Opened
// from the gear on the hub. Options for a single game live in that game
// (see core/game-options.js). Every change saves at once and takes effect
// everywhere (see core/settings.js).
import { h, topBar, modal, toast } from './core/ui.js';
import { icon } from './core/icons.js';
import { current, describe, saveFile, backupCode, readBackup, restore, undoInfo, undoRestore, justRestored } from './core/backup.js';
import { sfx, haptic, canVibrate, NATURE, natureFor } from './core/audio.js';
import { setting, setSetting, onSetting, THEMES, themeChoice, themeLock, currentTheme } from './core/settings.js';
import { installControl, installMode, onInstallChange } from './core/install.js';
import { syncCard } from './core/sync.js';
import { BACKS, backLock, currentBack, themeBack, backSwatch } from './core/cardbacks.js';
import { definitions } from './core/achievements.js';

export function mount(root, { exit }) {
  const { bar } = topBar({ title: 'Settings', onBack: exit, sound: false });
  const main = h('main', { class: 'set' });
  root.append(bar, main);

  // an Inkpress on/off switch
  function toggle(key, label, onFlip) {
    const btn = h('button', { class: 'switch', role: 'switch', 'aria-label': label });
    const paint = () => btn.setAttribute('aria-checked', String(!!setting(key)));
    btn.addEventListener('click', () => { setSetting(key, !setting(key)); paint(); onFlip?.(setting(key)); });
    paint();
    return btn;
  }
  const row = (title, sub, control, cls = '') => h('div', { class: 'set-row ' + cls },
    h('div', { class: 'set-label' }, h('strong', {}, title), sub ? h('span', {}, sub) : null),
    control);

  // volume: a chunky slider; ticks as it moves, chimes where it lands
  const vol = h('input', { class: 'slider', type: 'range', min: '0', max: '100', step: '5', 'aria-label': 'Volume' });
  const volOut = h('output', { class: 'set-val mono' });
  const paintVol = () => {
    const v = Math.round(setting('volume') * 100);
    vol.value = v; volOut.textContent = v ? v + '%' : 'off';
    vol.style.setProperty('--fill', v + '%');
  };
  let lastTick = 0;
  vol.addEventListener('input', () => {
    setSetting('volume', vol.value / 100); paintVol();
    const now = performance.now();
    if (now - lastTick > 90) { lastTick = now; sfx.tap(); }
  });
  vol.addEventListener('change', () => sfx.score(3));
  paintVol();

  // theme picker: a little printed sample of each theme
  const themes = h('div', { class: 'theme-grid', role: 'radiogroup', 'aria-label': 'Theme' });
  const sample = ([bg, ink, a, b, c]) => h('span', { class: 'theme-sample', style: `--bg:${bg};--fg:${ink};--a:${a};--b:${b};--c:${c}` },
    h('i', { class: 'ts-tile' }, h('i', { class: 'ts-art' }), h('i', { class: 'ts-line' }), h('i', { class: 'ts-line ts-line--short' })),
    h('i', { class: 'ts-dots' }, h('i'), h('i'), h('i')));
  const badges = Object.fromEntries(definitions().map(a => [a.id, a]));
  // what to say about something that can't be picked yet
  const earn = (id) => `Earn “${badges[id].name}”: ${badges[id].desc.toLowerCase()}`;
  const lockNote = (lock) => lock.season ? `Here ${lock.season.when}` : `Earn “${badges[lock.badge].name}”`;
  const [paper, night, ...extra] = THEMES;
  const choices = [
    ...[paper, night].map(t => ({ id: t.id, name: t.name, note: t.note, art: sample(t.swatch) })),
    { id: 'auto', name: 'Auto', note: `${paper.name} or ${night.name}, following your device`,
      art: h('span', { class: 'theme-split' }, sample(paper.swatch), sample(night.swatch)) },
    // seasonal themes only appear in their season
    ...extra.filter(t => !themeLock(t)?.season).map(t => ({ id: t.id, name: t.name, note: t.note, art: sample(t.swatch), theme: t })),
  ];
  // a chosen theme that's out of season shows its stand-in (Paper or Night) as on
  const shownChoice = () => { const t = themeChoice(); return themeLock(THEMES.find(x => x.id === t)) ? currentTheme().id : t; };
  const paintTheme = () => themes.querySelectorAll('.theme-card').forEach(b => {
    const on = b.dataset.t === shownChoice();
    b.setAttribute('aria-checked', String(on));
  });
  choices.forEach(c => {
    const lock = themeLock(c.theme);
    themes.append(h('button', {
      class: 'theme-card' + (lock ? ' is-locked' : ''), role: 'radio', 'data-t': c.id,
      'aria-label': lock ? `${c.name} theme, locked` : null,
      onclick: () => {
        if (lock) {
          sfx.nope();
          return toast(lock.season ? `${c.name} is a ${lock.season.name} theme. It’s here ${lock.season.when}.` : earn(lock.badge));
        }
        if (shownChoice() === c.id) return; setSetting('theme', c.id); paintTheme(); sfx.flip(); haptic(12);
      },
    }, h('span', { class: 'theme-art' }, c.art, lock ? h('span', { class: 'theme-lock', html: icon.lock }) : null),
      h('strong', {}, c.name),
      h('span', { class: 'theme-note' }, lock ? lockNote(lock) : c.note),
      c.theme?.season && !lock ? h('span', { class: 'theme-season mono' }, `Until ${({ winter: 'March', christmas: '7 January', newyear: '7 January', spring: 'June', autumn: 'December', halloween: '8 November', valentine: '22 February' })[c.theme.season]}`) : null,
      h('span', { class: 'stamp theme-on' }, 'On')));
  });
  paintTheme();

  // card backs: the animals, some earned with badges
  const backs = h('div', { class: 'cb-grid', role: 'radiogroup', 'aria-label': 'Card back' });
  const choiceOf = () => setting('cardBack') === 'theme' ? 'theme' : currentBack().id;
  const paintBacks = () => {
    const on = choiceOf();
    backs.replaceChildren(...[{ id: 'theme', name: 'Theme' }, ...BACKS.filter(b => !backLock(b)?.season)].map(b => {
      const auto = b.id === 'theme', lock = auto ? null : backLock(b), open = !lock;
      return h('button', {
        class: 'cb-card' + (open ? '' : ' is-locked'), role: 'radio', 'aria-checked': String(on === b.id),
        'aria-label': open ? `${b.name} card back` : `${b.name} card back, locked`,
        onclick: () => {
          if (!open) {
            sfx.nope();
            const th = THEMES.find(t => t.id === b.theme);
            return toast(lock.season ? `The ${b.name} comes with the ${th.name} theme, here ${lock.season.when}.` : earn(lock.badge));
          }
          if (on === b.id) return;
          setSetting('cardBack', b.id); paintBacks(); sfx.flip(); haptic(12);
        },
      }, h('span', { class: 'cb-frame', html: backSwatch(auto ? themeBack() : b) + (open ? '' : icon.lock) }),
        h('span', { class: 'cb-name mono' }, b.name));
    }));
  };
  paintBacks();
  const offBacks = onSetting((key) => { if (key === 'theme') { paintBacks(); paintKinds(); } });

  const soundRows = h('div', { class: 'set-group' });
  const paintSoundRows = () => soundRows.classList.toggle('is-off', !setting('sound'));

  const buzzNote = canVibrate()
    ? 'A short buzz for matches, combos, finished runs, wins and mistakes. Never on every tap.'
    : 'This browser or device can’t vibrate (desktops and iPhones), so this only applies on Android.';

  // nature sounds: which one, as a row of chips
  const kinds = h('div', { class: 'nature-kinds', role: 'radiogroup', 'aria-label': 'Nature sound' });
  const paintKinds = () => {
    const on = setting('natureKind');
    kinds.replaceChildren(...[{ id: 'theme', name: `Theme · ${natureFor(document.documentElement.dataset.theme).name}` }, ...NATURE].map(n =>
      h('button', { class: 'chip', role: 'radio', 'aria-checked': String(on === n.id),
        onclick: () => { if (setting('natureKind') === n.id) return; setSetting('natureKind', n.id); if (!setting('nature')) { setSetting('nature', true); paintNature(); } paintKinds(); sfx.tap(); } }, n.name)));
  };
  const natureToggle = toggle('nature', 'Nature sounds', () => { paintKinds(); sfx.tap(); });
  const paintNature = () => natureToggle.setAttribute('aria-checked', String(!!setting('nature')));
  paintKinds();

  soundRows.append(
    row('Volume', 'Effects, music and spoken combos.', h('div', { class: 'set-vol' }, vol, volOut), 'set-row--stack'),
    row('Music', 'A gentle ambient tune while you play.', toggle('music', 'Music', on => { if (on) sfx.open(); else sfx.tap(); })),
    row('Nature sounds', 'Soft rain, a stream, waves, wind, a crackling fire or crickets at night, under everything else. Plays with or without the music.',
      h('div', {}, natureToggle), ''),
    h('div', { class: 'set-row set-row--chips' }, kinds),
    row('Theme sounds', 'Each theme adds its own touch to matches and wins, and gives the music its own mood: birdsong in Forest, a roar in Dragon, sleigh bells in Snow.', toggle('themeSounds', 'Theme sounds', on => { sfx.tap(); if (on) sfx.win(); })),
  );

  // install as an app: only while there's something to offer (not once installed)
  const appCard = h('section', { class: 'set-card panel' });
  const paintApp = () => {
    const mode = installMode();
    appCard.hidden = !mode;
    if (!mode) return appCard.replaceChildren();
    appCard.replaceChildren(h('h2', { class: 'set-head mono' }, 'App'),
      mode === 'ios'
        ? row('Add to Home Screen', null, installControl(), 'set-row--stack')
        : row('Install Parlour', 'Opens full screen like a real app, and works offline.', installControl()));
  };
  paintApp();
  const offInstall = onInstallChange(paintApp);

  main.append(
    h('section', { class: 'set-card panel' },
      h('h2', { class: 'set-head mono' }, 'Sound'),
      row('Sound', 'Turns off every sound at once. The speaker in each game does the same.', toggle('sound', 'Sound', on => { paintSoundRows(); if (on) sfx.open(); })),
      soundRows),
    h('section', { class: 'set-card panel' },
      h('h2', { class: 'set-head mono' }, 'Theme'),
      themes,
      h('p', { class: 'set-more mono' }, 'Seasonal themes appear in their season. Tap a locked one to see how to earn it.'),
      row('Moving touches', 'Snow, leaves, bubbles, embers or stars drifting behind the games list, to suit the theme.', toggle('ambient', 'Moving touches', () => sfx.tap()))),
    h('section', { class: 'set-card panel' },
      h('h2', { class: 'set-head mono' }, 'Card backs'),
      backs,
      h('p', { class: 'set-more mono' }, 'Locked animals come with badges. Tap one to see which.')),
    h('section', { class: 'set-card panel' },
      h('h2', { class: 'set-head mono' }, 'Feel'),
      row('Vibration', buzzNote, toggle('vibration', 'Vibration', on => { sfx.tap(); if (on) haptic([18, 50, 28]); }))),
    syncCard(),
    progressCard(row),
    appCard,
    h('p', { class: 'set-foot mono' }, 'Saved on this device. Back up under Progress to carry it to another. Rules for each game are in its own options.'),
    h('p', { class: 'set-links' }, h('a', { href: 'privacy.html' }, 'Privacy policy')),
  );
  paintSoundRows();
  const just = justRestored();
  if (just) setTimeout(() => { toast(just === 'undo' ? 'Restore undone' : 'Progress restored'); haptic([18, 60, 28]); }, 300);

  // keep in step if something else changes a setting (e.g. a game's mute button)
  const off = onSetting((key) => { if (key === 'sound') { paintSoundRows(); main.querySelector('[aria-label="Sound"]')?.setAttribute('aria-checked', String(setting('sound'))); } });
  return () => { off(); offInstall(); offBacks(); };
}

// ---- Progress: backup and restore (see core/backup.js) ----------------------
const when = (d) => d.toLocaleString(undefined, { day: 'numeric', month: 'short', year: 'numeric', hour: 'numeric', minute: '2-digit' });
const plural = (n, one, many = one + 's') => `${n} ${n === 1 ? one : many}`;
const tally = (s) => [plural(s.inPlay, 'game in play', 'games in play'), plural(s.wins, 'win'), plural(s.badges, 'badge'), plural(s.dailies, 'daily', 'dailies')];
const andList = (xs) => xs.slice(0, -1).join(', ') + ' and ' + xs.at(-1);

const fail = (e) => { sfx.nope(); modal({ title: 'Can’t restore', body: e.message, buttons: [{ label: 'OK', dismiss: true }] }); };

function progressCard(row) {
  const btns = (...b) => h('div', { class: 'set-btns' }, ...b);
  const btn = (ico, label, onClick, cls = '') => h('button', { class: 'btn ' + cls, onclick: onClick, html: icon[ico] + `<span>${label}</span>` });
  const fileIn = h('input', { type: 'file', accept: '.json,application/json,text/plain', hidden: true });

  async function load(text) {
    let b;
    try { b = await readBackup(text); } catch (e) { return fail(e); }
    confirmRestore(b);
  }
  fileIn.addEventListener('change', async () => {
    const f = fileIn.files[0]; fileIn.value = '';
    if (f) load(await f.text());
  });

  const summary = h('p', { class: 'set-sum mono' }, 'On this device: ' + tally(current()).join(' · '));

  const undo = undoInfo();
  return h('section', { class: 'set-card panel' },
    h('h2', { class: 'set-head mono' }, 'Progress'),
    summary,
    row('Back up', 'Save your games in play, records, streaks, badges and dailies to a file, or copy them as a code you can send yourself.',
      btns(
        btn('download', 'Save file', async () => { sfx.tap(); if (await saveFile()) { sfx.score(4); toast('Backup saved'); } }, 'btn--teal'),
        btn('copy', 'Copy code', async () => { sfx.tap(); copyCode(); })),
      'set-row--stack'),
    row('Restore', 'Load a backup from another device. It replaces the progress here.',
      btns(
        btn('upload', 'Open file', () => { sfx.tap(); fileIn.click(); }),
        btn('pencil', 'Paste code', () => { sfx.tap(); pasteSheet(load); })),
      'set-row--stack'),
    undo ? row('Undo restore', `Put back what was here before your last restore: ${andList(tally(undo))}.`,
      btn('undo', 'Put back', () => {
        sfx.tap();
        modal({ stamp: 'Undo', title: 'Put it back?', body: 'The restored progress is replaced by what this device had before.', buttons: [
          { label: 'Cancel', dismiss: true },
          { label: 'Put back', kind: 'btn--tomato', onClick: () => { undoRestore(); haptic(18); setTimeout(() => location.reload(), 150); } },
        ] });
      })) : null,
    fileIn);
}

function confirmRestore(b) {
  const s = current(), them = describe(b);
  modal({
    stamp: 'Restore', title: 'Replace progress?',
    body: h('div', {},
      h('p', {}, `This backup was made ${when(them.saved)} and has ${andList(tally(them))}.`),
      h('p', {}, `It replaces what’s on this device now (${andList(tally(s))}). You can undo it from Settings.`)),
    buttons: [
      { label: 'Keep mine', dismiss: true },
      { label: 'Replace', kind: 'btn--tomato', onClick: () => {
        try { restore(b); } catch (e) { return fail(e); }
        haptic(18); setTimeout(() => location.reload(), 150);
      } },
    ],
  });
}

// A printed sheet with a big box for the code. `code` given: show it to copy
// by hand (when the clipboard isn't allowed). No code: a box to paste into.
function codeSheet({ title, note, code, go }) {
  const wrap = h('div', { class: 'modal-wrap sheet-wrap' });
  const close = () => { wrap.classList.add('out'); setTimeout(() => wrap.remove(), 180); document.removeEventListener('keydown', onKey); };
  const onKey = (e) => { if (e.key === 'Escape') close(); };
  const box = h('textarea', { class: 'code-box mono', spellcheck: 'false', autocapitalize: 'off', autocomplete: 'off', 'aria-label': title, placeholder: code ? null : 'PARLOUR1.…' });
  if (code) { box.value = code; box.readOnly = true; }
  const goBtn = h('button', { class: 'btn btn--teal', onclick: () => { sfx.tap(); if (go(box.value) !== false) close(); } }, code ? 'Done' : 'Restore');
  if (!code) { goBtn.disabled = true; box.addEventListener('input', () => { goBtn.disabled = !box.value.trim(); }); }
  wrap.append(h('div', { class: 'sheet panel', role: 'dialog', 'aria-label': title },
    h('div', { class: 'sheet-head' },
      h('h2', { class: 'ink-title' }, title),
      h('button', { class: 'btn btn--icon', 'aria-label': 'Close', html: icon.close, onclick: () => { sfx.tap(); close(); } })),
    h('p', { class: 'sheet-rules' }, note),
    box,
    h('div', { class: 'sheet-btns' },
      code ? null : h('button', { class: 'btn', onclick: () => { sfx.tap(); close(); } }, 'Cancel'),
      goBtn)));
  wrap.addEventListener('click', (e) => { if (e.target === wrap) close(); });
  document.addEventListener('keydown', onKey);
  document.body.append(wrap);
  sfx.open();
  if (code) { box.focus(); box.select(); } else setTimeout(() => box.focus(), 50);
}

async function copyCode() {
  const code = await backupCode();
  try { await navigator.clipboard.writeText(code); sfx.score(4); toast('Code copied'); }
  catch {
    codeSheet({ title: 'Your code', note: 'Copy all of this and paste it into Restore on your other device.', code, go: () => {} });
  }
}
function pasteSheet(load) {
  codeSheet({ title: 'Paste code', note: 'Paste the code you copied on your other device. You’ll see what it holds before anything changes.', go: (text) => { load(text); } });
}
