// A little printed animal for each theme: it sits by the Parlour title on
// the hub, peeks over the top of result cards and shows on the theme picker.
// Flat inks with ink outlines, drawn only from the theme's own colour
// tokens (paper, ink, tomato, teal, mustard), so each one reprints itself
// in whatever theme is on.
import { currentTheme } from './settings.js';

const o = 'stroke="var(--ink)" stroke-width="2.5" stroke-linejoin="round" stroke-linecap="round"';
const eye = (x, y) => `<circle cx="${x}" cy="${y}" r="2.8" fill="var(--ink)"/><circle cx="${x + 0.9}" cy="${y - 1}" r=".9" fill="var(--paper)"/>`;

const DRAW = {
  // Paper: a ginger cat
  cat: () => `
    <path d="M13 33 11 9l14 11q7-3 14 0L53 9l-2 24q1 20-19 21-20-1-19-21z" fill="var(--mustard)" ${o}/>
    <path d="M16 15l7 6M48 15l-7 6" ${o} fill="none"/>
    <path d="M27 12q5 3 10 0" ${o} fill="none"/>
    ${eye(24, 34)}${eye(40, 34)}
    <path d="M29.5 40h5l-2.5 3z" fill="var(--tomato)" ${o} stroke-width="1.6"/>
    <path d="M32 43q-2 4-6 3M32 43q2 4 6 3" ${o} stroke-width="2" fill="none"/>
    <path d="M6 37l10 1M7 43l9-2M58 37l-10 1M57 43l-9-2" ${o} stroke-width="1.8" fill="none"/>`,
  // Night: an owl
  owl: () => `
    <path d="M14 22 10 8l11 7q11-5 22 0l11-7-4 14q6 10 3 22-4 14-21 14T11 44q-3-12 3-22z" fill="var(--teal)" ${o}/>
    <path d="M22 44q4 4 10 4t10-4" ${o} fill="none" stroke-width="2"/>
    <path d="M24 51q4 3 8 3t8-3" ${o} fill="none" stroke-width="2"/>
    <circle cx="23" cy="30" r="8.5" fill="var(--paper)" ${o}/><circle cx="41" cy="30" r="8.5" fill="var(--paper)" ${o}/>
    <circle cx="23.5" cy="30.5" r="4" fill="var(--ink)"/><circle cx="40.5" cy="30.5" r="4" fill="var(--ink)"/>
    <circle cx="25" cy="29" r="1.3" fill="var(--paper)"/><circle cx="42" cy="29" r="1.3" fill="var(--paper)"/>
    <path d="M29 37h6l-3 5z" fill="var(--mustard)" ${o} stroke-width="2"/>`,
  // Sweet: a bunny with pink ears and cheeks
  bunny: () => `
    <ellipse cx="23" cy="17" rx="6.5" ry="15" fill="var(--paper)" ${o} transform="rotate(-10 23 17)"/>
    <ellipse cx="41" cy="17" rx="6.5" ry="15" fill="var(--paper)" ${o} transform="rotate(10 41 17)"/>
    <ellipse cx="23" cy="18" rx="2.8" ry="9.5" fill="var(--tomato)" transform="rotate(-10 23 18)"/>
    <ellipse cx="41" cy="18" rx="2.8" ry="9.5" fill="var(--tomato)" transform="rotate(10 41 18)"/>
    <ellipse cx="32" cy="42" rx="19" ry="16" fill="var(--paper)" ${o}/>
    ${eye(25, 40)}${eye(39, 40)}
    <circle cx="20" cy="47" r="3.6" fill="var(--tomato)" opacity=".75"/><circle cx="44" cy="47" r="3.6" fill="var(--tomato)" opacity=".75"/>
    <path d="M30 45.5h4l-2 2.2z" fill="var(--ink)"/>
    <path d="M32 47.6q-1.5 3-4 2.4M32 47.6q1.5 3 4 2.4" ${o} stroke-width="1.6" fill="none"/>`,
  // Forest: a fox
  fox: () => `
    <path d="M7 12l17 11q8-3 16 0l17-11-5 25q-5 15-20 19-15-4-20-19z" fill="var(--tomato)" ${o}/>
    <path d="M12 18l8 6-5 3zM52 18l-8 6 5 3z" fill="var(--ink)"/>
    <path d="M12 37q9 1 20 19-15-4-20-19zM52 37q-9 1-20 19 15-4 20-19z" fill="var(--paper)" ${o}/>
    <path d="M28 21q4 5 8 0" ${o} fill="none" stroke-width="2"/>
    ${eye(24, 34)}${eye(40, 34)}
    <circle cx="32" cy="52" r="3" fill="var(--ink)"/>`,
};
const FOR_THEME = { paper: 'cat', night: 'owl', sweet: 'bunny', forest: 'fox' };
export const critterName = (themeId = currentTheme().id) => FOR_THEME[themeId] || 'cat';

export function critter(themeId) {
  const name = critterName(themeId);
  return `<svg class="critter critter--${name}" viewBox="0 0 64 64" aria-hidden="true">${DRAW[name]()}</svg>`;
}
