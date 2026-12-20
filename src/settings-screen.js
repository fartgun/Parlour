// Settings screen: sound, volume, music, theme and vibration. Opened
// from the gear on the hub. Options for a single game live in that game
// (see core/game-options.js). Every change saves at once and takes effect
// everywhere (see core/settings.js).
import { h, topBar } from './core/ui.js';
import { sfx, haptic, canVibrate } from './core/audio.js';
import { setting, setSetting, onSetting, THEMES, themeChoice } from './core/settings.js';
import { installControl, installMode, onInstallChange } from './core/install.js';
import { syncCard } from './core/sync.js';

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
  const choices = [
    ...THEMES.map(t => ({ id: t.id, name: t.name, note: t.note, art: sample(t.swatch) })),
    { id: 'auto', name: 'Auto', note: `${THEMES[0].name} or ${THEMES[1].name}, following your device`,
      art: h('span', { class: 'theme-split' }, sample(THEMES[0].swatch), sample(THEMES[1].swatch)) },
  ];
  const paintTheme = () => themes.querySelectorAll('.theme-card').forEach(b => {
    const on = b.dataset.t === themeChoice();
    b.setAttribute('aria-checked', String(on));
  });
  choices.forEach(c => themes.append(h('button', {
    class: 'theme-card', role: 'radio', 'data-t': c.id,
    onclick: () => { if (themeChoice() === c.id) return; setSetting('theme', c.id); paintTheme(); sfx.flip(); haptic(12); },
  }, c.art, h('strong', {}, c.name), h('span', { class: 'theme-note' }, c.note), h('span', { class: 'stamp theme-on' }, 'On'))));
  paintTheme();

  const soundRows = h('div', { class: 'set-group' });
  const paintSoundRows = () => soundRows.classList.toggle('is-off', !setting('sound'));

  const buzzNote = canVibrate()
    ? 'A short buzz for matches, combos, finished runs, wins and mistakes. Never on every tap.'
    : 'This browser or device can’t vibrate (desktops and iPhones), so this only applies on Android.';

  soundRows.append(
    row('Volume', 'Effects, music and spoken combos.', h('div', { class: 'set-vol' }, vol, volOut), 'set-row--stack'),
    row('Music', 'A gentle ambient tune while you play.', toggle('music', 'Music', on => { if (on) sfx.open(); else sfx.tap(); })),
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
      h('p', { class: 'set-more mono' }, 'More themes on the way.')),
    h('section', { class: 'set-card panel' },
      h('h2', { class: 'set-head mono' }, 'Feel'),
      row('Vibration', buzzNote, toggle('vibration', 'Vibration', on => { sfx.tap(); if (on) haptic([18, 50, 28]); }))),
    syncCard(),
    appCard,
    h('p', { class: 'set-foot mono' }, 'Saved on this device. Rules for each game are in its own options.'),
  );
  paintSoundRows();

  // keep in step if something else changes a setting (e.g. a game's mute button)
  const off = onSetting((key) => { if (key === 'sound') { paintSoundRows(); main.querySelector('[aria-label="Sound"]')?.setAttribute('aria-checked', String(setting('sound'))); } });
  return () => { off(); offInstall(); };
}
