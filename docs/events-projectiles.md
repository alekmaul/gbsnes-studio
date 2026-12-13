---
title: Projectiles
parent: Event Reference
grand_parent: Scripting Events
nav_order: 9
---

# Projectiles

<img src="/gbsnes-studio/assets/images/screenshots/event-launch-projectile.png" alt="Launch Projectile" width="300" />

<img src="/gbsnes-studio/assets/images/screenshots/game-shmup.png" alt="Shoot Em Up in game" width="400" />

Projectiles and attacks hit the actors, and the player, of the chosen **collision groups**.
Give an actor a collision group in its properties, then write its **On Hit** scripts; the
scene's **On Player Hit** scripts answer for the player.

**Item: Launch Projectile** - sends a sprite from an actor. You choose:

- the **sprite sheet** and its **animation state**;
- the **source** actor, and an **offset** X and Y from it;
- the **direction**: fixed, the direction an actor faces, an **angle** (0 up, 64 right, 128
  down, 192 left, in between for diagonals), a variable holding an angle, or a variable holding
  a direction;
- an **initial offset** (how far in that direction it starts), the **speed** and the
  **animation speed**;
- the **life time**, from 0 to 4 seconds;
- **loop animation**, and **destroy on hit** (off: it goes through what it hits);
- the **collision group** of the shot and the groups it collides with.

It also disappears when it leaves the screen. A scene has at most **5 projectiles** at once;
further ones are ignored.

**Item: Attack** - a short hit in front of an actor, at a chosen distance, for a sword or a
punch.

**Actor: Player Bounce** - throws the player upwards (low, medium or high). Platformer scenes
only.
