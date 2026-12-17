#!/usr/bin/env node
/**
 * Builds the official plugin repository.
 *
 *   plugins-src/<folder>/plugin.json (+ the plugin's files)
 *     -> docs/plugins/<id>-<version>.zip
 *     -> docs/plugins/repository.json
 *
 * docs/ is published to GitHub Pages, so the repository is served at
 * https://alekmaul.github.io/gbsnes-studio/plugins/repository.json
 *
 * Run: node tools/buildPluginRepository.js   (or: yarn plugins:build)
 *
 * The zips are reproducible (fixed dates, sorted files): rebuilding an
 * unchanged plugin gives the same SHA-256, so git shows no change.
 */
const fs = require("fs");
const path = require("path");
const crypto = require("crypto");
const AdmZip = require("adm-zip");

const REPOSITORY_INFO = {
  id: "core",
  name: "GB2SNES Studio",
  shortName: "Official",
  author: "alekmaul",
  description: "Plugins made for GB2SNES Studio",
  url: "https://github.com/alekmaul/gbsnes-studio"
};

// Local time on purpose: adm-zip writes the DOS date from the local-time fields,
// so a date built in UTC would give another zip in another time zone.
const FIXED_DATE = new Date(2026, 0, 1, 0, 0, 0);

const listFiles = (dir, base = dir) =>
  fs
    .readdirSync(dir)
    .sort()
    .reduce((files, name) => {
      const full = path.join(dir, name);
      if (fs.statSync(full).isDirectory()) {
        return files.concat(listFiles(full, base));
      }
      return files.concat(path.relative(base, full).split(path.sep).join("/"));
    }, []);

const zipPlugin = (pluginDir) => {
  const zip = new AdmZip();
  listFiles(pluginDir).forEach((rel) => {
    zip.addFile(rel, fs.readFileSync(path.join(pluginDir, rel)));
  });
  // Everything which could differ between machines is fixed: the date, the
  // "made by" field (adm-zip sets it from the operating system) and the
  // compression (stored, so no zlib version can change the bytes).
  zip.getEntries().forEach((entry) => {
    entry.header.time = FIXED_DATE;
    entry.header.made = 0x0314;
    entry.header.method = 0;
  });
  return zip.toBuffer();
};

const buildRepository = ({ srcDir, outDir }) => {
  fs.mkdirSync(outDir, { recursive: true });
  const plugins = [];
  fs.readdirSync(srcDir)
    .sort()
    .filter((f) => fs.statSync(path.join(srcDir, f)).isDirectory())
    .forEach((folder) => {
      const pluginDir = path.join(srcDir, folder);
      const manifestFile = path.join(pluginDir, "plugin.json");
      if (!fs.existsSync(manifestFile)) {
        throw new Error(`${folder}: plugin.json is missing`);
      }
      const manifest = JSON.parse(fs.readFileSync(manifestFile, "utf8"));
      const filename = `${manifest.id}-${manifest.version}.zip`;
      const data = zipPlugin(pluginDir);
      fs.writeFileSync(path.join(outDir, filename), data);
      plugins.push({
        ...manifest,
        filename,
        sha256: crypto.createHash("sha256").update(data).digest("hex")
      });
    });
  const repository = { ...REPOSITORY_INFO, plugins };
  fs.writeFileSync(
    path.join(outDir, "repository.json"),
    `${JSON.stringify(repository, null, 2)}\n`
  );
  return repository;
};

module.exports = { buildRepository };

if (require.main === module) {
  const root = path.join(__dirname, "..");
  const repository = buildRepository({
    srcDir: path.join(root, "plugins-src"),
    outDir: path.join(root, "docs", "plugins")
  });
  // eslint-disable-next-line no-console
  console.log(`${repository.plugins.length} plugin(s) in docs/plugins/`);
}
