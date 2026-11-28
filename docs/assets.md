---
title: Assets
nav_order: 5
has_children: true
---

# Assets

Every project has an `assets` folder, with one subfolder per kind of file:

| Folder | Content |
| --- | --- |
| `backgrounds` | [Backgrounds](backgrounds.html) of the scenes (PNG) |
| `sprites` | [Sprite sheets](sprites.html) (PNG) |
| `music` | [Music](music.html) modules (`.mod`, `.it`) |
| `sounds` | Your [sound effects](music.html#sound-effects) (`.wav`) |
| `ui`, `fonts`, `emotes` | [Dialogue box, font and emotes](ui-elements.html) (PNG) |

GB2SNES Studio doesn't edit graphics or music itself: create the files in another
application and save them in the right folder; they appear in the editor.

## Recommended tools

- **Sprites and UI elements** - [Aseprite](https://www.aseprite.org/) or Photoshop.
- **Backgrounds** - [Tiled](https://www.mapeditor.org/) works well to stay aligned on the 8px
  tile grid.
- **Music** - [OpenMPT](https://openmpt.org/) or [MilkyTracker](https://milkytracker.org/).
  See [Music](music.html) for the formats and the limits of `.it` files.

## Community Assets

The [GB Studio Community Assets](https://github.com/gb-studio-dev/gb-studio-community-assets)
repository has many free sprites and backgrounds. They can be a good starting point, but were
made for the smaller Game Boy screen: backgrounds need to be at least 256x224 pixels.
