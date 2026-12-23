---
title: Scenes
parent: Project Editor
nav_order: 1
has_children: true
---

# Scenes

A scene represents a single screen or level of your game, containing actors and triggers. Games
are typically made of many scenes, connected together with the **Scene: Change Scene** event.

## Adding a scene

Click the Add Scene tool, then click in the Game World to place it. Use the sidebar on the
right to name the scene and pick a background from your `assets/backgrounds` folder.

## Right-click in the Game World

Right-click on an empty place of the Game World to get a menu with **Add Scene** and **Add
Note**: the new scene or note is placed right under the mouse. Right-click on a scene to
[run the game from that scene](build.html).

<img src="/gbsnes-studio/assets/images/screenshots/world-context-menu.png" alt="The right-click menu of the Game World" width="700" />

## World notes

Pick **Add > Notes** in the tool bar (or press `N`), then click in the Game World to place a
note. Drag it to move it. Select it to write its title and text in the sidebar, or to delete it.
Notes are only for you: they are saved in the project but never put in the game.

<img src="/gbsnes-studio/assets/images/screenshots/world-notes.png" alt="A note in the Game World" width="700" />

## Scene properties

<img src="/gbsnes-studio/assets/images/screenshots/scene-properties.png" alt="Scene properties" width="300" />

- **Name**
- **Type** - the scene type, see below.
- **Background** - the background image this scene uses.
- **Player Sprite Sheet** - the sheet of the player in this scene. By default, the one chosen
  for this scene type in [Settings](settings.html#default-player-sprites).
- **Parallax** (Platformer scenes) - see below.
- **Notes** - editor only text, not shown in the game.

## Scene types

<img src="/gbsnes-studio/assets/images/screenshots/scene-types.png" alt="Scene types" width="300" />

<img src="/gbsnes-studio/assets/images/screenshots/game-platform.png" alt="Platformer scene in game" width="400" />

| Type | Player |
| --- | --- |
| Top Down 2D | Walks on a grid in four directions and talks with the **A** button |
| Platformer | Runs, jumps and climbs ladders, with gravity. By default **B** jumps, **A** runs and interacts |
| Adventure | Moves freely in eight directions, using the sheet's collision bounding box |
| Shoot Em' Up | Advances by itself while you move across the screen |
| Point and Click | Moves a cursor and clicks on actors and triggers |

Movement values (grid size, speeds, gravity, scroll speed) and the buttons used can be changed
in the [engine settings](settings.html#engine-fields).

## Navigator

The panel on the left of the Game World (**View > Show Navigator**) lists the scenes. Open a
scene with its arrow to list its actors and triggers, then click one to select it and bring it
into view.

## Scripting

Select the scene, then use the **Add Event** button in the sidebar to build its script. **On
Init** runs when the scene starts; **On Player Hit** runs when the player is hit by an actor or
a projectile of a collision group. See [Scripting Events](scripting-events.html).

## Automatic fade in

<img src="/gbsnes-studio/assets/images/screenshots/scene-autofade.png" alt="Automatic fade in" width="400" />

A scene starts on a black screen. A **Screen: Fade In** is added to its **On Init** script,
just before the first event which needs to be seen: a dialogue, a movement, a wait... The
editor shows it at that place, where you can choose its speed, or disable it from the menu on
its right.

A script with its own **Screen: Fade In** before such events gets no automatic one. If you
disable the automatic fade in, add the event yourself, or the screen stays black.

## Collisions

Select the Collisions tool, then click or drag across the scene to draw collision tiles that
block actor and player movement.

<img src="/gbsnes-studio/assets/images/screenshots/scene-collisions.gif" alt="Scene Collision" width="600" />

**Platformer scenes** also use the **Collision Top / Bottom / Left / Right** swatches (a tile
which is solid from one side only) and the **Ladder** swatch. "Collision Top" alone makes a one
way platform: solid to land on, but the player can jump up through it from below. A ladder
lets the player climb with Up and Down. In every other scene type a collision tile is solid
from all sides, so use the plain **Solid** swatch there.

## Priority tiles

<img src="/gbsnes-studio/assets/images/screenshots/scene-priority.png" alt="Priority tiles" width="700" />

With the Priority tool, mark the background tiles which must be drawn **in front of** the
sprites: the top of a tree or a doorway the player walks behind, for instance.

{: .warning }
> Priority tiles have no effect in a scene **wider than 512px**, unless it uses parallax.

## Parallax

<img src="/gbsnes-studio/assets/images/screenshots/scene-parallax.png" alt="Parallax layers" width="300" />

<img src="/gbsnes-studio/assets/images/screenshots/game-parallax.png" alt="Parallax in game" width="400" />

In a Platformer scene, the parallax button splits the background into up to **3 horizontal
bands** which scroll at different speeds when the camera moves. Each band has a height in tiles
(the last one fills the rest of the screen) and a speed, slower or faster than the camera.
Parallax is meant for scenes **one screen high**.

## Scene limits

The status bar under each scene shows `A: n/19`, `S: n/32` and `T: n/30` - actors, sprite
sheets and triggers. See [Limits](scene-limits.html) for the full numbers, including the
video memory budget behind them.
