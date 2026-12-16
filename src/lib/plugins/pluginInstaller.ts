/**
 * Installs, updates and removes a project's plugins from a zip file.
 *
 * A plugin lives in `<project>/plugins/<id>/`, with its `plugin.json` at the
 * root of the folder (and of the zip). Nothing here talks to the network: the
 * zip is given as a Buffer (see pluginDownload.ts), which keeps it testable.
 *
 * Safety (the zip comes from a repository, even a trusted one):
 *  - the SHA-256 announced by the repository must match;
 *  - no file may land outside of the plugin's folder (no "..", no absolute
 *    path, no drive letter, no backslash);
 *  - limits on the number and the size of the files (zip bombs);
 *  - the plugin.json inside the zip must be the one the repository announced;
 *  - the new version is unpacked beside the old one and swapped in, so a
 *    failure leaves the installed plugin as it was.
 */
import fs from "fs";
import Path from "path";
// eslint-disable-next-line @typescript-eslint/no-var-requires
const AdmZip = require("adm-zip");
// eslint-disable-next-line @typescript-eslint/no-var-requires
const semver = require("semver");
import { validatePluginManifest, isPluginCompatible } from "./pluginManifest";
import { RepositoryPlugin, checksumMatches } from "./pluginRepository";

export const MAX_ENTRIES = 5000;
export const MAX_UNPACKED_BYTES = 200 * 1024 * 1024;

export class PluginInstallError extends Error {
  constructor(message: string) {
    super(message);
    Object.setPrototypeOf(this, PluginInstallError.prototype);
    this.name = "PluginInstallError";
  }
}

/** Is this name, taken from a zip, a plain relative path made of safe parts? */
export const isSafeEntryName = (name: string): boolean => {
  if (name === "" || name.indexOf("\0") !== -1 || name.indexOf("\\") !== -1) {
    return false;
  }
  if (name.startsWith("/") || /^[A-Za-z]:/.test(name)) {
    return false;
  }
  return name
    .split("/")
    .every((part, i, parts) =>
      // a trailing "/" (folder) leaves one empty part at the end
      part === "" ? i === parts.length - 1 : part !== "." && part !== ".."
    );
};

const rmrf = (path: string) => {
  if (fs.existsSync(path)) {
    fs.rmdirSync(path, { recursive: true });
  }
};

const pluginsDirOf = (projectRoot: string) => Path.join(projectRoot, "plugins");

/** `plugins/<id>`, checked to be inside the project's plugins folder. */
export const pluginFolder = (projectRoot: string, id: string): string => {
  if (!/^[A-Za-z0-9][A-Za-z0-9._-]*$/.test(id)) {
    throw new PluginInstallError(`Invalid plugin id "${id}"`);
  }
  const pluginsDir = pluginsDirOf(projectRoot);
  const folder = Path.join(pluginsDir, id);
  if (Path.dirname(folder) !== pluginsDir) {
    throw new PluginInstallError(`Invalid plugin id "${id}"`);
  }
  return folder;
};

const matchesPreserved = (preserve: string[], relPath: string): boolean =>
  preserve.some((p) => relPath === p || relPath.startsWith(p.replace(/\/?$/, "/")));

export interface InstallOptions {
  projectRoot: string;
  /** the repository's entry for this plugin */
  plugin: RepositoryPlugin;
  zip: Buffer;
  appVersion: string;
  /**
   * Install even if the plugin is made for another version of the
   * application. The caller asks the user first.
   */
  allowIncompatible?: boolean;
}

export interface InstallResult {
  folder: string;
  /** the version which was installed before (an update), if any */
  previousVersion?: string;
  filesWritten: number;
}

