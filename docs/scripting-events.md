---
title: Scripting Events
nav_order: 6
has_children: true
---

# Scripting Events

GB2SNES Studio's visual scripting lets you control what happens in your game without writing
code, by adding a sequence of events to a script. Scripts are attached to scenes, actors and
triggers, and edited in the sidebar of the Game World.

## Adding events

<img src="/gbsnes-studio/assets/images/screenshots/script-editor.png" alt="Script editor" width="300" />

Click the **Add Event** button at the point of the script where you want to add one, then
search, or browse by category. The [Event Reference](event-reference.html) describes every
event.

## Favorite events

Hover over an event in the Add Event list and click its star to mark it as a favorite.
Favorites are listed at the top, so the events you use most are one click away.

## Copy and paste events

Each event, and each whole script, has a menu with **Copy**, **Paste** and **Delete** - use it
to duplicate an event or a script, in the same script, another one, or even another project.

## Types of scripts

| Element | Script | Runs |
| --- | --- | --- |
| Scene | On Init | when the scene starts |
| Scene | On Player Hit | when the player is hit, one script per collision group |
| Actor | On Init | when the scene starts |
| Actor | On Interact | when the player presses the interaction button facing the actor |
| Actor with a collision group | On Hit | when it touches the player or is hit by a projectile |
| Actor | On Update | in a loop, while the scene runs |
| Trigger | On Trigger | when the player walks into its area |

Only one script runs at a time, except the **On Update** scripts, which run alongside it (up to
20 actors per scene).

## Custom events

A custom event is a script you write once and call from many places, with actors and variables
as parameters. Create it in the Custom Events list of the Game World sidebar; it then appears
in the Add Event list.

{: .note }
> Variable parameters are shared with the caller: a change made inside the custom event changes
> the caller's variable.

## Learn more

- [Event Reference](event-reference.html) - every event, by category.
- [Dialogue Variables](dialogue-variables.html) - showing a variable, or changing the typing
  speed, inside a dialogue.
