---
title: Timers & Input
parent: Event Reference
grand_parent: Scripting Events
nav_order: 6
---

# Timers & Input

Waiting, timer scripts, and the buttons: the D-Pad, A, B, X, Y, L, R, Start and Select.

## Timers

**Wait** - pauses the script. Choose the **Units**: seconds, or **frames** for an exact length
(60 frames make a second).

<img src="/gbsnes-studio/assets/images/screenshots/event-wait-units.png" alt="Wait with the Units choice" width="300" />

**Idle** - pauses the script for a single frame.

**Timer: Set Timer Script** - runs a script again and again at a given interval (0.25 to 60
seconds, or in frames). A scene has **4 timers**. The timer counts in steps of 16 frames, so
the duration is rounded to the nearest step.

**Timer: Restart Timer** - starts a timer's countdown again.

**Timer: Disable Timer Script** - stops a timer.

A timer script starts only when no other script is running, and timers stop when the scene
changes.

## Input

**Joypad Input: Pause Script Until Pressed** - waits for one of the chosen buttons.

**Joypad Input: Attach Script To Button** - runs a script each time a button is pressed. It
stays attached after a scene change, whatever the **Persist Between Scenes** box says.

**Joypad Input: Remove Attached Script** - detaches the script of a button.

See also **If Joypad Input Pressed** in [Control Flow](events-control-flow.html).
