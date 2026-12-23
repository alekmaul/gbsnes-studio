# Changelog

All notable changes to this project will be documented in this file.

The format is based on [Keep a Changelog](https://keepachangelog.com/en/1.0.0/),
and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [Unreleased]

## [2.1.0] - 2026-12-23

### Added
- **Input Tools** plugin in the official repository: **Store Buttons In Variable** puts the buttons held
  right now into a variable, one bit per button.
- **Retro sound pack** plugin in the official repository: eight short sound effects (jump, coin, hit,
  laser, explosion, power up, select, error) for **Sound: Play Effect**.
- **Actor Tools** plugin in the official repository: **Set Actor Collision Group** (changes the group of an
  actor while the game runs) and **Get Actor Position (pixels)**.
- **Scene Info** plugin in the official repository: the events **Get Scene Size**, **Get Camera Position**,
  **Get Actor Count** and **Get Scene Number** put what the running scene knows into variables.
- Three themes in the official plugin repository: **One Dark**, **Godot** and **Blueprint**, taken from
  the GB Studio plugins (MIT licence, by Chris Maltby). Install them from the Plugin Manager, then
  choose them in **View > Theme**.
- **Camera: Lock To Player** can follow the player on one axis only (**Lock Axis**, H and V).
- **Wait**, **Camera: Shake** and **Timer: Set Timer Script** can take a duration in frames, not
  only in seconds (a **Units** choice).
- **World right-click menu**: right-click on an empty place of the World editor to add a scene
  or a note right there.
- **World notes**: place text notes anywhere in the World editor (Add > Notes, or `N`) to
  annotate your scenes. They are saved with the project and never go in the game.
- **Set Default Font** event, **Pause / Resume Logic For Scene Type** events (the scene's
  player and game logic stop while scripts keep running), and the **`!W:30f!` / `!W:2s!`**
  text code that makes the typewriter wait a number of frames or seconds.
- **Global plugins**: themes (`theme.json`), languages (`lang.json`) and project templates
  (`project.gbsproj`) can now be installed from the Plugin Manager, once for you instead of in a
  project. Themes and languages are chosen in the menu, templates on the New Project page.
  Three examples are in the official repository.
- **Run From Here**: right-click on a scene in the World editor to build and play the game
  from that scene, with the player on the tile under the mouse. The project's start settings
  are not changed.
- **Project constants**: a new **Constants** list in the navigator (name + number, from -32768 to
  32767). Any number field can take a constant too (choose
  "constant" in the small menu next to the field), and a math expression or a dialogue text can use `@NAME@`. The
  constant is replaced by its value when the game is built, so it costs nothing in the ROM.
- **Plugin Manager** (menu **Plugins > Plugin Manager**, Ctrl+9): browse a plugin repository,
  add a plugin to the project, update it and remove it. The official repository is used by
  default and you can add your own (https). Downloads are checked (SHA-256, compatibility,
  safe unpacking) before anything is written.
- Plugins use the GB Studio 4 layout, `plugins/<id>/plugin.json` with the assets in
  `plugins/<id>/assets/...`. The older layout still works.
- The editor warns when a plugin is made for another version of the application or has an
  invalid `plugin.json`.
- Plugins can hold Impulse Tracker (`.it`) music, and assets found at any depth of a plugin
  folder are picked up while the project is open.
- **Engine plugins**: a plugin's `engine/` folder is copied into the engine when the game is
  built, and its `.patch` files are applied.
- A plugin can declare C functions (`nativeCommands` in `plugin.json`) which its events call
  with `_callNative("name", bytes...)`, through a new script command.
- Documentation page about plugins, and an example plugin with a native event.

### Changed
- Documentation: the Constants page is now in the menu, and the right-click menu and the Notes tool
  of the Game World are described.
- **If Color Supported** is no longer offered when adding an event: it is always true on a Super
  Nintendo. Projects that already use it still work.

### Fixed
- Platformer scenes: the player's idle animation now plays when it has several frames; it
  stayed on its first frame (walking was fine).
- Sprite editor: with 8x8 tiles, a tile put in the frame was drawn one tile below its red
  frame (GitHub issue #1).
- Linux: the build tools (816-tcc, wla-65816, wlalink, 816-opt, constify, smconv, snesbrr) crashed with
  "Illegal instruction" (shown as `smconv failed (exit null)`) on CPUs and virtual machines
  without AVX2. They are rebuilt for a baseline x86-64 CPU.

## [2.0.0] - 2026-12-13

A new generation of the editor and of the SNES engine, now called **GB2SNES Studio**. The
changes below are relative to 1.1.9.

### Upgrading from 1.x
- Projects are migrated when you open them. Keep a copy of your project before opening it.
- The Game Boy target is gone: every project builds a Super Nintendo ROM. Backgrounds must be
  at least 256x224 pixels.
- Sprites use a new system. Sprite sheets 16 pixels high are converted automatically; any
  other sheet gets an empty state, whose frames have to be placed on the Sprites page.
- Custom palettes and their two script events are gone: colours come straight from your PNG
  files.
- Variables now go from -32768 to 32767. **Increment** and **Decrement** no longer stop at 255
  and 0: check any script which relied on it, such as a lives counter. A 16 bit engine field
  takes one variable instead of two.
- Saved games of a ROM built with 1.x are ignored.
- ROMs are now **SlowROM** by default; FastROM is the **ROM Speed** setting, which the
  "all genres" sample project uses.
- Every scene starts black and fades in by itself, the first one included; the fade speed of
  **Change Scene** is now that of the fade out only.
- **Music: Play Track** now follows its **Loop** box: a track whose box is unticked plays
  once.
- The application is now **GB2SNES Studio** (`gb2snes-studio`): it installs next to GBSNES
  Studio 1.x, without its preferences and recent projects.

### Added
- **Five scene types**: Top Down 2D, Platformer (with ladders and one-way platforms),
  Adventure, Shoot Em Up and Point and Click.
- **Sprites**, as in GB Studio 3.2.1: states, animations, and frames made of 8x8 and 16x16
  tiles, edited on a new Sprites page. Up to 32 sprite sheets per scene.
- **Projectiles**: Launch Projectile (with GB Studio 3.2.1's fields: animation state, offsets,
  angle, life time, speed, loop animation, destroy on hit), Weapon Attack, Player Bounce,
  collision groups and hit scripts for actors and the player.
- An actor's **On Hit** scripts (an explosion which waits, for instance) run beside the game, as in
  GB Studio, instead of stopping the player and the scrolling. Only for scripts which wait for
  nothing but themselves (no dialogue, fade or camera shake); the others still run alone. Shots
  also cost much less CPU.
- Actors far from the screen are put to sleep, as in GB Studio (no movement, no On Update script, no
  shots) and wake up when the camera comes back; projectiles vanish when they leave the screen, and
  five can fly at once. Fixes Shoot 'em up scenes where the enemies' shots filled every slot and the
  hero could not fire.
- **Scripting**: math expressions (If Expression, Loop While, Evaluate Expression), Loop For,
  If Current Scene Is, On Update scripts, Activate and Deactivate Actor, 4 timers, setting
  actor sprite sheets and states, reading and writing engine fields, global variables in
  custom events, an "On Save" branch, and a Mosaic screen effect.
- **Dialogue**: change the typing speed inside a text with `!S0!` to `!S5!`, and show a
  variable as a character with `#00#`.
- **Sample projects** closer to GB Studio's: its two fonts, **Deactivate** and **Activate
  Actor**, actor states, and the quest menu of the first sample attached by a custom event.
  The "all genres" sample has the **Music House**, and its first platform level leads back to
  the parallax scene. Their emotes show the right pictures, a new game starts there, and the
  scenes are laid out on the World page as in the originals.
- **Fonts**: variable width fonts, whose unused columns are painted in magenta as in GB
  Studio, a **Default Font** setting, and font changes inside a dialogue text (type `!F`). A **Dialogue** layout menu of more than 5 choices
  uses two columns.
- **Backgrounds**: up to 1024 unique tiles, up to 2040 pixels wide, parallax scrolling in
  Platformer scenes, tiles drawn in front of sprites (priority tool), and up to 6 palettes of 16
  colours in one background.
- **Camera** deadzone and offset.
- **Audio**: `.it` music besides `.mod`, and your own `.wav` sound effects.
- **Save data**: 3 save slots.
- **Automatic fade in** of each scene, with its speed, or disabled, in its On Init script.
- **Seed Random Number Generator**: random numbers which differ from one game to the next.
- **If Actor Distance From Actor**, **Actor: Move Cancel** and **Idle**, from GB Studio 3.2.1.
- **Fast forward**: A or B shows the rest of a text being typed.
- **Variables**: 768 of them, signed 16 bit, with 16 flags each.
- **Settings**: engine fields (movement and physics values, scroll speed, button mapping),
  ROM size, default player sprite per scene type, X, Y, L and R key bindings.
- **Editor**: magic brush, a player sprite per scene, fonts and emotes as project files,
  categorised "Add Event" menu with favourites, pixels per frame in the speed list, interface
  scaling, "Export Project Data", and a sample project covering the five scene types.
- A documentation site.

### Changed
- Rebuilt on the editor of GB Studio 2.0.0-beta5, with parts of GB Studio 3.2.1.
- A scene can hold 19 actors and 30 triggers.
- Updated toolchain: PVSnesLib 4.8.1.
- New application identifier on macOS (`dev.gb2snes.gb2snesstudio`): the system sees it as a
  new application.

### Fixed
- The update check and its "Download" buttons point to this project, not to GB Studio.
- Dialogue is no longer cut to the lines of the Game Boy text box.
- Platformer: the player can talk to an actor it is touching, not only one just in front.
- **Camera: Shake** follows its direction: horizontal, vertical or diagonal.
- Platformer: a trigger on the last column of a background can be reached, and a scene entered
  on a ladder starts on it.
- **Text: Set Animation Speed**: speeds 3, 4 and 5 are different again, and match `!S3!` to
  `!S5!`.
- On an Intel Mac, building a ROM says that a Mac with Apple Silicon is needed.
- Platformer: the ladders and one-way platforms work in scenes of up to 8192 tiles (they were
  lost past 2040 tiles, and the build warned about it).
- A project in which two actors or triggers share an id no longer turns the editor blank when
  one is deleted, as in the "all genres" sample.

### Removed
- The **Pin to Screen** box of actors, which did nothing.

### Requirements
- macOS: building a ROM needs a Mac with Apple Silicon running macOS 11 or later.

## [1.1.9] - 2026-09-26

### Fixed
- CI: `v1.1.8`'s Linux test run failed (`fsCopy.test.js`'s executable-bit-preservation suite,
  skipped on Windows so not caught on the machine the actual fix was verified on), which blocked
  all three platform builds from running at all - no `v1.1.8` release artifacts exist. Restored
  the default "preserve the source file's own permissions" behavior on non-Windows with no change
  to Windows behavior. `v1.1.8` is superseded by this release; don't use it.

## [1.1.8] - 2026-09-26

### Fixed
- SNES: **"Build ROM"/"Export Web" could fail on Windows with `EPERM: operation not permitted`**
  on `hdr.asm` (or `assets.h`, depending on version) — a real regression introduced across the
  v1.1.5-v1.1.7 line while chasing this exact class of bug, found by bisecting real packaged
  builds rather than guessing: `fsCopy.js`'s file-copy helper gained an `fs.chmod()` call and a
  changed completion-timing check (to fix a genuine, separate Linux/macOS bug), and
  `buildSnesRom.js`'s toolchain-extraction cache logic changed alongside it. On Windows, that
  combination left just enough of a handle/timing gap for the very next build step to fail
  reopening a just-written file. Rolled both back to the version confirmed reliable on real
  Windows hardware (repeated Export ROM/Export Web runs, no failures); the Linux/macOS
  executable-bit fix is kept, now scoped to non-Windows only.

## [1.1.7] - 2026-09-22

### Changed
- **SNES-only for now.** Game Boy builds proved unreliable on Windows across several real test
  machines despite a long series of attempted fixes, while SNES has been consistently reliable.
  Rather than keep shipping GB-side fixes that don't hold up, the Game Boy target is hidden from
  the New Project screen's template list and the Settings page's Target Platform picker - only
  SNES options remain selectable. The GB engine and build code are untouched and still present;
  a project that already has its target explicitly set to Game Boy keeps building as one, it's
  just no longer offered as a starting choice.

## [1.1.5] - 2026-09-16

### Fixed
- SNES: **a packaged Linux/macOS build's "Build ROM" could fail with "spawn .../smconv EACCES"**
  — extracting the vendored toolchain out of `app.asar` lost every file's executable bit, since
  neither the extraction step nor the file copy it used ever preserved (or forced) POSIX
  permissions, and a stale extraction from before the fix could keep masking it even after an
  update. Fixed at the root: extracted files no longer rely on trusting the source file's mode
  reported from inside `app.asar` (this project's old `asar` packing format doesn't reliably
  preserve it) — the executable bit is now forced explicitly, and the extraction cache path was
  renamed so old, broken copies are never reused.
- SNES: **the vendored macOS toolchain was mislabeled `darwin-x64` while actually being genuine
  `arm64` binaries** — harmless on real Apple Silicon (Rosetta doesn't care), but would have
  hard-failed on a real Intel Mac. Moved to a correctly-labeled `darwin-arm64` folder; a real
  Intel Mac isn't supported yet (documented explicitly in the error message, rather than
  silently pointing at the wrong architecture).
- SNES: **"Build ROM" could fail on Linux with `libc.so.6: version 'GLIBC_2.38' not found`** —
  the vendored Linux toolchain (`816-tcc`, `wla-65816`, `wlalink`, `816-opt`, `smconv`) was built
  on a newer Ubuntu than most users actually run. Rebuilt natively on Ubuntu 22.04 instead, which
  lowers the requirement to GLIBC_2.34 (backward-compatible with newer Ubuntu too).

## [1.1.4] - 2026-09-12

### Changed
- Help menu: the "Documentation" and "Learn More" items now read "Documentation (GB Studio)" /
  "Learn More (GB Studio)" — they intentionally still open the original GB Studio site
  (`gbstudio.dev`, no GBSNES-specific doc site exists yet), and the suffix makes clear you're
  leaving GBSNES Studio's own app when you click them.
- Refreshed branding artwork: the app icon, the `.gbsproj` project-file icon, the macOS DMG
  installer background, the Windows installer loading GIF, and the README preview GIF.

## [1.1.3] - 2026-09-12

### Fixed
- SNES: **the `v1.1.2` toolchain fix was incomplete — a packaged build's first real tool
  invocation (`smconv`, building the soundbank) still failed, with "spawn ... smconv.exe
  ENOENT"**. `v1.1.2` fixed the "toolchain not found" *existence check*, but every build step
  actually *runs* one of the vendored tools (`816-tcc`, `wla-65816`, `wlalink`, `816-opt`,
  `smconv`), and nothing inside a packaged app's `app.asar` is a real file a process can be
  spawned from — Electron's `asar` support makes *reading* those files transparent, never
  *executing* them. Fixed by extracting the toolchain to a real temporary folder before
  launching any of it (the same thing the Game Boy target's own toolchain lookup already did,
  just for a different reason — it doesn't hit this specific bug, see below). Confirmed directly
  against a real packaged build: spawning a vendored tool straight out of `app.asar` reproduces
  the exact "ENOENT" the user saw; spawning the same tool after this extraction step does not.
  The one-time extraction is reused across builds instead of repeating it every time.

## [1.1.2] - 2026-09-12

### Fixed
- SNES: **"Build ROM" in a packaged/installed build of the app failed with "PVSnesLib toolchain
  not found"**, even though the toolchain genuinely ships inside the app — user-found right
  after downloading the `v1.1.0` Windows release. Root cause: the toolchain-lookup code used
  `fs.pathExists()` (built on Node's `fs.access`), and `fs.access`/`fs.accessSync` are NOT among
  the filesystem functions Electron's `asar` support makes transparent for files packed inside
  `app.asar` (`stat`/`lstat`/`readdir`/`readFile`/`createReadStream` are) — so that check always
  reported "not found" for anything inside the packaged app, regardless of whether it was really
  there. Confirmed directly against a real packaged build's `app.asar`: `fs.existsSync`/
  `fs.lstat` on the exact toolchain path succeeded while `fs.access` failed with the same "not
  found" error the user saw. Fixed by switching every such check (toolchain lookup, two more
  build-output checks, and one in the music compiler) to an `fs.lstat`-based helper, which is
  already how this codebase's own file-copy helper safely reads from inside `app.asar`. The Game
  Boy target was not affected (it never used the broken check).

## [1.1.1] - 2026-09-12

### Fixed
- SNES: **the dialogue text box's editor stayed wrapped at the Game Boy's 18-characters-per-line
  width** even on a SNES project, needlessly breaking text into more/shorter lines than the
  wider SNES screen can actually show. The editor now wraps at the SNES box's real width
  (27 characters, or 23 with an avatar portrait) for a SNES project; Game Boy projects are
  unchanged.
- SNES: **emote bubbles (`Actor: Emote`) rendered in the wrong colours**, two stacked bugs.
  First, a colour-scaling bug turned almost every colour into a different, wrong one (e.g. a
  pale cream became dark teal). Second — the actual cause of the colours still not matching a
  project's own `assets/ui/emotes.png` after that fix — **emotes.png was never read as a
  project asset at all**: unlike the font/frame/cursor, it was always loaded from a fixed
  built-in copy, so editing a project's own emote artwork had no effect on the compiled game.
  `emotes.png` is now backfilled into and read from `assets/ui/emotes.png` like the rest of the
  UI graphics (matching the Game Boy target, which already treated it as a project asset).

### Changed
- SNES: **performance** — a scene with several simultaneously-moving actors could spike CPU
  cost on the frame their movement AI happened to coincide (a per-mover collision scan running
  once per actor on that one frame). Actor AI now updates half the actors per tick instead of
  all of them at once (matching how the Game Boy engine already does it), spreading that cost
  out instead of concentrating it. No gameplay/collision behaviour change.
- SNES: **the `Overlay: Move To` slide (used by the sample's logo intro) was needlessly slow** —
  every 8-pixel step of the curtain rewrote the *entire* dialogue-box tilemap and forced a full
  VRAM refresh, instead of touching just the one row that actually changed. Same visual result,
  same speed setting, far less CPU work per step.
- The "Download" button in the update-available / project-from-a-newer-version dialogs now opens
  this fork's itch.io page (https://portabledev.itch.io/gbsnes-studio) instead of a GitHub
  releases page. Checking *whether* an update is available is unchanged — it still queries the
  GitHub repo for the latest release/version number; only where the button sends you to actually
  get the binary changed.
- SNES: tweaked a colour in the Sample Project's `assets/ui` artwork (`ascii.png`, `cursor.png`,
  `emotes.png`, `frame.png`).

## [1.1.0] - 2026-09-09

Playing the retargeted sample game end to end turned up a run of SNES engine and build-system
issues; this release clears them. The `1.0.0` tag was cut before CI could build all three
platforms, so nothing was actually published under it — `1.1.0` is the first release with
downloadable binaries.

### Added
- **SNES scripts can read the X / Y / L / R buttons.** The input events (`If Button Pressed`,
  `Await Input`, `Attach Script to Button`) offer all 12 SNES buttons for a SNES project — the
  editor shows an extra X/Y/L/R row. On the SNES target the button mask these events compile to
  is 2 bytes instead of 1; the Game Boy target is completely unchanged (still 8 buttons, 1 byte,
  byte-identical ROM output). In the bundled web player X/Y/L/R map to the keys U / I / O / P.
- **Settings → Controls now shows the SNES pad for a SNES project** — an X / Y / L / R
  key-binding column and a SNES-shaped pad diagram (L/R shoulders, X/Y/A/B diamond) instead of
  the Game Boy one. The bundled web player also gained a full default keyboard for SNES
  projects that never customised their controls (previously only X/Y/L/R responded), and the
  on-screen touch pad grew the L/R and X/Y buttons.

### Changed
- **The SNES dialogue / menu box is now sized to its contents** and anchored to the bottom of
  the screen. A two-option menu or a two-line line of text used to draw as a fixed eight-row
  slab with a large empty area below it.
- **SNES builds: graphic assets are emitted as multi-bank 65816 source** (`src/data/*.as` +
  `src/data/data.asm`) instead of one big C array file. A single C data file compiles to one
  atomic section that can't cross a 32 KB ROM bank, which capped a project's total
  background / sprite / font data; the new layout lets the linker spread it across banks, so a
  large project builds. No change to how you author assets.
- CI now builds Windows, macOS and Linux as three separate jobs in sequence, and the macOS
  build (a paid runner class on private repos, an Apple-Silicon runner since GitHub retired
  the Intel one) can no longer block the Windows + Linux release.
- "Build & Run" / "Export ROM" no longer print the assembler's per-file optimisation chatter.
- **New GBSNES Studio branding artwork.** The application icon (a Game Boy / SNES hybrid
  handheld), the `.gbsproj` project-file icon (a "GBSNES Studio Project" cartridge) and the
  macOS `.dmg` installer background were all redrawn; the Windows `.ico` and macOS `.icns`
  were regenerated from the new 1024×1024 sources.
- The "Sample Project (SNES)" now greets you with "Welcome to GBSNESStudio!" (the Game Boy
  sample is unchanged).
- The vendored SNES toolchain is trimmed to the handful of tools actually used to build a ROM
  (smaller download / repo) — no change in behaviour.

### Fixed
- SNES: **the screen sheared (horizontal glitch lines near the bottom) while the camera was
  moving.** The camera scroll registers were written mid-frame; they're now written during the
  vertical blank.
- SNES: **when the dialogue box opened or closed it briefly flashed at the top of the screen.**
  The box now slides by redrawing rather than by scrolling BG3 (which, being a 256-pixel layer,
  wrapped a taller box back around to the top).
- SNES: **you couldn't talk to a character (or push the rock) from its right or from above** —
  only from the left or below. The "tile in front of the player" was computed a tile short when
  the player faced right or down (the sprite is two tiles wide).
- SNES: the scene's background **flashed at full brightness for one frame** before its opening
  `Overlay: Show` curtain appeared (the sample's "YOUR LOGO" intro).
- SNES: a "hidden" overlay (`Overlay: Move To` off the bottom of the screen) left a **1-pixel
  dark line along the bottom edge** for the rest of the game.
- The "Sample Project (SNES)"'s three large scrolling backgrounds (Outside, Stars, Underground)
  are recoloured off the flat 4-shade Game Boy green — all eight sample backgrounds now use a
  SNES palette.
- CI: the packaged-app build failed on a fresh dependency resolve (a transitive package now
  requires Node ≥ 18; the project builds on Node 16 on purpose).
- SNES: **a project's dialogue font could render in the wrong colour** if `assets/ui/frame.png`
  or `cursor.png` had so much as one stray anti-aliased pixel — a single off-palette pixel could
  bump the font's real ink colour out of the tiny 3-colour UI palette entirely.
- SNES: **a sprite sheet's colours could silently overwrite another sprite's** when a scene used
  more than 6 distinct actor sheets (the SNES has only 6 spare OBJ colour palettes) — the extra
  sheet's colours used to clobber the shared palette outright, so the player could end up
  rendered in another actor's colours. The two sprites now share the palette properly instead.
- Both this and a plain single-sprite colour overflow now warn during the build and name the
  offending sheet, instead of silently degrading (sprites already got this for backgrounds).
- The "Sample Project (SNES)"'s scenes no longer overlap each other in the World editor — 5 of
  them grew to the SNES screen size without their World-map position being adjusted to match.

## [1.0.0] - 2026-09-06

First tagged release of **GBSNES Studio** — a fork of GB Studio 1.2.2 that keeps the Game Boy
(GBDK) target intact and adds a second **SNES / PVSnesLib** build target: create an SNES
project → script it (dialogue, menus, actors, camera, SRAM save, music, sound effects) →
Build ROM → Play (bundled JS emulator, with touch controls + saved-game persistence). The
Game Boy non-regression suite stays green. The stock 8-scene sample game plays start to
finish on SNES. Full roadmap & status:
https://claude.ai/code/artifact/5d2ffc31-f2da-4f0d-b7d9-bb8f927573a4

The `[0.x.0]` sections below were untagged development milestones during the fork's build-out
and are kept for chronology; everything in them ships in 1.0.0.

The highlights of the final push (roadmap M8–M12):

### Added
- **SNES music now plays a project's own songs.** Each `.mod` track is converted to Impulse
  Tracker `.it` at build time (new `src/lib/compiler/mod2it.js`) and built into the SNES
  soundbank by the new `src/lib/compiler/compileSnesMusic.js`. `Music: Play` picks the right
  track. Conversion is slightly lossy (Amiga pitch slides → linear slides; a few ProTracker
  effects dropped). A project with no music keeps the previous bundled demo track.
- **SNES sound effects now play over the music** instead of stopping it. `Sound: Play Effect`
  (beep / tone / crash) plays a short BRR sample through the SPC700's dedicated sound region;
  the beep's pitch maps onto the SNES range. Two built-in samples (a square-wave blip and a
  noise burst) — GB Studio 1.2.2 has no per-project sound-effect assets.
- The **"Play" toolbar button now works for SNES projects**: it builds the ROM and runs it in a
  bundled in-app JS emulator (not cycle-accurate — a quick preview, not a reference emulator).
  The web player has a **start/pause gate**, an **on-screen touch pad** (auto-shown on touch
  devices), a small toolbar (pause, reset, fullscreen), and **persists saved games** — the
  `Save Data` / `Load Data` events now survive a page reload (stored in the browser, per game).
- New Project screen: **"Blank Project (SNES)"** and **"Sample Project (SNES)"** templates. The
  SNES sample is the classic 8-scene GB Studio sample game retargeted — it builds and plays as a
  `.sfc`, with all backgrounds at the SNES resolution (the room scenes redrawn, the scrolling
  scenes recoloured off the 4-shade Game Boy green).
- Engine: actor sprites with a **6-frame sheet now walk-cycle** (two poses per direction) while
  moving; a 6-frame sheet on a non-moving actor with "Animate Frames" ticked auto-cycles all 6
  frames (e.g. a torch). `Actor: Set Animation Speed` paces it.
- Engine: **per-sprite colours** — each distinct actor sprite sheet now draws its own 16-colour
  OBJ palette (extracted from the PNG) instead of every actor sharing one. Up to 6 distinct
  on-screen sprite sheets keep their own colours (emote/avatar hold 2 of the 8 SNES OBJ
  palettes); a 7th/8th reuses the first sheet's palette.
- Engine: `Text: Set Animation Speed`, `Player: Set Sprite Sheet`, and the internal opcode
  behind multi-page `Text` boxes now work (previously silently did nothing). Setting the
  player's sprite only works if that sheet is already loaded in the current scene.
- Engine: unused actor OAM slots are hidden once at scene load instead of every frame.
- Engine: **sprite sheets load per scene** — the player plus up to 7 of a scene's own actor
  sheets — so a project's total sprite-sheet count is no longer capped at 8. (A single scene
  with 9+ distinct actor sheets still overflows the extras.)
- Engine: **"animated" sprite sheets** with 2, 4 or 5 frames (not just 3 or 6) now cycle
  through every frame — a 2-frame duck, a 4-frame torch.
- Engine: the SNES **dialogue box, menus and overlay now use the project's own
  `assets/ui/ascii.png` / `frame.png` / `cursor.png`** (the same files the Game Boy target
  uses) — a real bordered box, a menu cursor, the project's font.
- The "Sample Project (SNES)" backgrounds all use the **SNES resolution**: the 5 room scenes
  are redrawn at 256×224 and their scenes resized to match (so the sample fills the screen
  instead of a corner), and the 3 scrolling scenes (Outside, Stars, Underground) are
  recoloured off the 4-shade Game Boy green to a per-scene palette.
- Editor: the **Backgrounds page size warnings** now match the selected target — an SNES
  project is checked against the 256×224 SNES screen, not the Game Boy's 160×144.
- Editor: for SNES projects the scene info bar shows **distinct sprite sheets (`S: n/8`)**
  instead of the Game Boy sprite-frame budget (`F: n/25`), which doesn't apply.
- Docs: `appData/src/snes/EVENTS.md` — a per-event support matrix for the SNES target (fully /
  with a caveat / not yet), plus the editor-side gaps.
- Docs: `appData/src/snes/PERF.md` — a performance profile (ROM / RAM / VRAM / ARAM budgets and
  the CPU frame budget).

### Changed
- **Rebranded to "GBSNES Studio"** — the app title, About box, splash window, menus, dialogs
  (all languages), packaged app name, executable and installer filenames.
- The Settings → Platform "SNES" help/warning text now reflects reality (music, actors,
  animation, saves all work; the real caveats are X/Y/L/R input, the two built-in sound
  effects, and the per-scene sprite-sheet limit). The dropdown label is "SNES (beta)" rather
  than "SNES (experimental)".

### Fixed
- SNES: a project with more than 8 sprite sheets showed the player sprite for every actor
  past the 8th (a shop keeper, a torch flame, an NPC). Sprite sheets are now loaded per
  scene, so each scene gets its own 8 slots — the sample game's shops and cave render
  correctly.
- SNES: the player was blocked one tile earlier than on Game Boy, so a tight gap (a house
  doorway with a wall just past it) couldn't be walked through - the exit trigger behind it
  never fired. Collision now matches Game Boy.
- SNES: actor sprites drew one tile too low, so an actor placed "on" something (a rock on
  a staircase, a torch on a stand) rendered a row below it. Sprites now sit at the same
  spot as on Game Boy.
- SNES: "animated" sprite sheets with 2, 4 or 5 frames (e.g. a flapping duck, a flickering
  torch) only showed their first frame. They now cycle through every frame.
- SNES: the dialogue box, menus and overlay now use the project's own
  `assets/ui/ascii.png`, `frame.png` and `cursor.png` (the same files the Game Boy target
  uses) instead of a built-in font. The box gets a real border and menus get a cursor;
  text that previously rendered as garbled tiles is now legible.
- SNES: after a scene used `Overlay: Show` and then slid the overlay away with
  `Overlay: Move To` (without an explicit `Overlay: Hide` — as the sample game's intro does),
  the player could no longer be moved with the d-pad for the rest of the game. An
  off-screen overlay no longer blocks input.
- `Overlay: Show` / `Overlay: Move To` on SNES stopped the overlay short of the bottom of
  the screen (it used the Game Boy's screen height), so "hide" left a strip covering the
  lower part of the screen. The overlay row is now scaled to the target's screen height.
- The in-app "Play" window for an SNES project showed only a black screen. The player's
  layout used CSS features the app's bundled browser doesn't support, which pushed the
  "Play" button out of the (Game Boy-sized) window — the game was waiting to be started
  with no visible way to do it. The window is now sized for the SNES screen and the layout
  no longer depends on those features. (Exported web players were unaffected.)
- A user's "Eject Build" output for an SNES project could fail to compile with plain `make`
  (no app/Node involved) — the bundled proof-of-concept music data lived in a folder plain
  `make` never scans for source files, even though it linked fine through the app's own build.

### Known limitations (SNES target)

The SNES target is functional end to end (create → script → build → play), but:

- **Music** conversion is lossy: Amiga (non-linear) pitch slides become linear slides and a few
  ProTracker effects have no `.it` equivalent, so an SNES build won't sound identical to the GB
  player. Only 4-channel `M.K.` `.mod` files convert (the same format the GB target requires).
- **Sprites**: sheets load per scene (player + 7). A single scene with 9+ distinct actor
  sheets overflows the extras to the player sprite; at most 6 sheets in one scene keep their
  own 16-colour palette (a 7th/8th reuses palette 0).
- `Player: Set Sprite Sheet` only works for a sheet already loaded in the current scene.
- **Sound effects** are two built-in samples (beep + noise); `Tone` frequency and `Stop Tone`
  are ignored (the sample is a one-shot).
- **Performance**: a scene with more than ~5–6 simultaneously moving actors may drop frames
  (degrades gracefully). See `appData/src/snes/PERF.md`.
- The **web player** persists saved games (SRAM) but has no full save-state (mid-play snapshot).

Full per-event detail: `appData/src/snes/EVENTS.md`.

## [0.2.0] - 2026-09-05

*(untagged development milestone — ships in 1.0.0)*

SNES engine opcode coverage + editor integration (roadmap M7-cont. + M9).

### Added
- Editor: "Target Platform" (GB/SNES), "Region" (NTSC/PAL) and "Save Memory (SRAM)" selectors on
  the Settings page; GB-only sections (GBC options, cartridge type) hide when SNES is selected.
- Editor: the World editor's camera-viewport helper (shown while editing a `Camera: Move To`
  event) now sizes itself to the project's actual target screen size instead of always assuming
  the Game Boy's 20x18 tiles.
- Engine: `SET_INPUT_SCRIPT` / `REMOVE_INPUT_SCRIPT` / `SET_TIMER_SCRIPT` / `TIMER_RESTART` /
  `TIMER_DISABLE` now run for real (previously compiled but did nothing).
- Engine: `SHOW_SPRITES` / `HIDE_SPRITES` and `ACTOR_PUSH` implemented.
- Engine: scene-state stack - `SCENE_PUSH_STATE` / `SCENE_POP_STATE` / `SCENE_STATE_RESET` /
  `SCENE_POP_ALL_STATE`, for e.g. a pause-menu scene that returns to exactly where the player
  left off.
- Engine: cartridge SRAM save game - `LOAD_DATA` / `SAVE_DATA` / `CLEAR_DATA` / `IF_SAVED_DATA`.
- Audio (phase 1): `MUSIC_PLAY` / `MUSIC_STOP` / `SOUND_START_TONE` / `SOUND_STOP_TONE` /
  `SOUND_PLAY_BEEP` / `SOUND_PLAY_CRASH` wired to PVSnesLib's snesmod driver, verified playing a
  proof-of-concept soundbank. Not yet driven by a project's own music assets.
- Engine: actor sprites with a 3-frame sheet (down/up/side) now show the correct frame for the
  direction they're facing, including via `Actor: Set Direction` on a stationary NPC.

### Fixed
- `IF_INPUT` / `AWAIT_INPUT` were comparing the compiler's button mask against the console's raw
  pad bits instead of the layout the compiler actually emits, so they matched almost no real
  button press.
- `AWAIT_INPUT` could block a script forever - nothing ever released it.
- Switching to the scene already loaded (e.g. via the new scene-state stack or save/load) did not
  reload it, since the switch code never reset the "scene loaded" flag.
- The camera's compiled movement range was always clamped to the Game Boy's screen size, even
  when building for SNES.

## [0.1.0] - 2026-09-03

*(untagged development milestone — ships in 1.0.0)*

First internal end-to-end SNES build (roadmap M0–M7). Full status:
https://claude.ai/code/artifact/5d2ffc31-f2da-4f0d-b7d9-bb8f927573a4?via=auto_preview
