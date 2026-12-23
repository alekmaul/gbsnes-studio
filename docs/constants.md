---
title: Constants
parent: Project Editor
nav_order: 3
---

# Constants

A constant is a name for a number that you use in several places, for example the speed of an
enemy or the number of lives. Change it once and every script that uses it follows.

## Creating a constant

In the navigator (left side), open the **Constants** list and click **+**. Select the constant to
rename it and to set its value (a whole number between -32768 and 32767). Use **Delete Constant**
to remove it.

<img src="/gbsnes-studio/assets/images/screenshots/constants.png" alt="The Constants list and the constant editor" width="700" />

## Using a constant

- In any number field, click the small connector icon next to the
  field and choose **constant**, then pick one from the list.

- In a dialogue text, write `@NAME@` and it is replaced by the value, for example `You have @LIVES@ lives`. A name that does not exist is left as typed.
- In a math expression, write the name between `@` signs, for example `$L0$ + @SPEED@`.

<img src="/gbsnes-studio/assets/images/screenshots/constant-field.png" alt="The connector menu of a number field" width="300" />

## Good to know

- Constants are replaced by their value when the game is built. Nothing about them exists in the ROM,
  and they cannot be changed while the game runs (use a variable for that).
- If a constant is deleted while a script still uses it, the build uses 0 and shows a warning.
- Number fields (time, speed, position...) can take a constant too: when at least one constant exists, a small connector icon appears next to the field.
- Other kinds of fields (lists, checkboxes, sliders) cannot.
