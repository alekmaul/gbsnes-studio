---
title: Music & Sound
parent: Event Reference
grand_parent: Scripting Events
nav_order: 7
---

# Music & Sound

See [Music](music.html) for the files themselves.

**Music: Play Track** - plays a `.mod` or `.it` track of the project, again and again with
**Loop** ticked, otherwise once.

**Music: Stop** - stops the music.

**Sound: Play Effect** - plays a sound over the music: a **Beep** at a chosen pitch, a
**Tone**, a **Crash** noise, or one of your own [sound effects](music.html#sound-effects). The
script can wait for the duration given. The frequency of a tone isn't reproduced.

{: .note }
> When a **Music: Play Track** event is among the first things a scene's **On Init** script
> does, the track is loaded before the scene appears.
