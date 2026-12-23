---
title: Building Your Game
nav_order: 7
---

# Building Your Game

## Play

Clicking the Play button (&#9654;) in the top right of the window builds your game and opens
it in a new window, with the bundled emulator.

### Run From Here

To test a scene without playing the game from its beginning, right-click on the scene in the
World editor and choose **Run From Here**. The game is built and starts in that scene, with the
player on the tile under the mouse. The project's own start scene and position are not
changed.

Right-click on the **picture** of the scene, on the tile where you want the player to start. A
right-click on the scene's **name** also works, but it starts the player on the top row of the
scene, which is often a wall or outside of the playable area, so the player may be stuck there.

<img src="/gbsnes-studio/assets/images/screenshots/run-from-here.png" alt="Run From Here in the right-click menu of a scene" width="700" />

## Build & Run

The **Build & Run** page gives you full control over building your game:

- **Run** builds your game and opens it in the Play window, as the Play button does.
- **Export ROM** builds `build/rom/game.sfc` in your project folder. This file runs in any
  SNES emulator, such as [Mesen](https://www.mesen.ca/), [Snes9x](https://www.snes9x.com/) or
  [bsnes](https://github.com/bsnes-emu/bsnes), and on real hardware through a flash cartridge.
- **Export Web** builds a web version of your game in `build/web`. Upload this folder to any
  web server and open `index.html` to play in a browser. On a phone or tablet it shows touch
  controls.
- **Empty Build Cache** removes the temporary files kept between builds.
- **Clear** clears the build log.

<img src="/gbsnes-studio/assets/images/screenshots/build-and-run.png" alt="Build & Run page" width="900" />

Read the build log: warnings tell you which limit a scene exceeds and what is left out.

To publish on [itch.io](https://itch.io), zip the `build/web` folder and upload it as an HTML
game, with a viewport of `512px` x `480px`.

## Emulators

The bundled emulator is meant for quick tests and isn't cycle accurate. Check your game in an
accurate emulator such as Mesen, or on real hardware, before publishing it.

## For advanced users

The **Game > Advanced** menu also offers:

- **Eject Engine** - copies the C engine into your project's `assets/engine` folder. Your
  changes there replace the standard engine in the next builds; delete the folder to go back to
  it. The build warns when an ejected engine comes from another version: eject it again.
- **Export Project Source** - exports the whole source of your game, to compile it with `make`
  and your own [PVSnesLib](https://github.com/alekmaul/pvsneslib) installation. It needs a
  version which provides `oamMetaDrawMix` and `constify`, as the tools bundled with the
  application do.
- **Export Project Data** - exports only the files generated from your project.

## Troubleshooting

{: .warning }
> On Windows, a build can occasionally fail with an `EPERM: operation not permitted` error on a
> file of your Temp folder. If it keeps happening, add an antivirus exclusion for your Temp
> folder or for the application's folder, then build again.
