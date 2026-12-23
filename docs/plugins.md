---
title: Plugins
nav_order: 10
---

# Plugins

A plugin is a folder of ready-made files that you add to a project: sound effects, music,
sprites, backgrounds, fonts or emotes. You can add one from the **Plugin Manager**, or by
hand.

Plugins made for GB Studio 4 which only hold assets (an `assets` folder) are read as they
are. Plugins which hold scripting events written in GBVM, or engine code for the Game Boy,
cannot work here: see *Engine plugins* below for the SNES version.

## The Plugin Manager

Open **Plugins > Plugin Manager** (Ctrl+9) with a project open.

<img src="/gbsnes-studio/assets/images/screenshots/plugin-manager.png" alt="The Plugin Manager" width="700" />

- The list on the left shows the plugins of the selected repository. Type in the search box to
  filter it by name, author or description.
- Click a plugin to read its description, then **Add to Project**. The plugin is downloaded,
  checked and unpacked into the `plugins` folder beside your `.gbsproj` file. Its assets show
  up in the editor straight away.
- When the repository has a newer version of a plugin you added, the button becomes
  **Update**. Files that the plugin lists as *preserved* keep your own changes.
- **Remove from Project** deletes the plugin's folder. Anything you used from it in a script
  is no longer found, so check your scenes after removing one.

A plugin made for another version of GB2SNES Studio is shown with the version it needs, and
the editor asks before adding it.

### Repositories

The **Official repository** is selected by default. To use another one, choose **Add a
repository...** in the selector and paste the address of its `repository.json` (it must start
with `https://`). **Forget this repository** removes it from the list again.

Only add repositories you trust: a plugin is not run, but its files end up in your project
and in your ROM.

Every download is checked before anything is written: the file must match the SHA-256
announced by the repository, the `plugin.json` inside must be the announced plugin, and no
file may be written outside the plugin's own folder.

## Adding a plugin by hand

Create a `plugins` folder beside your `.gbsproj` file and unpack the plugin there, so that
you get `plugins/<plugin id>/plugin.json`. Reopen the project if the plugin does not appear.

A plugin folder looks like this:

```
plugins/
  my-pack/
    plugin.json
    assets/
      sounds/
      music/
      sprites/
      backgrounds/
      fonts/
      emotes/
```

The older layout, with the asset folders directly in `plugins/<name>/`, still works.

## Creating a plugin

Make a folder with a `plugin.json` and your assets. Only the first five fields are needed:

```json
{
  "id": "my-pack",
  "type": "assetPack",
  "version": "1.0.0",
  "gbsVersion": "^2.0.0",
  "name": "My pack",
  "author": "Me",
  "description": "Short description.",
  "license": "MIT",
  "preserveFiles": ["settings.json"]
}
```

| Field | Meaning |
| --- | --- |
| `id` | Folder name. Letters, digits, `.`, `_` and `-`. |
| `type` | `assetPack` or `enginePlugin`. |
| `version` | A semantic version, such as `1.2.0`. |
| `gbsVersion` | The versions of GB2SNES Studio the plugin works with, such as `^2.0.0`. |
| `preserveFiles` | Files an update must not overwrite. |
| `order` | For engine plugins: the lower numbers are applied first (default 0). |
| `nativeCommands` | For engine plugins: the C functions a script can call. |

The editor warns in its console about a plugin whose `plugin.json` is wrong or made for
another version.

## Engine plugins

A plugin can change the C engine of the games built with it. Only add engine plugins you
trust: their code is built into your ROM.

```
plugins/my-plugin/
  plugin.json
  engine/
    engine.json            {"version": "2.0.0-e2"}
    src/my_code.c          copied into the engine (replaces a file of the same name)
    src/scene.c.patch      a unified diff applied to src/scene.c
  events/
    eventMyEvent.js        a scripting event (optional)
```

- When the game is built, the files of `engine/` are copied over the engine, then the `.patch`
  files are applied. Order: the engine, your project's `assets/engine`, then the plugins
  (lowest `order` first, then by id).
- `engine.json` tells which engine the plugin was written for. A warning shows if it is not
  the engine of this version, or if it is missing.
- Warnings also show when two plugins write the same file, or when a patch does not apply.
  Nothing can be written outside the engine.
- A plugin made for another version of the application is skipped, with a warning.
- Keep new C files in `src/` or one folder below, so that a project ejected with
  **Eject Engine** still builds with `make`.

### Calling your C code from a script

List the functions in `plugin.json`:

```json
"nativeCommands": ["my_function"]
```

Write `void my_function(void)` in the engine folder, and call it from an event of your plugin:

