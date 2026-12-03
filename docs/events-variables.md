---
title: Variables & Math
parent: Event Reference
grand_parent: Scripting Events
nav_order: 3
---

# Variables & Math

A variable holds a whole number from **-32768 to 32767**; a calculation going past either end
wraps around to the other. 0 means _false_, any other value _true_.

A project can use up to **768** variables, the local and temporary ones of its actors
included; the build stops beyond that.

## Changing variables

**Variable: Set To Value** - sets a variable to a number, another variable, or a property such
as an actor's position.

**Variable: Set To 'True'** / **Variable: Set To 'False'** - sets a variable to 1 or 0.

**Variable: Increment By 1** - adds 1 to a variable.

**Variable: Decrement By 1** - subtracts 1 from a variable, which may then go below 0.

**Variable: Math Functions** - sets, adds, subtracts, multiplies, divides or takes the
modulus of a variable, with a number, another variable, true, false or a random value. With
**Clamp** ticked, the result of an addition or a subtraction stays between 0 and 255. Dividing
by 0 gives 0.

**Seed Random Number Generator** - random numbers follow a sequence which is the same every
time the game starts. Place this event after the player's first button press, such as on a
title screen after **Wait For Input**, and the sequence differs from one game to the next.

**Variable: Evaluate Expression** - computes a whole expression, such as `$00$ * 3 + 2`, and
stores the result.

**Variable: Reset All Variables To 'False'** - sets every variable to 0.

## Flags

A variable also holds **16 flags**, each of them on or off.

**Variable: Set Flags** - turns on the chosen flags and turns off the others.

**Variable: Add Flags** - turns on the chosen flags.

**Variable: Clear Flags** - turns off the chosen flags.

The events which test variables and flags are in [Control Flow](events-control-flow.html).
