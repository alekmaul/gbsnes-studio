---
title: UI Elements
parent: Assets
nav_order: 4
---

# UI Elements

The dialogue box, the menus and the text are drawn from three PNG files of your project's
`assets/ui` folder. Every new project starts with a default set: replace them to change the
look of your game.

{: .note }
> The three files share **3 colors** (plus transparency). Keep stray anti-aliased pixels out
> of `frame.png` and `cursor.png`: a color used by a few pixels can take the place of one your
> font needs.

## `ascii.png` - the font

A **128px x 112px** grid of 8x8 characters, 16 columns by 14 rows, for the character codes
0x20 to 0xFF in order. The first one (space) is always transparent.

You can also put a font file of the same layout in `assets/fonts`; it then replaces
`ascii.png`. A game uses **one** font: the first of that folder.

## `frame.png` - the box frame

A **24px x 24px** image of 3x3 tiles: the four corners, the four edges and the center, repeated
to fit the size of each dialogue or menu box.

## `cursor.png` - the menu cursor

A single **8px x 8px** tile, shown next to the selected choice of a menu.

## Emotes

The bubbles shown by the **Actor: Emote Bubble** event are **16px x 16px** PNG files in
`assets/emotes`, one per emote, up to **8**. A project without any uses
`assets/ui/emotes.png`.

All the emotes of a project share one palette of **15 colors** plus transparency.
