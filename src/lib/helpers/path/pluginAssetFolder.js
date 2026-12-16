import Path from "path";

export const ASSET_FOLDERS = [
  "backgrounds",
  "sprites",
  "music",
  "fonts",
  "emotes",
  "sounds"
];

/**
 * Which kind of asset is a file inside `plugins/`? Looks for the asset folder
 * below the plugin's own folder, either directly
 *   <plugin>/backgrounds/x.png
 * or deeper (GB Studio 4 asset packs)
 *   <plugin>/assets/backgrounds/x.png
 * Returns undefined for anything else (events, menus, plugin.json...).
 */
export default (pluginsRoot, filename) => {
  const parts = Path.relative(pluginsRoot, filename).split(Path.sep);
  // parts[0] is the plugin's folder; the file name itself is never a folder
  for (let i = parts.length - 2; i >= 1; i--) {
    if (ASSET_FOLDERS.indexOf(parts[i]) !== -1) {
      return parts[i];
    }
  }
  return undefined;
};
