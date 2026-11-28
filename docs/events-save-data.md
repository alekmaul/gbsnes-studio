---
title: Save Data
parent: Event Reference
grand_parent: Scripting Events
nav_order: 8
---

# Save Data

Saves kept in the cartridge's battery backed memory, in **3 slots**. A save holds the scene,
the player's position and direction, and every variable. Saves need the SRAM setting of
[SNES Options](settings.html#snes-options).

A save made by a game built with GBSNES Studio 1.x, whose variables were smaller, counts as
no save.

**Game Data: Save** - saves into a slot. The events under **On Save** run once it is done.

**Game Data: Load** - loads a slot.

**Game Data: Clear** - erases a slot.

**If Game Data Saved** - tests whether a slot holds a save.
