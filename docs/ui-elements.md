---
title: UI Elements
parent: Assets
nav_order: 4
---

# UI Elements

The dialogue box, the menus and the text are drawn from three PNG files of your project's
`assets/ui` folder. Every new project starts with a default set: replace them to change the
look of your game. You can also add [other fonts](#other-fonts) in `assets/fonts`.

{: .note }
> The three files share **3 colors** (plus transparency). Keep stray anti-aliased pixels out
> of `frame.png` and `cursor.png`: a color used by a few pixels can take the place of one your
> font needs.

## `ascii.png` - the font

A **128px x 112px** grid of 8x8 characters, 16 columns by 14 rows, for the character codes
0x20 to 0xFF in order. The first one (space) is always blank.

The color of the space character is the font's background: it shows as the inside of the box,
whatever the color is.

### Other fonts

<img src="/gbsnes-studio/assets/images/screenshots/ui-fonts.png" alt="Fonts on the UI Elements page" width="700" />

You can put font files of the same layout in your project's `assets/fonts` folder (create it
if it doesn't exist); one of them then replaces `ascii.png`. Choose it with **Default Font**
on the **Settings** page; without a choice, the first font of the folder is used.

A dialogue text can change to any other font of that folder: see
[Dialogue Variables](dialogue-variables.html). Menus and choices always use the default font.

All the fonts are drawn with the 3 colors of the box, chosen from the default font, the frame
and the cursor: the other fonts take the closest of these colors. Each font a game uses takes
about 4KB of the ROM.

### Variable width fonts

Letters are 8 pixels wide unless the font says otherwise: paint in **magenta** (255, 0, 255)
the columns of a character's cell which are not part of it, as in GB Studio. The width of a
character goes from its first column to its last column which are not entirely magenta, and
that includes the space between two letters. The space character itself needs its magenta
columns too. Fonts made for GB Studio work as they are.

The editor still limits a line of text by its number of characters, so a narrow font leaves
room at the end of the lines.

## `frame.png` - the box frame

<img src="/gbsnes-studio/assets/images/screenshots/ui-dialogue-box.png" alt="Dialogue box in game" width="400" />

A **24px x 24px** image of 3x3 tiles: the four corners, the four edges and the center, repeated
to fit the size of each dialogue or menu box.

## `cursor.png` - the menu cursor

A single **8px x 8px** tile, shown next to the selected choice of a menu.

## Emotes

<img src="/gbsnes-studio/assets/images/screenshots/ui-emotes.png" alt="Emotes" width="600" />

The bubbles shown by the **Actor: Emote Bubble** event are **16px x 16px** PNG files in
`assets/emotes`, one per emote, up to **8**. A project without any uses
`assets/ui/emotes.png`.

All the emotes of a project share one palette of **15 colors** plus transparency.
