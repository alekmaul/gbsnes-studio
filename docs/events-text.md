---
title: Text
parent: Event Reference
grand_parent: Scripting Events
nav_order: 1
---

# Text

<img src="/gbsnes-studio/assets/images/screenshots/event-text.png" alt="Display Dialogue" width="300" />

<img src="/gbsnes-studio/assets/images/screenshots/event-choice.png" alt="Menu and Choice" width="300" />

Dialogue, choices, menus and the overlay.

**Text: Display Dialogue** - shows one or more boxes of text with a typewriter effect. A line
holds 27 characters (23 with an avatar) and long lines are wrapped. Choose an **Avatar** to show
a 16x16 portrait beside the text. A text can show variables, change the typing speed or the
font: see [Dialogue Variables](dialogue-variables.html).

**Text: Display Multiple Choice** - offers two choices and stores the answer in a variable:
true for the first one, false for the second one or the **B** button.

**Text: Display Menu** - offers a list of 2 to 8 choices and stores the number of the chosen
one in a variable. Options can make the last choice, or the **B** button, give 0. Each choice
holds 6 characters. The **Menu** layout shows the choices in two columns; the **Dialogue**
layout shows them in one column, or in two beyond **5 choices**.

**Text: Set Animation Speed** - how fast the box opens and closes and how fast the text types,
for the following texts. Speeds 1 and 2 are the fastest; 3, 4 and 5 type a character every 2nd,
4th and 8th frame, as the `!S3!` to `!S5!` [codes](dialogue-variables.html) do. With **Fast forward text while buttons held** ticked (the default),
pressing **A** or **B** while a text is typing shows the rest of it at once.

**Text: Set Default Font** - changes the font that the following texts and menus start with,
among the fonts of the project. A `!F:id!` [code](dialogue-variables.html) still changes the font
in the middle of a text.

**Overlay: Show** - covers the screen with a solid panel, from a given row to the bottom. The
color and the X position have no effect.

**Overlay: Move To** - slides the overlay to another row; the script waits until it arrives.
The X position has no effect.

**Overlay: Hide** - removes the overlay.

{: .note }
> Overlay rows are counted from 0 (the top, the whole screen covered) to 18 (below the screen,
> hidden).
