---
title: Settings
nav_order: 8
---

# Settings

Open the project settings from the **Settings** page. Every project builds a Super Nintendo
ROM: there is no target platform to choose.

## SNES Options

- **Region** - NTSC or PAL, sets the cartridge header's country code.
- **ROM Speed** - SlowROM (2.68MHz, default), the usual speed of a cartridge, or FastROM
  (3.58MHz), which runs the game's code faster but needs a FastROM cartridge.
- **Save Data (SRAM)** - the battery backed memory used by the save events: None, or 8KB
  (Battery, default).
- **ROM Size** - the total size of the cartridge: 256KB / 8 banks (default), 512KB / 16 banks,
  1MB / 32 banks or 2MB / 64 banks. Raise it if a build fails with an
  "INSERT_SECTIONS: No room for section... in ROM bank" error: many backgrounds, sprites or
  music tracks can overflow the default size.

The card also recalls some limits of a scene:

- up to 32 sprite sheets, the player's included - see [Sprites](sprites.html#limits);
- up to 5 projectiles in flight at once;
- up to 20 actors running an **On Update** script at once.

<img src="/gbsnes-studio/assets/images/screenshots/snes-options.png" alt="SNES Options" width="600" />

## UI Elements

<img src="/gbsnes-studio/assets/images/screenshots/settings-font.png" alt="Default Font" width="400" />

- **Default Font** - the font of the dialogue boxes and menus, among those of the
  `assets/fonts` folder. See [UI Elements](ui-elements.html).

## Default Player Sprites

<img src="/gbsnes-studio/assets/images/screenshots/settings-default-sprites.png" alt="Default Player Sprites" width="500" />

Choose the sprite sheet of the player for each [scene type](scenes.html#scene-types). A scene
can still use its own.

## Engine Fields

<img src="/gbsnes-studio/assets/images/screenshots/settings-engine-fields.png" alt="Engine Fields" width="500" />

Constants of the game engine, grouped by scene type:

- **Top Down 2D** - grid size and the interaction button;
- **Platformer** - walking, running, jumping, climbing and falling values, and the jump, run
  and interaction buttons;
- **Shoot Em' Up** - scroll speed.

Scripts can also read and change them while the game runs, with the
[engine field events](events-engine-fields.html).

## Controls

Choose the keyboard keys used when playing in the Play window and in web builds. Click an input
box, then press the key you want. All the SNES buttons have a binding: the D-Pad, A, B, X, Y,
the L and R shoulders, Start and Select.

<img src="/gbsnes-studio/assets/images/screenshots/controls.png" alt="Controls" width="600" />

## Custom HTML Header

Content added to the `<head>` element of web builds, for your own CSS or JavaScript.
