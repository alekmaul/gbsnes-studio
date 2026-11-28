---
title: Upgrading and Migrating
nav_order: 9
---

# Upgrading and Migrating

{: .important }
> Keep a copy of your project before opening it with a new version: opening it converts it.

## From GBSNES Studio 1.x

Version 2 installs as a new application, **GB2SNES Studio**, next to GBSNES Studio 1.x: you
can keep the old one, or uninstall it. Its preferences and recent projects aren't taken over.

Open your `.gbsproj` file: the project is converted. Then check the following points.

- **Game Boy** - version 2 only builds Super Nintendo ROMs. The target setting of a 1.x
  project is ignored.
- **Backgrounds** must be at least 256x224 pixels.
- **Sprites** use a new system. Sheets 16 pixels high are converted automatically; any other
  sheet gets an empty state, whose frames you have to place on the [Sprites](sprites.html) page.
- **Colors** - custom palettes and their two script events are gone: colors come straight from
  your PNG files.
- **Variables** now go from -32768 to 32767. **Variable: Increment By 1** and **Decrement By
  1** no longer stop at 255 and 0: check the scripts which relied on it, such as a lives
  counter. A 16 bit engine field now takes one variable instead of two.
- **Fades** - every scene now fades in by itself, from black, whatever the fade speed of the
  event which led to it. See [automatic fade in](scenes.html#automatic-fade-in).
- **Saved games** of a ROM built with 1.x are ignored.
- **Ejected engine** - if your project has an `assets/engine` folder, your changes have to be
  made again on the new engine.

## From GB Studio

GB2SNES Studio can open projects of the GB Studio versions it is based on, but isn't able to
convert everything.

{: .important }
> Projects are converted up to the format of **GB Studio 2.0.0 beta**. A project saved by a
> later GB Studio version is opened as it is, without conversion: check its scenes, actors and
> scripts carefully.

Then adapt your assets to the Super Nintendo:

{: .warning }
> **Background size** - the Game Boy screen is 160x144 pixels, the Super Nintendo one 256x224.
> A smaller background still builds, with a warning, but doesn't fill the screen. See
> [Backgrounds](backgrounds.html).

{: .warning }
> **Scripts** - some events don't exist here, and a few options have no effect. See the
> [Event Reference](event-reference.html).

<img src="/gbsnes-studio/assets/images/screenshots/background-size-comparison.png" alt="Game Boy (160x144) vs SNES (256x224) title screen size comparison" width="600" />