/** Installs a plugin, or updates it when it is already there. */
export const installPluginFromZip = (options: InstallOptions): InstallResult => {
  const { projectRoot, plugin, zip, appVersion } = options;

  if (!checksumMatches(zip, plugin.sha256)) {
    throw new PluginInstallError(
      `The downloaded file of "${plugin.id}" is not the one the repository announced (checksum)`
    );
  }
  if (!options.allowIncompatible && !isPluginCompatible(plugin, appVersion)) {
    throw new PluginInstallError(
      `"${plugin.name}" is made for GB2SNES Studio ${plugin.gbsVersion}, this is ${appVersion}`
    );
  }

  let archive: any;
  try {
    archive = new AdmZip(zip);
  } catch (e) {
    throw new PluginInstallError(`"${plugin.id}" is not a valid zip file`);
  }
  const entries = archive.getEntries();
  if (entries.length > MAX_ENTRIES) {
    throw new PluginInstallError(`"${plugin.id}" has too many files`);
  }
  let total = 0;
  for (const entry of entries as any[]) {
    if (!isSafeEntryName(entry.entryName)) {
      throw new PluginInstallError(
        `"${plugin.id}" contains an unsafe path: ${JSON.stringify(entry.entryName)}`
      );
    }
    total += entry.header.size;
  }
  if (total > MAX_UNPACKED_BYTES) {
    throw new PluginInstallError(`"${plugin.id}" is too big once unpacked`);
  }

  // the plugin.json inside must be the announced plugin
  const manifestEntry = entries.find((e: any) => e.entryName === "plugin.json");
  if (!manifestEntry) {
    throw new PluginInstallError(`"${plugin.id}" has no plugin.json at its root`);
  }
  let inner: unknown;
  try {
    inner = JSON.parse(manifestEntry.getData().toString("utf8"));
  } catch (e) {
    throw new PluginInstallError(`The plugin.json of "${plugin.id}" cannot be read`);
  }
  const { manifest, problems } = validatePluginManifest(inner);
  if (!manifest) {
    throw new PluginInstallError(
      `The plugin.json of "${plugin.id}" is invalid: ${problems.join("; ")}`
    );
  }
  if (manifest.id !== plugin.id || manifest.version !== plugin.version) {
    throw new PluginInstallError(
      `The zip holds ${manifest.id} ${manifest.version}, not ${plugin.id} ${plugin.version}`
    );
  }

  const folder = pluginFolder(projectRoot, plugin.id);
  const pluginsDir = pluginsDirOf(projectRoot);
  const staging = Path.join(pluginsDir, `.installing-${plugin.id}`);
  const backup = Path.join(pluginsDir, `.replaced-${plugin.id}`);

  let previousVersion: string | undefined;
  const oldManifestFile = Path.join(folder, "plugin.json");
  if (fs.existsSync(oldManifestFile)) {
    try {
      previousVersion = JSON.parse(fs.readFileSync(oldManifestFile, "utf8")).version;
    } catch (e) {
      previousVersion = undefined;
    }
  }

  fs.mkdirSync(pluginsDir, { recursive: true });
  rmrf(staging);
  rmrf(backup);
  fs.mkdirSync(staging, { recursive: true });
  try {
    let filesWritten = 0;
    for (const entry of entries as any[]) {
      if (entry.isDirectory) {
        continue;
      }
      const target = Path.join(staging, entry.entryName);
      // belt and braces on top of isSafeEntryName
      if (Path.relative(staging, target).startsWith("..")) {
        throw new PluginInstallError(`Unsafe path in "${plugin.id}"`);
      }
      fs.mkdirSync(Path.dirname(target), { recursive: true });
      fs.writeFileSync(target, entry.getData());
      filesWritten++;
    }

    // An update keeps the files the plugin lists in `preserveFiles` (the user
    // edited them), instead of the new version's copy.
    const preserve = plugin.preserveFiles || [];
    if (preserve.length > 0 && fs.existsSync(folder)) {
      const keep = (dir: string, rel: string) => {
        for (const name of fs.readdirSync(dir)) {
          const full = Path.join(dir, name);
          const relPath = rel ? `${rel}/${name}` : name;
          if (fs.statSync(full).isDirectory()) {
            keep(full, relPath);
          } else if (matchesPreserved(preserve, relPath)) {
            const dest = Path.join(staging, relPath);
            fs.mkdirSync(Path.dirname(dest), { recursive: true });
            fs.copyFileSync(full, dest);
          }
        }
      };
      keep(folder, "");
    }

    // swap: old -> backup, staging -> folder; undo if the second step fails
    const hadOld = fs.existsSync(folder);
    if (hadOld) {
      fs.renameSync(folder, backup);
    }
    try {
      fs.renameSync(staging, folder);
    } catch (e) {
      if (hadOld) {
        fs.renameSync(backup, folder);
      }
      throw e;
    }
    rmrf(backup);
    return { folder, previousVersion, filesWritten };
  } catch (e) {
    rmrf(staging);
    throw e;
  }
};

/**
 * Removes an installed plugin. Refuses to delete a folder which is not a
 * plugin (no plugin.json), so that a wrong id cannot wipe other files.
 */
export const removeInstalledPlugin = (projectRoot: string, id: string): void => {
  const folder = pluginFolder(projectRoot, id);
  if (!fs.existsSync(folder)) {
    throw new PluginInstallError(`Plugin "${id}" is not installed`);
  }
  if (!fs.existsSync(Path.join(folder, "plugin.json"))) {
    throw new PluginInstallError(
      `"plugins/${id}" has no plugin.json: it is not removed from here`
    );
  }
  rmrf(folder);
};

/** Is `candidate` a newer version than `installed`? */
export const isUpdateAvailable = (installed: string, candidate: string): boolean =>
  semver.valid(installed) !== null &&
  semver.valid(candidate) !== null &&
  semver.gt(candidate, installed);
