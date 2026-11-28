---
title: Projectiles
parent: Event Reference
grand_parent: Scripting Events
nav_order: 9
---

# Projectiles

Projectiles and attacks hit the actors, and the player, of the chosen **collision groups**.
Give an actor a collision group in its properties, then write its **On Hit** scripts; the
scene's **On Player Hit** scripts answer for the player.

**Item: Launch Projectile** - sends a sprite from an actor in one of the four directions, at a
chosen speed. It disappears when it hits something, leaves the scene, or after 3 seconds. A
scene has at most **4 projectiles** at once; further ones are ignored.

**Item: Attack** - a short hit in front of an actor, at a chosen distance, for a sword or a
punch.

**Actor: Player Bounce** - throws the player upwards (low, medium or high). Platformer scenes
only.
