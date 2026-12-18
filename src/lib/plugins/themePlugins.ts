/**
 * Theme plugins (type "theme"): a colour theme installed once for the user,
 * `<userData>/plugins/<id>/` with
 *   plugin.json   (type "theme", name)
 *   theme.json    {"name": "...", "type": "dark"|"light", ...colours}
 *                 the colours are the ones of ui/theme/ThemeInterface, any
 *                 you leave out come from the standard dark or light theme
 *   theme.css     (optional) extra CSS for the older parts of the editor
 */
import fs from "fs";
import Path from "path";
import { globalPluginsOfType } from "./globalPlugins";

export const THEME_PREFIX = "plugin:";

export interface ThemePluginInfo {
  /** "plugin:<folder>", what the "theme" setting holds */
  id: string;
  name: string;
  type: "dark" | "light";
  /** the colours of theme.json, to merge over the standard theme */
  colors: Record<string, unknown>;
  css: string;
}

export const listThemePlugins = (globalRoot: string): ThemePluginInfo[] => {
  const result: ThemePluginInfo[] = [];
  globalPluginsOfType(globalRoot, "theme").forEach((p) => {
    const dir = Path.join(globalRoot, "plugins", p.folder);
    try {
      const data = JSON.parse(fs.readFileSync(Path.join(dir, "theme.json"), "utf8"));
      if (typeof data !== "object" || data === null || Array.isArray(data)) {
        return;
      }
      const { name, type, ...colors } = data;
      const cssFile = Path.join(dir, "theme.css");
      result.push({
        id: THEME_PREFIX + p.folder,
        name: typeof name === "string" && name ? name : p.manifest.name,
        type: type === "dark" ? "dark" : "light",
        colors,
        css: fs.existsSync(cssFile) ? fs.readFileSync(cssFile, "utf8") : "",
      });
    } catch (e) {
      // no usable theme.json: not listed
    }
  });
  return result;
};

export const findThemePlugin = (
  globalRoot: string,
  id: unknown
): ThemePluginInfo | undefined =>
  typeof id === "string" && id.startsWith(THEME_PREFIX)
    ? listThemePlugins(globalRoot).find((t) => t.id === id)
    : undefined;
