---
title: Plugins
nav_order: 10
---

# Plugins

A plugin is a folder of ready-made files that you add to a project: sound effects, music,
sprites, backgrounds, fonts or emotes. You can add one from the **Plugin Manager**, or by
hand.

Plugins made for GB Studio 4 which only hold assets (an `assets` folder) are read as they
are. Plugins which hold scripting events or engine code (GBVM) are not supported.

## The Plugin Manager

Open **Plugins > Plugin Manager** (Ctrl+9) with a project open.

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
| `type` | `assetPack`. |
| `version` | A semantic version, such as `1.2.0`. |
| `gbsVersion` | The versions of GB2SNES Studio the plugin works with, such as `^2.0.0`. |
| `preserveFiles` | Files an update must not overwrite. |

The editor warns in its console about a plugin whose `plugin.json` is wrong or made for
another version.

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
