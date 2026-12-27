// The theme's inks as plain colours, for drawing on a canvas (a canvas can't
// read CSS variables). Lines are always dark and fills pale, whatever the theme.
export function readInks() {
  const css = getComputedStyle(document.documentElement), get = (n) => css.getPropertyValue('--' + n).trim(), dark = document.documentElement.dataset.tone === 'dark';
  const inks = { dark };
  for (const n of ['paper', 'paper-2', 'paper-3', 'ink', 'ink-soft', 'tomato', 'teal', 'teal-deep', 'mustard', 'lilac', 'moss', 'rose', 'sky', 'brown']) inks[n] = get(n);
  inks['cb-ink'] = dark ? inks.paper : inks.ink; inks['cb-light'] = dark ? inks.ink : inks.paper;
  const line = inks['cb-ink'], pale = inks['cb-light'];
  inks.ground = dark ? mix(inks.moss, line, .72) : mix(inks.moss, pale, .5);
  inks.ground2 = dark ? mix(inks.moss, line, .84) : mix(inks.moss, pale, .62);
  inks.trail = dark ? mix(inks.brown, pale, .42) : mix(inks.brown, pale, .22);
  inks.trail2 = dark ? mix(inks.brown, pale, .56) : mix(inks.brown, pale, .38);
  inks.pond = mix(inks.sky, pale, dark ? .72 : .55);
  inks.stone = mix(inks['ink-soft'], pale, dark ? .6 : .35);
  // quills, wings and the like: dark in every theme (ink-soft turns pale at night)
  inks.spines = dark ? mix(line, pale, .74) : inks['ink-soft'];
  return inks;
}
const rgb = (c) => { const m = /^#(..)(..)(..)/.exec(c.length === 4 ? '#' + [...c.slice(1)].map(x => x + x).join('') : c); return m ? m.slice(1).map(x => parseInt(x, 16)) : [128, 128, 128]; };
// `t` of colour a with the rest of b
export function mix(a, b, t) { const x = rgb(a), y = rgb(b); return '#' + x.map((v, i) => Math.round(v * t + y[i] * (1 - t)).toString(16).padStart(2, '0')).join(''); }
export const inked = (svg, inks) => svg.replace(/color-mix-stone/g, inks.stone).replace(/var\(--([\w-]+)(?:, ?var\(--[\w-]+\))?\)/g, (_, n) => inks[n] || inks.ink);
