---
title: Scene
parent: Event Reference
grand_parent: Scripting Events
nav_order: 2
---

# Scene

Scene changes, the scene stack, the camera and screen effects.

## Scenes

**Scene: Change Scene** - moves the player to another scene, at a given position and
direction. The fade speed is that of the fade out; the new scene has its own
[automatic fade in](scenes.html#automatic-fade-in).

**Scene: Store Current On Stack** - remembers the scene and the player's position and
direction, for instance before opening a menu scene.

**Scene: Restore Previous From Stack** - goes back to the last remembered scene.

**Scene: Restore First From Stack** - goes back to the first remembered scene and empties the
stack.

**Scene: Empty Scene Stack** - forgets every remembered scene, without changing scene.

## Camera

**Camera: Move To** - moves the camera to a position; the script waits until it arrives. The
camera then stays there.

**Camera: Lock To Player** - makes the camera follow the player again. **Lock Axis** (H and V)
chooses which directions follow the player: with only **H**, the camera scrolls left and right
but keeps its height; with only **V**, it keeps its place sideways. Both are on by default.

<img src="/gbsnes-studio/assets/images/screenshots/event-camera-lock-axis.png" alt="Camera: Lock To Player with Lock Axis" width="300" />

**Camera: Shake** - shakes the camera for a while (in seconds or in frames), horizontally, vertically or both. At the
edge of a background, the shake can show a few pixels from beyond it.

## Screen effects

**Screen: Fade In** - fades the screen in from black.

**Screen: Fade Out** - fades the screen out to black.

**Screen: Mosaic** - turns the background and/or the dialogue layer into blocks, up to a size
from 0 (normal) to 15, at a chosen speed. The script can wait until the effect is finished.
Sprites aren't affected: the Super Nintendo can't do it.
