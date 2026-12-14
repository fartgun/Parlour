# Inkpress: house style

Everything should look like it came off a **risograph printer**: flat inks on warm paper, slightly off-register, a bit tactile. No gradients, glows, blurred shadows, glass effects or emoji.

The style lives in `src/style/inkpress.css`. To use it in another project, copy that file and `assets/fonts/`.

## Colours (inks)

| token | hex | use |
|---|---|---|
| `--paper` | `#f3ebdd` | backgrounds, card faces |
| `--ink` | `#1d1b2e` | outlines, text, shadows |
| `--tomato` | `#e8462b` | primary accent, danger, red suits |
| `--teal` / `--teal-deep` | `#0e7c7b` / `#0b4d4b` | secondary accent, game tables |
| `--mustard` | `#f2b134` | highlights, flags, "ghost" prints |
| `--lilac` | `#9c8fd6` | quiet accent |

Use at most three inks on screen at once (paper and ink don't count).

## Rules

1. **Outlines:** 2.5px solid `--ink` on anything you can touch.
2. **Shadows:** hard offset only (`4px 4px 0 var(--ink)`), never blurred. Pressing something moves it into its shadow.
3. **Misregistration:** display type gets a tomato offset (`.ink-title`), and big icons get a second copy in another ink, nudged about 5% (`.ghost`).
4. **Texture:** a global grain overlay, plus halftone dots (`.halftone`) instead of gradients.
5. **Type:** Bricolage Grotesque 800 for display, 500 for body, and DM Mono for numbers and labels.
6. **Tilt:** stickers and stamps sit a degree or two off straight (`.stamp`, hub tiles).
7. **Motion:** springy and quick (`--ease-snap`), under 350ms. Things pop and slap, never float.

## Sound

`src/core/audio.js` builds every sound live with Web Audio, so there are no files and each play varies slightly in pitch. Sounds are short, papery and woody. Rewards climb a pentatonic scale so they always sound good stacked. Every satisfying action pairs a sound with a small `haptic()` buzz.
