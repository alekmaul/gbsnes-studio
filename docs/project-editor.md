---
title: Project Editor
nav_order: 4
has_children: true
---

# The Project Editor

The default view when you open a project is the _Game World_, where you build your game by
combining scenes, adding actors and triggers, then attaching scripting events to them.

## Pages

The menu in the top left switches between:

| Page | Purpose |
| --- | --- |
| Game World | Scenes, actors, triggers and scripts |
| Sprites | [Animations](sprites.html) of your sprite sheets |
| Backgrounds, UI Elements, Music | Preview of your [assets](assets.html) |
| Dialogue Review | All the dialogue of the game, to proofread it |
| Build & Run | [Building your game](build.html) |
| Settings | [Project settings](settings.html) |

The navigator also lists your [constants](constants.html), named numbers you can use in any script.

## Editor tools

| Tool | Key | Purpose |
| --- | --- | --- |
| Select | `V` | Click a scene, actor or trigger to edit it in the sidebar |
| Add Actor / Trigger / Scene | `A` / `T` / `S` | Place a new element with your mouse |
| Add Note | `N` | Place a [note](scenes.html#world-notes) in the Game World, only for you |
| Eraser | `E` | Remove collisions, actors and triggers (not scenes) by clicking or dragging |
| Collisions | `C` | Draw collision tiles onto a scene |
| Priority | `Z` | Mark background tiles which are drawn [in front of sprites](scenes.html#priority-tiles) |

Undo with Ctrl/Cmd+Z if you remove something by mistake.

<img src="/gbsnes-studio/assets/images/screenshots/editor-tools.png" alt="Editor tools" width="600" />

While painting collisions or priority, the brush can be **8px**, **16px** (keys `8` and `9`),
**Fill** (`0`) or the **Magic Brush**, which repaints every tile of the scene showing the same
image. `-` hides or shows the other elements of the scene.

## Variables

Variables are chosen from a list in the events which use them. The pencil button next to the
list renames the selected variable. See [Variables & Math](events-variables.html).
