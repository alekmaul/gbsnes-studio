---
title: Actors
parent: Event Reference
grand_parent: Scripting Events
nav_order: 5
---

# Actors

Position, movement and appearance of the player and of the other actors. Each event has a
field choosing the actor it acts on. Positions are in tiles; where a field allows it, a value
can come from a variable.

## Position and movement

**Actor: Set Position** - puts an actor at a position at once.

**Actor: Set Relative Position** - moves an actor by a number of tiles at once.

**Actor: Move To** - makes an actor walk to a position; the script waits until it arrives. With
**Use Collisions**, it stops against walls and actors. The **Movement Type** choice has no
effect.

**Actor: Move Relative** - the same, by a number of tiles.

**Actor: Move Cancel** - stops the move of an actor, at the next tile. The script which was
waiting for the move goes on. It is meant to be used by another script, an actor's **On
Update** one for instance. It does nothing if the actor is not moving.

**Actor: Push Away From Player** - pushes an actor in the direction the player faces, one step
or until it meets an obstacle. Only in actor scripts.

**Actor: Set Movement Speed** - how fast an actor walks.

**Actor: Set Direction** - turns an actor.

**Actor: Store Position In Variables** - reads an actor's position.

**Actor: Store Direction In Variable** - reads the direction an actor faces.

## Appearance and animation

**Actor: Show** / **Actor: Hide** - shows or hides an actor.

**Sprites: Show All** / **Sprites: Hide All** - shows or hides all of them.

**Actor: Set Sprite Sheet** - changes the sheet of an actor, shown in its default state.

**Actor: Set Player Sprite Sheet** - changes the sheet of the player, until the next scene
change (**Persist Between Scenes** has no effect).

**Actor: Set Animation State** - shows one of the sheet's named
[animation states](sprites.html#animation-states); a sheet without a state of that name shows
its default one.

**Actor: Set Animation Frame** - shows a frame of the current animation, counted from 0. An
animating actor goes on from there.

**Actor: Set Animation Speed** - how fast the frames follow each other.

**Actor: Set Animate While Stationary** - whether an actor also animates while it stands still
(a moving actor always does).

**Actor: Emote Bubble** - shows a bubble over an actor's head for a moment.

## Behaviour

**Actor: Activate** / **Actor: Deactivate** - a deactivated actor disappears: it no longer
moves, collides or answers the player, and its **On Update** script stops until it is activated
again. Deactivating the player only hides it.

**Actor: Collisions Enable** / **Actor: Collisions Disable** - whether an actor blocks others.

**Actor: Start "On Update" Script** / **Actor: Stop "On Update" Script** - starts or stops the
script an actor runs in a loop.

**Actor: Invoke Script** - runs the interaction script of an actor.
