# Pockets with Stuff — Iridium Version

A monster-collecting RPG in the style of the DS era: a tilted 3D tile world with
billboard characters, turn-based battles with Gen-4 rules, a regional encyclopedia,
gyms and a rival. Everything is original — the 35 creatures ("Pocklets"), the
region of Norvale, the music and the story.

It is laid out like a dual-screen handheld: the world and battles on the top screen,
menus, battle commands and the Wristpad on the touch screen below. Each screen is a
320×240 pixel buffer. Characters and creatures are limited-palette pixel sprites, the 3D
world uses small pixel textures, and all text is a bitmap font. The picture is scaled up
with hard pixel edges. Options → Screens stacks the two screens, puts them side by
side, or picks whichever fits the window.

## Play

```bash
npm install
npm run dev      # open the printed URL
npm run build    # static build in dist/
npm test         # battle rules, data and map validation
npm run build:single   # one self-contained HTML file: dist/pockets-with-stuff.html
```

| Action | Keyboard | Gamepad | Touch |
| --- | --- | --- | --- |
| Move | Arrows / WASD | D-pad / stick | On-screen d-pad |
| A (talk, confirm) | Z / Enter / Space | A | A button, or tap |
| B (back, hold to run) | X / Esc / Backspace | B | B button |
| Run | Hold Shift or B | Hold B | RUN toggle |
| Menu | Tab / M | Start | MENU on the Wristpad |
| Wristpad app | V | Y | Tap the Wristpad |

Menus and the battle screen can be driven entirely by mouse or touch as well.

## What's in it

- **Overworld** (`src/world`): ASCII-authored maps rendered as low-poly,
  pixel-textured 3D (instanced trees, swaying tall grass, water, ledges, buildings with doors and
  signs, furnished interiors) through a steep, narrow perspective camera. People are
  camera-facing billboards with a shear that keeps them upright anywhere on screen.
  Real-time-of-day lighting, lamp glow at night, map connections, trainers with line
  of sight, hidden items and night-only encounters.
- **Battles** (`src/battle`): a pure, seeded engine with the Gen-4 damage formula and
  physical/special split, 17 types, stat stages, status conditions, confusion, flinch,
  multi-hit, recoil and drain moves, catching with shake checks, escape odds, shared
  experience, level-ups and move learning, plus trainer AI. The battle screen plays the
  engine's events back with animations and a DS-style command panel.
- **Content**: 35 species with evolutions, ~95 moves, 19 items, 6 outdoor areas and 13
  interiors, 13 trainers, a Gym Leader, three rival battles and a short story.
- **UI** (`src/ui`): party, summary, bag, Pocklopedia, trainer card, PC storage, shops,
  options, naming keyboard, starter briefcase, evolution, and the Wristpad — a
  wrist gadget with a clock, step counter, party view and time-of-day dial.
- **Art** (`src/gfx`): every creature and person is painted procedurally, then reduced
  to a pixel sprite of at most 15 colours with a dark outline (`pixelate.ts`). The body
  font is defined in `pixelfont.ts`; the small one is Tiny5 (SIL Open Font License).
- **Audio** (`src/audio`): a Web Audio step sequencer with 16 original looping tracks,
  6 jingles and 35 synthesized sound effects. No sample files.

`dev/art.html`, `dev/audio.html` and `dev/menus.html` (served by `npm run dev`) are
contact sheets and test benches for the art, audio and menus.

Saves are kept in the browser's local storage.
