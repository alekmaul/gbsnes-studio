import fs from "fs";
import os from "os";
import Path from "path";
import {
  validatePluginManifest,
  isPluginCompatible,
  isGlobalPluginType,
  scanProjectPlugins,
} from "../../../src/lib/plugins/pluginManifest";

const valid = {
  id: "my-pack",
  type: "assetPack",
  version: "1.2.0",
  gbsVersion: "^2.0.0",
  name: "My pack",
  author: "Someone",
  description: "Some sprites",
};

test("accepts a complete plugin.json", () => {
  const { manifest, problems } = validatePluginManifest(valid);
  expect(problems).toEqual([]);
  expect(manifest.id).toBe("my-pack");
  expect(manifest.type).toBe("assetPack");
});

test("a plugin without a type is an asset pack", () => {
  const { type, ...noType } = valid;
  const { manifest } = validatePluginManifest(noType);
  expect(manifest.type).toBe("assetPack");
});

test("reports every missing field, not only the first", () => {
  const { manifest, problems } = validatePluginManifest({ id: "x" });
  expect(manifest).toBeNull();
  expect(problems.join("\n")).toContain('"version"');
  expect(problems.join("\n")).toContain('"gbsVersion"');
  expect(problems.join("\n")).toContain('"name"');
  expect(problems.join("\n")).toContain('"author"');
  expect(problems.join("\n")).toContain('"description"');
});

test("rejects an unknown type, a bad version and a bad id", () => {
  expect(validatePluginManifest({ ...valid, type: "magic" }).manifest).toBeNull();
  expect(validatePluginManifest({ ...valid, version: "one" }).manifest).toBeNull();
  expect(
    validatePluginManifest({ ...valid, gbsVersion: "not a range" }).manifest
  ).toBeNull();
  // an id ends up in a folder name: no path tricks
  expect(validatePluginManifest({ ...valid, id: "../evil" }).manifest).toBeNull();
  expect(validatePluginManifest({ ...valid, id: "a/b" }).manifest).toBeNull();
});

test("rejects things which are not an object", () => {
  expect(validatePluginManifest(null).manifest).toBeNull();
  expect(validatePluginManifest([]).manifest).toBeNull();
  expect(validatePluginManifest("text").manifest).toBeNull();
});

test("checks the optional fields", () => {
  expect(
    validatePluginManifest({ ...valid, preserveFiles: ["a.c", 2] }).manifest
  ).toBeNull();
  expect(validatePluginManifest({ ...valid, order: "1" }).manifest).toBeNull();
  expect(
    validatePluginManifest({ ...valid, preserveFiles: ["a.c"], order: 3 })
      .manifest
  ).not.toBeNull();
});

test("compatibility with the application version", () => {
  expect(isPluginCompatible({ gbsVersion: "^2.0.0" }, "2.0.0")).toBe(true);
  expect(isPluginCompatible({ gbsVersion: "^2.0.0" }, "2.3.1")).toBe(true);
  expect(isPluginCompatible({ gbsVersion: "^2.0.0" }, "3.0.0")).toBe(false);
  expect(isPluginCompatible({ gbsVersion: ">=2.1.0" }, "2.0.0")).toBe(false);
  expect(isPluginCompatible({ gbsVersion: "^2.0.0" }, "2.1.0-beta.1")).toBe(true);
});

test("themes, languages and templates are global plugins", () => {
  expect(isGlobalPluginType("theme")).toBe(true);
  expect(isGlobalPluginType("lang")).toBe(true);
  expect(isGlobalPluginType("template")).toBe(true);
  expect(isGlobalPluginType("assetPack")).toBe(false);
  expect(isGlobalPluginType("enginePlugin")).toBe(false);
});

describe("scanProjectPlugins", () => {
  let root;
  beforeEach(() => {
    root = fs.mkdtempSync(Path.join(os.tmpdir(), "gb2snes-plugins-"));
  });
  afterEach(() => {
    fs.rmdirSync(root, { recursive: true });
  });
  const write = (rel, text) => {
    const file = Path.join(root, "plugins", rel);
    fs.mkdirSync(Path.dirname(file), { recursive: true });
    fs.writeFileSync(file, text);
  };

  test("no plugins folder: nothing, no error", () => {
    expect(scanProjectPlugins(root)).toEqual({ plugins: [], errors: [] });
  });

  test("lists valid plugins, reports the broken ones, skips old-style ones", () => {
    write("b-pack/plugin.json", JSON.stringify({ ...valid, id: "b-pack" }));
    write("a-pack/plugin.json", JSON.stringify({ ...valid, id: "a-pack" }));
    write("broken/plugin.json", "{ not json");
    write("incomplete/plugin.json", JSON.stringify({ id: "x" }));
    write("old-style/events/eventOld.js", "module.exports = {};");

    const { plugins, errors } = scanProjectPlugins(root);
    expect(plugins.map((p) => p.folder)).toEqual(["a-pack", "b-pack"]);
    expect(errors.map((e) => Path.basename(Path.dirname(e.file))).sort()).toEqual(
      ["broken", "incomplete"]
    );
  });
});

describe("listInstalledPlugins", () => {
  const { listInstalledPlugins } = require("../../../src/lib/plugins/pluginManifest");
  test("marks the plugins which do not fit this version", () => {
    const root = fs.mkdtempSync(Path.join(os.tmpdir(), "gb2snes-list-"));
    const put = (folder, data) => {
      fs.mkdirSync(Path.join(root, "plugins", folder), { recursive: true });
      fs.writeFileSync(Path.join(root, "plugins", folder, "plugin.json"), JSON.stringify(data));
    };
    put("ok", { ...valid, id: "ok", gbsVersion: "^2.0.0" });
    put("future", { ...valid, id: "future", gbsVersion: "^3.0.0" });
    const { plugins, errors } = listInstalledPlugins(root, "2.0.0");
    expect(errors).toEqual([]);
    expect(plugins.map((p) => [p.folder, p.compatible])).toEqual([
      ["future", false],
      ["ok", true],
    ]);
    fs.rmdirSync(root, { recursive: true });
  });
});
