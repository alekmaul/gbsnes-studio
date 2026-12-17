/**
 * Engine plugins: a plugin can change the C engine of the games it is used in.
 *
 *   plugins/<id>/engine/            copied over the ejected engine tree
 *     src/foo.c                     a new file, or one replacing the engine's
 *     src/scene.c.patch             a unified diff applied to src/scene.c
 *     engine.json                   { "version": "2.0.0-e2" } the engine the
 *                                   plugin was written for (warns if different)
 *
 * Order: the core engine, then the project's own `assets/engine`, then the
 * engine plugins sorted by their `order` (default 0) and id, each one's files
 * first, all the patches at the end. Nothing leaves the engine tree.
 * Only trusted plugins should be installed: this is C code, built into the ROM.
 */
import fs from "fs-extra";
import Path from "path";
import { listInstalledPlugins } from "./pluginManifest";

// eslint-disable-next-line @typescript-eslint/no-var-requires
const { applyPatch } = require("diff");

export interface EnginePluginEntry {
  id: string;
  folder: string;
  enginePath: string;
  order: number;
  compatible: boolean;
}

export const isPatchFile = (name: string): boolean => name.endsWith(".patch");
export const isEngineManifestFile = (name: string): boolean =>
  name === "engine.json";

const toPosix = (p: string) => p.split(Path.sep).join("/");

const isInside = (child: string, parent: string): boolean => {
  const rel = Path.relative(parent, child);
  return rel !== "" && !rel.startsWith("..") && !Path.isAbsolute(rel);
};

/** All the files under `dir`, as posix paths relative to it. */
const walk = async (dir: string, rel = ""): Promise<string[]> => {
  const out: string[] = [];
  for (const name of await fs.readdir(Path.join(dir, rel))) {
    const relPath = rel ? `${rel}/${name}` : name;
    const stat = await fs.lstat(Path.join(dir, relPath));
    if (stat.isDirectory()) {
      out.push(...(await walk(dir, relPath)));
    } else if (stat.isFile()) {
      out.push(relPath);
    }
  }
  return out;
};

/** The valid plugins of a project which have an `engine` folder, in build order. */
export const listEnginePlugins = async (
  projectRoot: string,
  appVersion?: string
): Promise<EnginePluginEntry[]> => {
  const { plugins } = listInstalledPlugins(projectRoot, appVersion || "0.0.0");
  const list: EnginePluginEntry[] = [];
  for (const p of plugins) {
    const enginePath = Path.join(projectRoot, "plugins", p.folder, "engine");
    if (
      (await fs.pathExists(enginePath)) &&
      (await fs.lstat(enginePath)).isDirectory()
    ) {
      list.push({
        id: p.manifest.id,
        folder: p.folder,
        enginePath,
        order: p.manifest.order || 0,
        compatible: appVersion === undefined || p.compatible,
      });
    }
  }
  list.sort((a, b) => a.order - b.order || (a.id < b.id ? -1 : 1));
  return list;
};

export interface ApplyEnginePluginsOptions {
  projectRoot: string;
  outputRoot: string;
  /** when given, plugins made for another version are skipped */
  appVersion?: string;
  expectedEngineVersion: string;
  progress?: (msg: string) => void;
  warnings?: (msg: string) => void;
}

/** Copies the engine plugins' files into the ejected engine and applies their patches. */
export const applyEnginePlugins = async ({
  projectRoot,
  outputRoot,
  appVersion,
  expectedEngineVersion,
  progress = () => {},
  warnings = () => {},
}: ApplyEnginePluginsOptions): Promise<EnginePluginEntry[]> => {
  const entries = await listEnginePlugins(projectRoot, appVersion);
  const writtenBy = new Map<string, string>();
  const patches: { abs: string; rel: string; pluginId: string }[] = [];

  for (const entry of entries) {
    if (!entry.compatible) {
      warnings(
        `Engine plugin "${entry.id}" is made for another version of the application: its engine files are not used.`
      );
      continue;
    }
    progress(`Engine plugin: ${entry.id}`);

    const metaPath = Path.join(entry.enginePath, "engine.json");
    let pluginEngineVersion: string | undefined;
    try {
      pluginEngineVersion = (await fs.readJSON(metaPath)).version;
    } catch (e) {
      pluginEngineVersion = undefined;
    }
    if (!pluginEngineVersion) {
      warnings(
        `Engine plugin "${entry.id}" has no engine/engine.json: it does not say which engine it was written for (this one is ${expectedEngineVersion}).`
      );
    } else if (pluginEngineVersion !== expectedEngineVersion) {
      warnings(
        `Engine plugin "${entry.id}" was written for engine ${pluginEngineVersion}, this one is ${expectedEngineVersion}: it may not build.`
      );
    }

    for (const rel of await walk(entry.enginePath)) {
      const name = Path.posix.basename(rel);
      if (isEngineManifestFile(rel)) {
        continue;
      }
      if (isPatchFile(name)) {
        patches.push({
          abs: Path.join(entry.enginePath, rel),
          rel,
          pluginId: entry.id,
        });
        continue;
      }
      const target = Path.join(outputRoot, rel);
      if (!isInside(target, outputRoot)) {
        warnings(`Engine plugin "${entry.id}": ${rel} is outside the engine, ignored.`);
        continue;
      }
      const previous = writtenBy.get(rel);
      if (previous !== undefined) {
        warnings(
          `Engine plugin "${entry.id}" replaces ${rel}, already written by "${previous}".`
        );
      }
      writtenBy.set(rel, entry.id);
      await fs.ensureDir(Path.dirname(target));
      await fs.copyFile(Path.join(entry.enginePath, rel), target);
    }
  }

  for (const patch of patches) {
    const targetRel = toPosix(patch.rel).replace(/\.patch$/, "");
    const target = Path.join(outputRoot, targetRel);
    if (!isInside(target, outputRoot)) {
      warnings(`Engine plugin "${patch.pluginId}": patch ${patch.rel} is outside the engine, ignored.`);
      continue;
    }
    try {
      const source = await fs.readFile(target, "utf8");
      const diff = await fs.readFile(patch.abs, "utf8");
      // the engine files may have Windows line ends, the patch Unix ones
      const crlf = source.indexOf("\r\n") !== -1;
      const result = applyPatch(
        crlf ? source.replace(/\r\n/g, "\n") : source,
        diff.replace(/\r\n/g, "\n")
      );
      if (result === false) {
        throw new Error("the patch does not apply");
      }
      await fs.writeFile(target, crlf ? result.replace(/\n/g, "\r\n") : result, "utf8");
    } catch (e) {
      warnings(
        `Engine plugin "${patch.pluginId}": could not patch ${targetRel} (${(e as Error).message}).`
      );
    }
  }

  return entries;
};
