---
title: Control Flow
parent: Event Reference
grand_parent: Scripting Events
nav_order: 4
---

# Control Flow

Conditions, loops and the organisation of a script. Conditions have an optional **Else**
branch.

## Conditions on variables

**If Variable Is 'True'** / **If Variable Is 'False'** - tests whether a variable is not 0, or
is 0.

**If Variable Compare With Value** - compares a variable with a number.

**If Variable Compare With Variable** - compares two variables.

**If Variable Has Flag** - tests one of the 16 flags of a variable.

**If Expression** - runs when an expression gives a result greater than 0.

**Switch** - chooses between up to 16 branches according to the value of a variable.

## Other conditions

**If Actor At Position**, **If Actor Facing Direction**, **If Actor Relative To Actor** - test
where an actor is, where it looks, or its place compared with another actor.

**If Actor Distance From Actor** - tests the distance, in tiles, between two actors: **less
than or equal**, **greater**, **equal**... to a number (0 to 255) or to a variable. The
distance is measured between the tiles they stand on, in a straight line.

**If Current Scene Is** - tests the scene being played.

**If Joypad Input Pressed** - tests whether one of the chosen buttons is held.

**If Game Data Saved** - tests whether a save slot holds a save.

**If Device Supports Color** - always true on the Super Nintendo.

## Loops

**Loop Forever** - repeats its events for ever.

**Loop While** - repeats its events while an expression is true.

**Loop For** - repeats its events while a variable counts from a value to another one.

{: .note }
> Add a **Wait** inside a loop which has nothing else that takes time, so that the rest of the
> game keeps running smoothly.

## Organisation

**Label: Define** and **Label: Goto** - jump to a named place of the script.

**Script: Stop** - ends the script.

**Event Group** - groups events in the editor; it changes nothing in the game.

**Pause Logic For Scene Type** and **Resume Logic For Scene Type** - stop and restart what the
scene type does each frame (the player's movement and collisions, the platformer's physics...).
Scripts, actors' scripts and dialogue boxes keep running. The scene starts resumed each time it
is loaded.

**Comment** - a note for you; it changes nothing in the game.

[Custom events](scripting-events.html#custom-events) are listed with the other events.
