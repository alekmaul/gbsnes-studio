import fs from "fs";
import os from "os";
import Path from "path";
import {
  validateRepository,
  repositoryFileUrl,
  sha256Hex,
  checksumMatches,
  compatiblePlugins,
} from "../../../src/lib/plugins/pluginRepository";

const { buildRepository } = require("../../../tools/buildPluginRepository");

const sha = "a".repeat(64);
const entry = {
  id: "my-pack",
  type: "assetPack",
  version: "1.0.0",
  gbsVersion: "^2.0.0",
  name: "My pack",
  author: "Someone",
  description: "Sprites",
  filename: "my-pack-1.0.0.zip",
  sha256: sha,
};
const repo = (plugins) => ({
  id: "core",
  name: "Official",
  shortName: "Official",
  author: "alekmaul",
  description: "Plugins",
  plugins,
});

test("accepts a valid repository", () => {
  const { repository, problems } = validateRepository(repo([entry]));
  expect(problems).toEqual([]);
  expect(repository.plugins[0].id).toBe("my-pack");
});

test("an empty repository is valid", () => {
  expect(validateRepository(repo([])).repository.plugins).toEqual([]);
});

test("reports problems with the path of the entry", () => {
  const { repository, problems } = validateRepository(
    repo([entry, { ...entry, id: "second", sha256: "xyz", filename: "../a.zip" }])
  );
  expect(repository).toBeNull();
  const text = problems.join("\n");
  expect(text).toContain("plugins[1] (second)");
  expect(text).toContain('"sha256"');
  expect(text).toContain('"filename"');
});

test("a zip name cannot point outside the repository folder", () => {
  for (const filename of ["../a.zip", "sub/a.zip", "a.exe", "/a.zip", "C:\\a.zip"]) {
    expect(validateRepository(repo([{ ...entry, filename }])).repository).toBeNull();
  }
});

test("a plugin id is listed once", () => {
  expect(validateRepository(repo([entry, entry])).repository).toBeNull();
});

test("images must be picture files without ..", () => {
  expect(validateRepository(repo([{ ...entry, images: ["a.png"] }])).repository).not.toBeNull();
  expect(validateRepository(repo([{ ...entry, images: ["../a.png"] }])).repository).toBeNull();
  expect(validateRepository(repo([{ ...entry, images: ["a.exe"] }])).repository).toBeNull();
});

test("rejects things which are not a repository", () => {
  expect(validateRepository(null).repository).toBeNull();
  expect(validateRepository({ ...repo([]), plugins: "x" }).repository).toBeNull();
  expect(validateRepository({ ...repo([]), name: "" }).repository).toBeNull();
});

test("file addresses are relative to repository.json", () => {
  expect(
    repositoryFileUrl("https://example.com/gbsnes-studio/plugins/repository.json", "a-1.0.0.zip")
  ).toBe("https://example.com/gbsnes-studio/plugins/a-1.0.0.zip");
});

test("checksum", () => {
  const data = Buffer.from("hello");
  expect(sha256Hex(data)).toBe(
    "2cf24dba5fb0a30e26e83b2ac5b9e29e1b161e5c1fa7425e73043362938b9824"
  );
  expect(checksumMatches(data, sha256Hex(data).toUpperCase())).toBe(true);
  expect(checksumMatches(data, sha)).toBe(false);
});

test("compatiblePlugins keeps the plugins which fit the version", () => {
  const { repository } = validateRepository(
    repo([entry, { ...entry, id: "future", gbsVersion: "^3.0.0" }])
  );
  expect(compatiblePlugins(repository, "2.0.0").map((p) => p.id)).toEqual(["my-pack"]);
});

describe("buildRepository (tools/buildPluginRepository.js)", () => {
  let out;
  beforeEach(() => {
    out = fs.mkdtempSync(Path.join(os.tmpdir(), "gb2snes-repo-"));
  });
  afterEach(() => {
    fs.rmdirSync(out, { recursive: true });
  });

  test("the plugins of plugins-src give a valid repository whose zips match", () => {
    const srcDir = Path.join(__dirname, "../../../plugins-src");
    const built = buildRepository({ srcDir, outDir: out });
    const { repository, problems } = validateRepository(
      JSON.parse(fs.readFileSync(Path.join(out, "repository.json"), "utf8"))
    );
    expect(problems).toEqual([]);
    expect(repository.plugins.length).toBe(built.plugins.length);
    repository.plugins.forEach((p) => {
      const zip = fs.readFileSync(Path.join(out, p.filename));
      expect(checksumMatches(zip, p.sha256)).toBe(true);
    });
  });

  test("building twice gives the same checksums", () => {
    const srcDir = Path.join(__dirname, "../../../plugins-src");
    const a = buildRepository({ srcDir, outDir: out });
    const b = buildRepository({ srcDir, outDir: out });
    expect(b.plugins.map((p) => p.sha256)).toEqual(a.plugins.map((p) => p.sha256));
  });

  test("the published repository is up to date with plugins-src", () => {
    const srcDir = Path.join(__dirname, "../../../plugins-src");
    const built = buildRepository({ srcDir, outDir: out });
    const published = JSON.parse(
      fs.readFileSync(Path.join(__dirname, "../../../docs/plugins/repository.json"), "utf8")
    );
    // fails when a plugin changed and `yarn plugins:build` was not run
    expect(published).toEqual(built);
  });
});
