/**
 * Plugin repository: a `repository.json` file listing plugins which can be
 * installed from the plugin manager. The official one is published with the
 * documentation (GitHub Pages), next to the plugins' zip files:
 *
 *   https://alekmaul.github.io/gbsnes-studio/plugins/repository.json
 *   https://alekmaul.github.io/gbsnes-studio/plugins/<id>-<version>.zip
 *
 * {
 *   "id": "core", "name": "...", "shortName": "...", "author": "...",
 *   "description": "...", "url": "...",
 *   "plugins": [
 *     { ...the plugin's own plugin.json fields...,
 *       "filename": "my-pack-1.0.0.zip",   (relative to repository.json)
 *       "sha256": "<hex of the zip>" }
 *   ]
 * }
 */
import crypto from "crypto";
import {
  validatePluginManifest,
  isPluginCompatible,
  PluginManifest,
} from "./pluginManifest";

export const OFFICIAL_REPOSITORY_URL =
  "https://alekmaul.github.io/gbsnes-studio/plugins/repository.json";

export interface RepositoryPlugin extends PluginManifest {
  /** the zip, relative to the repository.json it is listed in */
  filename: string;
  /** SHA-256 of the zip, as 64 hexadecimal digits */
  sha256: string;
  /** pictures to show in the manager, relative to repository.json */
  images?: string[];
}

export interface PluginRepository {
  id: string;
  name: string;
  shortName: string;
  author: string;
  description: string;
  url?: string;
  plugins: RepositoryPlugin[];
}

export interface RepositoryResult {
  repository: PluginRepository | null;
  problems: string[];
}

const isText = (v: unknown): v is string =>
  typeof v === "string" && v.trim() !== "";

// A zip name is a plain file name: no folders, so that a repository cannot
// point the downloader outside of its own folder.
const FILENAME_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._-]*\.zip$/;
const IMAGE_PATTERN = /^[A-Za-z0-9][A-Za-z0-9._/-]*\.(png|gif|jpg|jpeg)$/i;
const SHA256_PATTERN = /^[0-9a-f]{64}$/i;

export const validateRepository = (data: unknown): RepositoryResult => {
  const problems: string[] = [];
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    return {
      repository: null,
      problems: ["repository.json must be a JSON object"],
    };
  }
  const obj = data as Record<string, unknown>;
  for (const key of ["id", "name", "shortName", "author", "description"]) {
    if (!isText(obj[key])) {
      problems.push(`"${key}" is missing or is not a text`);
    }
  }
  if (obj.url !== undefined && typeof obj.url !== "string") {
    problems.push(`"url" must be a text`);
  }
  if (!Array.isArray(obj.plugins)) {
    problems.push(`"plugins" must be a list`);
    return { repository: null, problems };
  }

  const plugins: RepositoryPlugin[] = [];
  const seen = new Set<string>();
  obj.plugins.forEach((entry: unknown, index: number) => {
    const where = `plugins[${index}]`;
    const { manifest, problems: manifestProblems } = validatePluginManifest(
      entry
    );
    if (!manifest) {
      manifestProblems.forEach((p) => problems.push(`${where}: ${p}`));
      return;
    }
    const e = entry as Record<string, unknown>;
    let ok = true;
    if (typeof e.filename !== "string" || !FILENAME_PATTERN.test(e.filename)) {
      problems.push(`${where} (${manifest.id}): "filename" must be a .zip file name without folders`);
      ok = false;
    }
    if (typeof e.sha256 !== "string" || !SHA256_PATTERN.test(e.sha256)) {
      problems.push(`${where} (${manifest.id}): "sha256" must be 64 hexadecimal digits`);
      ok = false;
    }
    let images: string[] | undefined;
    if (e.images !== undefined) {
      if (
        Array.isArray(e.images) &&
        e.images.every((i) => typeof i === "string" && IMAGE_PATTERN.test(i) && i.indexOf("..") === -1)
      ) {
        images = e.images as string[];
      } else {
        problems.push(`${where} (${manifest.id}): "images" must be a list of picture file names`);
        ok = false;
      }
    }
    // a plugin is identified by its id: two versions of it would be ambiguous
    if (seen.has(manifest.id)) {
      problems.push(`${where}: the id "${manifest.id}" is listed twice`);
      ok = false;
    }
    seen.add(manifest.id);
    if (ok) {
      plugins.push({
        ...manifest,
        filename: e.filename as string,
        sha256: (e.sha256 as string).toLowerCase(),
        images,
      });
    }
  });

  if (problems.length > 0) {
    return { repository: null, problems };
  }
  return {
    repository: {
      id: obj.id as string,
      name: obj.name as string,
      shortName: obj.shortName as string,
      author: obj.author as string,
      description: obj.description as string,
      url: obj.url as string | undefined,
      plugins,
    },
    problems,
  };
};

/** Address of a file of the repository (a zip or a picture). */
export const repositoryFileUrl = (
  repositoryUrl: string,
  filename: string
): string => new URL(filename, repositoryUrl).toString();

export const sha256Hex = (data: Buffer | string): string =>
  crypto.createHash("sha256").update(data).digest("hex");

/** Does the downloaded zip match what the repository announced? */
export const checksumMatches = (data: Buffer, expected: string): boolean =>
  sha256Hex(data) === expected.toLowerCase();

/** The plugins of a repository which can run on this version of the app. */
export const compatiblePlugins = (
  repository: PluginRepository,
  appVersion: string
): RepositoryPlugin[] =>
  repository.plugins.filter((p) => isPluginCompatible(p, appVersion));
