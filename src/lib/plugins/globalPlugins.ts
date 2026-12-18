/**
 * Global plugins (theme, lang, template): installed once for the user, in
 * `<userData>/plugins/<id>/`, not in a project. The installer and the scanner
 * only need a folder which has a `plugins/` folder inside, so for the global
 * ones that folder is the application's userData.
 */
import fs from "fs";
import Path from "path";
import { InstalledPlugin, PluginType, isGlobalPluginType, scanProjectPlugins } from "./pluginManifest";

/** The folder to give the installer/scanner for a plugin of this type. */
export const rootForPluginType = (
  type: PluginType,
  projectRoot: string,
  globalRoot: string
): string => (isGlobalPluginType(type) ? globalRoot : projectRoot);

/** The global plugins of one type (`theme`, `lang` or `template`). */
export const globalPluginsOfType = (
  globalRoot: string,
  type: PluginType
): InstalledPlugin[] =>
  scanProjectPlugins(globalRoot).plugins.filter((p) => p.manifest.type === type);

/** Full path of a file of a global plugin, null if it is not there. */
export const globalPluginFile = (
  globalRoot: string,
  plugin: InstalledPlugin,
  file: string
): string | null => {
  const path = Path.join(globalRoot, "plugins", plugin.folder, file);
  return fs.existsSync(path) ? path : null;
};
