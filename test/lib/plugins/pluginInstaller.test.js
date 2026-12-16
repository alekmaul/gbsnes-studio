import fs from "fs";
import os from "os";
import Path from "path";
import AdmZip from "adm-zip";
import {
  installPluginFromZip,
  removeInstalledPlugin,
  isSafeEntryName,
  isUpdateAvailable,
  PluginInstallError,
} from "../../../src/lib/plugins/pluginInstaller";
import { sha256Hex } from "../../../src/lib/plugins/pluginRepository";

const manifest = (over = {}) => ({
  id: "my-pack",
  type: "assetPack",
  version: "1.0.0",
  gbsVersion: "^2.0.0",
  name: "My pack",
  author: "Someone",
  description: "Sprites",
  ...over,
});

const makeZip = (m, files = { "assets/sounds/a.wav": "AAA" }, raw) => {
  const zip = new AdmZip();
  zip.addFile("plugin.json", Buffer.from(JSON.stringify(m)));
  Object.keys(files).forEach((n) => zip.addFile(n, Buffer.from(files[n])));
  const buf = zip.toBuffer();
  return raw ? raw(buf) : buf;
};
const entryFor = (m, buf, over = {}) => ({
  ...m,
  filename: `${m.id}-${m.version}.zip`,
  sha256: sha256Hex(buf),
  ...over,
});

let root;
beforeEach(() => {
  root = fs.mkdtempSync(Path.join(os.tmpdir(), "plug-inst-"));
});
afterEach(() => {
  fs.rmdirSync(root, { recursive: true });
});

const install = (m, buf, extra = {}) =>
  installPluginFromZip({
    projectRoot: root,
    plugin: entryFor(m, buf, extra.entry),
    zip: buf,
    appVersion: "2.0.0",
    ...extra.opts,
  });

describe("isSafeEntryName", () => {
  test("accepts relative paths", () => {
    expect(isSafeEntryName("plugin.json")).toBe(true);
    expect(isSafeEntryName("assets/sounds/a.wav")).toBe(true);
    expect(isSafeEntryName("assets/")).toBe(true);
  });
  test("refuses paths which leave the folder", () => {
    ["../x", "a/../../x", "/etc/x", "C:/x", "a\\b", "a/./b", "", "a\0b"].forEach(
      (n) => expect(isSafeEntryName(n)).toBe(false)
    );
  });
});

describe("installPluginFromZip", () => {
  test("installs a plugin", () => {
    const m = manifest();
    const r = install(m, makeZip(m));
    expect(r.previousVersion).toBeUndefined();
    expect(
      fs.readFileSync(Path.join(root, "plugins/my-pack/assets/sounds/a.wav"), "utf8")
    ).toBe("AAA");
    expect(fs.existsSync(Path.join(root, "plugins/my-pack/plugin.json"))).toBe(true);
    expect(fs.readdirSync(Path.join(root, "plugins"))).toEqual(["my-pack"]);
  });

  test("refuses a wrong checksum", () => {
    const m = manifest();
    expect(() =>
      install(m, makeZip(m), { entry: { sha256: "0".repeat(64) } })
    ).toThrow(/checksum/);
    expect(fs.existsSync(Path.join(root, "plugins/my-pack"))).toBe(false);
  });

  test("refuses an incompatible plugin unless allowed", () => {
    const m = manifest({ gbsVersion: "^9.0.0" });
    const buf = makeZip(m);
    expect(() => install(m, buf)).toThrow(PluginInstallError);
    install(m, buf, { opts: { allowIncompatible: true } });
    expect(fs.existsSync(Path.join(root, "plugins/my-pack/plugin.json"))).toBe(true);
  });

  test("refuses a zip whose plugin.json is not the announced plugin", () => {
    const m = manifest();
    const buf = makeZip(manifest({ version: "1.0.1" }));
    expect(() => install(m, buf)).toThrow(/not my-pack 1.0.0|holds/);
  });

  test("refuses a zip without plugin.json", () => {
    const zip = new AdmZip();
    zip.addFile("assets/a.wav", Buffer.from("x"));
    const buf = zip.toBuffer();
    expect(() => install(manifest(), buf)).toThrow(/plugin.json/);
  });

  test("refuses paths leaving the folder", () => {
    const m = manifest();
    const zip = new AdmZip();
    zip.addFile("plugin.json", Buffer.from(JSON.stringify(m)));
    zip.addFile("evil.txt", Buffer.from("x"));
    zip.getEntries()[1].entryName = "../evil.txt";
    const buf = zip.toBuffer();
    expect(() => install(m, buf)).toThrow(/unsafe/);
    expect(fs.existsSync(Path.join(root, "plugins/evil.txt"))).toBe(false);
    expect(fs.existsSync(Path.join(root, "evil.txt"))).toBe(false);
  });

  test("update replaces files and keeps preserveFiles", () => {
    const m1 = manifest({ preserveFiles: ["settings.json"] });
    install(m1, makeZip(m1, { "settings.json": "default", "old.txt": "old" }));
    fs.writeFileSync(Path.join(root, "plugins/my-pack/settings.json"), "mine");

    const m2 = manifest({ version: "1.1.0", preserveFiles: ["settings.json"] });
    const r = install(m2, makeZip(m2, { "settings.json": "default2", "new.txt": "n" }));
    expect(r.previousVersion).toBe("1.0.0");
    const f = Path.join(root, "plugins/my-pack");
    expect(fs.readFileSync(Path.join(f, "settings.json"), "utf8")).toBe("mine");
    expect(fs.existsSync(Path.join(f, "old.txt"))).toBe(false);
    expect(fs.existsSync(Path.join(f, "new.txt"))).toBe(true);
    expect(fs.readdirSync(Path.join(root, "plugins"))).toEqual(["my-pack"]);
  });

  test("a failed update leaves the installed plugin untouched", () => {
    const m1 = manifest();
    install(m1, makeZip(m1));
    const m2 = manifest({ version: "1.1.0" });
    const bad = makeZip(m2);
    expect(() => install(m2, bad, { entry: { sha256: "1".repeat(64) } })).toThrow();
    const written = JSON.parse(
      fs.readFileSync(Path.join(root, "plugins/my-pack/plugin.json"), "utf8")
    );
    expect(written.version).toBe("1.0.0");
  });
});

describe("removeInstalledPlugin", () => {
  test("removes an installed plugin", () => {
    const m = manifest();
    install(m, makeZip(m));
    removeInstalledPlugin(root, "my-pack");
    expect(fs.existsSync(Path.join(root, "plugins/my-pack"))).toBe(false);
  });
  test("refuses unknown ids, odd ids and folders without plugin.json", () => {
    expect(() => removeInstalledPlugin(root, "nope")).toThrow(PluginInstallError);
    expect(() => removeInstalledPlugin(root, "..")).toThrow(PluginInstallError);
    fs.mkdirSync(Path.join(root, "plugins/old-style"), { recursive: true });
    expect(() => removeInstalledPlugin(root, "old-style")).toThrow(/plugin.json/);
    expect(fs.existsSync(Path.join(root, "plugins/old-style"))).toBe(true);
  });
});

test("isUpdateAvailable", () => {
  expect(isUpdateAvailable("1.0.0", "1.0.1")).toBe(true);
  expect(isUpdateAvailable("1.0.0", "1.0.0")).toBe(false);
  expect(isUpdateAvailable("2.0.0", "1.9.0")).toBe(false);
  expect(isUpdateAvailable("bad", "1.0.0")).toBe(false);
});
