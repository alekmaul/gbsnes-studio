/**
 * plugin.json: the description of a GB2SNES Studio plugin.
 *
 * Layout of a plugin, inside the project's `plugins/` folder (the same as GB
 * Studio 4, so that its asset packs can be dropped in):
 *
 *   plugins/<folder>/plugin.json
 *   plugins/<folder>/assets/backgrounds/*.png   (or backgrounds/ directly,
 *   plugins/<folder>/events/event*.js            the older layout)
 *
 * No JSON schema library here (the TypeScript of this project is too old for
 * `typebox`): the fields are checked by hand and every problem is reported.
 */
// No @types/semver in the project (and the lockfile is not regenerated)
// eslint-disable-next-line @typescript-eslint/no-var-requires
const semver = require("semver");
import fs from "fs";
import Path from "path";

export const PLUGIN_TYPES = [
  "assetPack",
  "eventsPlugin",
  "enginePlugin",
  "theme",
  "lang",
  "template",
] as const;

export type PluginType = typeof PLUGIN_TYPES[number];

/** Plugins which are installed once for the user, not inside a project. */
export const GLOBAL_PLUGIN_TYPES: PluginType[] = ["theme", "lang", "template"];

export interface PluginManifest {
  id: string;
  type: PluginType;
  version: string;
  /** semver range of the GB2SNES Studio versions the plugin works with */
  gbsVersion: string;
  name: string;
  author: string;
  description: string;
  license?: string;
  url?: string;
  /** Files of the plugin which an update must keep (the user edited them) */
  preserveFiles?: string[];
  /** Order in which engine plugins are applied (lowest first) */
  order?: number;
  /**
   * Names of C functions of the plugin's engine which scripts can call
   * (`helpers._callNative("name", ...bytes)` in an event plugin).
   */
  nativeCommands?: string[];
}

export interface ManifestResult {
  manifest: PluginManifest | null;
  problems: string[];
}

const REQUIRED_STRINGS = [
  "id",
  "version",
  "gbsVersion",
  "name",
  "author",
  "description",
] as const;

// Plugin ids end up in folder names and URLs: keep them plain.
const ID_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*$/;

export const isPluginType = (value: unknown): value is PluginType =>
  typeof value === "string" && (PLUGIN_TYPES as readonly string[]).includes(value);

export const isGlobalPluginType = (type: PluginType): boolean =>
  GLOBAL_PLUGIN_TYPES.includes(type);

/**
 * Checks an already parsed plugin.json. `manifest` is null when something
 * required is wrong; `problems` lists everything found (also non-fatal ones).
 */
export const validatePluginManifest = (data: unknown): ManifestResult => {
  const problems: string[] = [];
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    return { manifest: null, problems: ["plugin.json must be a JSON object"] };
  }
  const obj = data as Record<string, unknown>;

  for (const key of REQUIRED_STRINGS) {
    if (typeof obj[key] !== "string" || (obj[key] as string).trim() === "") {
      problems.push(`"${key}" is missing or is not a text`);
    }
  }

  // The type has a default, as in GB Studio: a plugin without one is an asset pack.
  const type = obj.type === undefined ? "assetPack" : obj.type;
  if (!isPluginType(type)) {
    problems.push(
      `"type" must be one of ${PLUGIN_TYPES.join(", ")} (got ${JSON.stringify(
        obj.type
      )})`
    );
  }

  if (typeof obj.id === "string" && !ID_PATTERN.test(obj.id)) {
    problems.push(
      `"id" may only hold letters, digits, ".", "_" and "-" (got "${obj.id}")`
    );
  }
  if (typeof obj.version === "string" && !semver.valid(obj.version)) {
    problems.push(`"version" is not a valid version (got "${obj.version}")`);
  }
  if (
    typeof obj.gbsVersion === "string" &&
    semver.validRange(obj.gbsVersion) === null
  ) {
    problems.push(
      `"gbsVersion" is not a valid version range (got "${obj.gbsVersion}")`
    );
  }
  if (obj.preserveFiles !== undefined) {
    const ok =
      Array.isArray(obj.preserveFiles) &&
      obj.preserveFiles.every((f) => typeof f === "string");
    if (!ok) {
      problems.push(`"preserveFiles" must be a list of file names`);
    }
  }
  if (obj.order !== undefined && typeof obj.order !== "number") {
    problems.push(`"order" must be a number`);
  }
  if (obj.nativeCommands !== undefined) {
    const ok =
      Array.isArray(obj.nativeCommands) &&
      obj.nativeCommands.every(
        (n) => typeof n === "string" && /^[A-Za-z_][A-Za-z0-9_]*$/.test(n)
      );
    if (!ok) {
      problems.push(
        `"nativeCommands" must be a list of C function names (letters, digits and _)`
      );
    }
  }
  for (const key of ["license", "url"] as const) {
    if (obj[key] !== undefined && typeof obj[key] !== "string") {
      problems.push(`"${key}" must be a text`);
    }
  }

  if (problems.length > 0) {
    return { manifest: null, problems };
  }
  return {
    manifest: { ...(obj as unknown as PluginManifest), type: type as PluginType },
    problems,
  };
};

