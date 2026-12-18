/**
 * Template plugins (type "template"): a project template installed once for
 * the user, `<userData>/plugins/<id>/` with
 *   plugin.json       (type "template", name, description)
 *   project.gbsproj   (like appData/templates/*: ___PROJECT_NAME___ is replaced)
 *   assets/...        (the rest of the project)
 *   thumbnail.png     (optional, shown on the New Project page)
 */
import fs from "fs";
import Path from "path";
import { globalPluginsOfType } from "./globalPlugins";

export const TEMPLATE_PREFIX = "plugin:";

export interface TemplatePluginInfo {
  /** "plugin:<folder>", what createProject receives as its target */
  id: string;
  name: string;
  description: string;
  /** a data: URL of thumbnail.png, or "" */
  preview: string;
}

export const listTemplatePlugins = (globalRoot: string): TemplatePluginInfo[] =>
  globalPluginsOfType(globalRoot, "template")
    .filter((p) =>
      fs.existsSync(Path.join(globalRoot, "plugins", p.folder, "project.gbsproj"))
    )
    .map((p) => {
      let preview = "";
      const thumb = Path.join(globalRoot, "plugins", p.folder, "thumbnail.png");
      if (fs.existsSync(thumb)) {
        preview = `data:image/png;base64,${fs.readFileSync(thumb).toString("base64")}`;
      }
      return {
        id: TEMPLATE_PREFIX + p.folder,
        name: p.manifest.name,
        description: p.manifest.description,
        preview,
      };
    });

/** The folder of a template target ("plugin:<folder>"), or null for a built-in one. */
export const templatePluginFolder = (
  target: string,
  globalRoot: string
): string | null => {
  if (!target.startsWith(TEMPLATE_PREFIX)) {
    return null;
  }
  const folder = target.slice(TEMPLATE_PREFIX.length);
  const dir = Path.join(globalRoot, "plugins", folder);
  if (
    !/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(folder) ||
    !fs.existsSync(Path.join(dir, "project.gbsproj"))
  ) {
    throw new Error(`Template plugin "${folder}" is not installed`);
  }
  return dir;
};