```js
const id = "EVENT_MY_EVENT";
const name = "My event"; // shown in the editor

const compile = (input, helpers) => {
  const { _callNative } = helpers;
  _callNative("my_function", 12, 34); // up to 8 bytes
};

module.exports = { id, name, groups: ["EVENT_GROUP_MISC"], fields: [], compile };
```

In the C function the bytes are in `script_cmd_args[1]` to `script_cmd_args[8]`. The script has
already moved to the next command and will go on right after the function, unless the function
blocks it like the engine's own commands do (`script_continue = 0; script_action_complete =
0;`). Variables are in `script_variables[]`. A variable number takes two bytes, high then low.

The *Example native event* plugin of the official repository shows all of it: the event
**Frame Counter to Variable** and the C function behind it.

## Publishing a repository

A repository is a `repository.json` file and the plugins' zip files, in one folder of a web
server (https). Each zip holds the plugin's files with `plugin.json` at its root.

The repository lists each plugin with the fields of its `plugin.json` plus:

- `filename`: the zip's file name, in the same folder as `repository.json`;
- `sha256`: the zip's SHA-256, in hexadecimal.

```json
{
  "id": "mine",
  "name": "My plugins",
  "shortName": "Mine",
  "author": "Me",
  "description": "My plugins",
  "plugins": [
    {
      "id": "my-pack",
      "type": "assetPack",
      "version": "1.0.0",
      "gbsVersion": "^2.0.0",
      "name": "My pack",
      "author": "Me",
      "description": "Short description.",
      "filename": "my-pack-1.0.0.zip",
      "sha256": "<64 hexadecimal characters>"
    }
  ]
}
```

The source code of the project has a tool which builds the official repository from the
plugin folders in `plugins-src/` (`yarn plugins:build`). It can be used as a model.

## Global plugins: themes, languages and project templates

Three types of plugin are installed once for you, not in a project. The Plugin Manager shows
**Install** / **Remove** for them instead of "Add to Project". They are stored in the
`plugins` folder of the application's data folder.

Restart the editor after installing or removing one, so the menus and the New Project page
show it.

### Theme (`"type": "theme"`)

```
plugin.json
theme.json     {"name": "My theme", "type": "dark", "colors": {"highlight": "#2e9e5b"}}
theme.css      (optional) extra CSS for the older parts of the editor
```

`type` is `dark` or `light`: it is the standard theme your colours are applied over, so
`theme.json` only lists what you change. The colour names are the ones of
`src/components/ui/theme/darkTheme.ts`. Choose it in **View > Theme**.

### Language (`"type": "lang"`)

```
plugin.json
lang.json      {"SIDEBAR_SCENES": "Islands", ...}
```

The keys are those of `src/lang/en.json`. A key you leave out stays in English. Choose it in
**View > Language**.

### Project template (`"type": "template"`)

```
plugin.json
project.gbsproj    like appData/templates/*/project.gbsproj (___PROJECT_NAME___ is replaced)
assets/...         the rest of the project
thumbnail.png      (optional) shown on the New Project page
```

Examples of the three are in `plugins-src/example-theme`, `example-lang` and `example-template`.

The **Scene Info** plugin adds four events (group Variables): **Get Scene Size** (width and height in
tiles), **Get Camera Position** (the left and top edge of the screen in pixels) and **Get Actor
Count** (the actors of the scene, the player is not counted) and **Get Scene Number** (the order of
the scene in the project). Each one stores its result in the
variables you choose.

The **Input Tools** plugin adds the event **Store Buttons In Variable** (group Input): the buttons held
right now, one bit each. Add the values you need: right 1, left 2, up 4, down 8, A 16, B 32, Select 64,
Start 128, X 256, Y 512, L 1024, R 2048. For example 17 means right and A together.

The **Retro sound pack** plugin puts eight short effects in `assets/sounds`: `rs_jump`, `rs_coin`,
`rs_hit`, `rs_laser`, `rs_explosion`, `rs_powerup`, `rs_select` and `rs_error`. Choose them in
**Sound: Play Effect**. They were made for this editor and are under the MIT licence.

The **Actor Tools** plugin adds two events in the Actor group: **Set Actor Collision Group** (None,
Player, Group 1, 2 or 3, while the game runs: it decides which projectiles can hit the actor and
which "On Hit" script runs) and **Get Actor Position (pixels)** (the position of the actor to the
pixel, in two variables; **Actor: Get Position** gives tiles).

The official repository also has three ready-made themes, **One Dark**, **Godot** and **Blueprint**,
taken from the GB Studio plugins (MIT licence, by Chris Maltby). A few of their colours do not exist
in this editor (the nesting colours of scripts, the music tracker) and are ignored. Each one also
has a `theme.css`, so that the older parts of the editor (toolbar, panels, scripts) take the colours too.

<img src="/gbsnes-studio/assets/images/screenshots/theme-blueprint.png" alt="The Blueprint theme" width="700" />