/** Is the plugin made for this version of the application? */
export const isPluginCompatible = (
  manifest: Pick<PluginManifest, "gbsVersion">,
  appVersion: string
): boolean =>
  semver.satisfies(appVersion, manifest.gbsVersion, {
    // 2.1.0-beta must satisfy "^2.0.0" too
    includePrerelease: true,
  });

export interface InstalledPlugin {
  /** folder of the plugin inside `plugins/` */
  folder: string;
  manifest: PluginManifest;
}

export interface PluginScanResult {
  plugins: InstalledPlugin[];
  /** plugin.json files which could not be used, with the reasons */
  errors: { file: string; problems: string[] }[];
}

/**
 * Lists the plugins found in `<projectRoot>/plugins`: every `plugin.json`, one
 * level down (`plugins/<folder>/plugin.json`). Folders without a plugin.json
 * are older plugins (events or assets only): they keep working, they are just
 * not listed.
 */
export const scanProjectPlugins = (projectRoot: string): PluginScanResult => {
  const pluginsDir = Path.join(projectRoot, "plugins");
  const result: PluginScanResult = { plugins: [], errors: [] };
  if (!fs.existsSync(pluginsDir)) {
    return result;
  }
  const folders = fs
    .readdirSync(pluginsDir)
    .filter((f) => fs.statSync(Path.join(pluginsDir, f)).isDirectory())
    .sort();
  for (const folder of folders) {
    const file = Path.join(pluginsDir, folder, "plugin.json");
    if (!fs.existsSync(file)) {
      continue;
    }
    let data: unknown;
    try {
      data = JSON.parse(fs.readFileSync(file, "utf8"));
    } catch (e) {
      result.errors.push({ file, problems: [`Cannot read the file: ${e}`] });
      continue;
    }
    const { manifest, problems } = validatePluginManifest(data);
    if (manifest) {
      result.plugins.push({ folder, manifest });
    } else {
      result.errors.push({ file, problems });
    }
  }
  return result;
};

export interface InstalledPluginInfo extends InstalledPlugin {
  /** Does the plugin's gbsVersion range accept this version of the application? */
  compatible: boolean;
}

/**
 * What the plugin manager shows: the plugins of the project with, for each,
 * whether it is made for this version of the application. Broken plugin.json
 * files are returned in `errors`.
 */
export const listInstalledPlugins = (
  projectRoot: string,
  appVersion: string
): { plugins: InstalledPluginInfo[]; errors: PluginScanResult["errors"] } => {
  const { plugins, errors } = scanProjectPlugins(projectRoot);
  return {
    plugins: plugins.map((p) => ({
      ...p,
      compatible: isPluginCompatible(p.manifest, appVersion),
    })),
    errors,
  };
};
