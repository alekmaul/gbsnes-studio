---
title: Limits
parent: Scenes
grand_parent: Project Editor
nav_order: 1
---

# Scene Limits

Every limit below comes from a real SNES hardware budget - mostly VRAM, which is shared
between a scene's background, its UI (dialogue/menu box) and its actor sprites. The numbers
are defined in one place in the compiler (`src/lib/compiler/targets/snes.js`), so the editor's
warnings and the engine's own real ceiling can't drift apart.

## Scene size

- Both dimensions must be a multiple of 8px.
- Minimum size: **256px x 224px** (the SNES screen size).
- **Width**: up to **2040px (255 tiles)**. Up to 512px (64 tiles) needs no special handling;
  beyond that the engine streams tile columns into VRAM automatically as the camera scrolls,
  up to the real hard ceiling of 255 tiles (the compiled background-width byte can't hold
  more).
- **Height**: up to **512px (64 tiles)** - this is a hard limit. There's no vertical
  equivalent of the horizontal streaming above yet, so a taller background won't compile.

See [Backgrounds](backgrounds.html) for how a background image itself is prepared.

## VRAM budget

A scene's background, UI box and actor sprites each live in their own fixed region of video
memory:

| Region | Budget |
| --- | --- |
| Background tileset (unique 8x8 tiles) | **1024 tiles** |
| Background tilemap | up to 64x64 tiles (streamed beyond that on the width axis) |
| Sprite sheets loaded at once | **32** (shown as `S: n/32` in the status bar) |
| Sprite tiles | **416** tiles of 8x8, shared by the scene's sheets (**256** at most for 8x8 sprites) |
| UI box (font, frame, cursor) | fixed, doesn't share budget with the background |

{: .note }
> The 1024-tile background budget is usually the first thing a large or detail-heavy scene
> hits - well before the 64x64 tilemap or 255-tile-wide streaming ceiling. Reusing tiles
> across the image is the only way to stay under it; see [Backgrounds](backgrounds.html#tiles).

## Per-scene entities

The status bar under each scene shows `A: n/19`, `S: n/32` and `T: n/30`:

- **Actors** - up to **19** per scene. The engine reserves one extra slot for the player, so
  although the underlying array holds 20 actors, only 19 are available for the ones you place.
- **Sprite sheets** (`S`) - up to **32** per scene, the player's included, all loaded when the
  scene starts. How many fit also depends on their size: see
  [Sprites](sprites.html#limits).
- **Triggers** - up to **30** per scene.

{: .note }
> A scene no bigger than one screen (256x224px) gets a lower *recommended* actor count (10)
> in the editor - this is authoring guidance only, not a hard limit. The real ceiling is
> always 19, regardless of scene size.

## Running at once

| Per scene | Limit |
| --- | --- |
| Projectiles in flight | 4 |
| Actors running an **On Update** script | 16 |
| Timers | 4 |

{: .note }
> Many actors moving or running scripts at the same time cost processor time: a scene with a
> dozen busy actors can slow down. Test it in an accurate emulator.

## Variables

A project can use up to **768** variables, each from -32768 to 32767. They are shared by all
its scenes, and the local and temporary variables of an actor, trigger or scene count too.

## Scripts

A single compiled script (all the events of one actor, trigger or scene, custom events
included) must fit in **32 KB**, a whole SNES memory bank. This is generous in practice.
