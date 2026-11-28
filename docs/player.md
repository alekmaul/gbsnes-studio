---
title: The Player
parent: Project Editor
nav_order: 2
---

# The Player

## Start Position

The player's starting location is marked by an icon in the Game World. Click the background
between scenes, then use the sidebar to set the starting scene, position, direction and sprite
sheet. You can also drag the icon directly, including onto a different scene.

<img src="/gbsnes-studio/assets/images/screenshots/player-start-position.gif" alt="Player Start position" width="600" />

## Appearance

The player's sprite sheet depends on the scene: the one set on the scene itself, otherwise the
default one of its [scene type](settings.html#default-player-sprites).

**Actor: Set Player Sprite Sheet** changes it while the game runs, until the next scene change.

{: .warning }
> The **Persist Between Scenes** box of this event has no effect yet: each scene starts with
> its own player sprite. To keep another sheet, add the event to the **On Init** script of the
> scenes which need it.

## Scripting

Most actor events also apply to the player.

When switching scenes, the player always becomes visible at the new scene's start position,
whatever happened before. To keep the player hidden in a scene (for a title screen or a
cutscene), add an **Actor: Hide** event to that scene's **On Init** script.
