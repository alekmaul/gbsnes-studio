---
title: Backgrounds
parent: Assets
nav_order: 1
---

# Backgrounds

Each of your scenes requires a background image that defines how that scene should look. Add
backgrounds to your game by including PNG files in your project's `assets/backgrounds`
folder.

## Colors

SNES backgrounds use real palettes extracted directly from your PNG. A background of **16 colors or
fewer** gets one palette. A background with more colors is split in up to **6 palettes of 16 colors**
(15 colors plus the first color of the image, which is shared by all the palettes): each 8x8 tile
takes its colors from one palette, so keep the colors of a tile together (a gradient for the sky, other
colors for the ground...). The tiles of one 8x8 square can use 15 colors besides the first one.

If the image needs more than 6 palettes, the extra colors are snapped to the nearest color of their
palette and a warning is shown.

## Size

- Both dimensions must be a multiple of 8px.
- Minimum size: **256px x 224px** (the SNES screen size).
- Up to **512px x 512px** (64x64 tiles) works with no special handling - this is the SNES
  hardware's `SC_64x64` VRAM tilemap budget.
- **Wider than 512px** is also supported for horizontally-scrolling scenes: the engine
  streams tile columns into VRAM automatically as the camera scrolls, up to **2040px
  (255 tiles)** - the real hard ceiling (the compiled background-width byte can't hold more).
  Taller than 512px isn't supported yet - only horizontal streaming has been implemented so
  far.

Scenes wider than 512px can't use [priority tiles](scenes.html#priority-tiles), unless they
use parallax.

See [Scene Limits](scene-limits.html) for the full picture, including the VRAM budget shared
with actor sprites and the UI box.

An undersized background still compiles (you'll get a warning in the editor), it just won't
fill the screen.

## Tiles

A background can contain no more than **1024** unique 8px x 8px tiles at once - the SNES
tilemap's tile-number limit. Reusing tiles across an image helps stay under this limit on
more detailed backgrounds.

<img src="/gbsnes-studio/assets/images/screenshots/background-example.png" alt="Background example" width="512" />
