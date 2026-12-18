import fs from "fs";
import os from "os";
import Path from "path";
import AdmZip from "adm-zip";
import { installPluginFromZip } from "../../../src/lib/plugins/pluginInstaller";
import { sha256Hex } from "../../../src/lib/plugins/pluginRepository";
import {
  rootForPluginType,
  globalPluginsOfType,
} from "../../../src/lib/plugins/globalPlugins";
import { listThemePlugins, findThemePlugin } from "../../../src/lib/plugins/themePlugins";
import {
  listTemplatePlugins,
  templatePluginFolder,
} from "../../../src/lib/plugins/templatePlugins";
import { rowsFor } from "../../../src/lib/plugins/pluginManagerService";

let globalRoot;
let projectRoot;
beforeEach(() => {
  globalRoot = fs.mkdtempSync(Path.join(os.tmpdir(), "gp-global-"));
  projectRoot = fs.mkdtempSync(Path.join(os.tmpdir(), "gp-project-"));
});
afterEach(() => {
  fs.rmdirSync(globalRoot, { recursive: true });
  fs.rmdirSync(projectRoot, { recursive: true });
});

const install = (type, id, files, root = globalRoot) => {
  const m = {
    id,
    type,
    version: "1.0.0",
    gbsVersion: "^2.0.0",
    name: `Name ${id}`,
    author: "a",
    description: "d",
  };
  const zip = new AdmZip();
  zip.addFile("plugin.json", Buffer.from(JSON.stringify(m)));
  Object.keys(files).forEach((n) => zip.addFile(n, Buffer.from(files[n])));
  const buf = zip.toBuffer();
  installPluginFromZip({
    projectRoot: root,
    plugin: { ...m, filename: `${id}.zip`, sha256: sha256Hex(buf) },
    zip: buf,
    appVersion: "2.0.0",
  });
  return m;
};

test("global types go to the global root, the others to the project", () => {
  expect(rootForPluginType("theme", "P", "G")).toBe("G");
  expect(rootForPluginType("lang", "P", "G")).toBe("G");
  expect(rootForPluginType("template", "P", "G")).toBe("G");
  expect(rootForPluginType("assetPack", "P", "G")).toBe("P");
  expect(rootForPluginType("enginePlugin", "P", "G")).toBe("P");
});

test("a global plugin is listed by type", () => {
  install("theme", "t1", { "theme.json": "{}" });
  install("lang", "l1", { "lang.json": "{}" });
  expect(globalPluginsOfType(globalRoot, "theme").map((p) => p.manifest.id)).toEqual(["t1"]);
  expect(globalPluginsOfType(globalRoot, "lang").map((p) => p.manifest.id)).toEqual(["l1"]);
});

describe("theme plugins", () => {
  test("theme.json and theme.css are read", () => {
    install("theme", "green", {
      "theme.json": JSON.stringify({ name: "Green", type: "dark", colors: { highlight: "#0f0" } }),
      "theme.css": "body{}",
    });
    const [t] = listThemePlugins(globalRoot);
    expect(t.id).toBe("plugin:green");
    expect(t.type).toBe("dark");
    expect(t.colors).toEqual({ colors: { highlight: "#0f0" } });
    expect(t.css).toBe("body{}");
    expect(findThemePlugin(globalRoot, "plugin:green")).toBeDefined();
    expect(findThemePlugin(globalRoot, "dark")).toBeUndefined();
  });
  test("a broken theme.json is not listed", () => {
    install("theme", "bad", { "theme.json": "nope" });
    expect(listThemePlugins(globalRoot)).toEqual([]);
  });
});

describe("template plugins", () => {
  test("needs project.gbsproj", () => {
    install("template", "has", { "project.gbsproj": "{}" });
    install("template", "hasnot", { "readme.txt": "x" });
    const list = listTemplatePlugins(globalRoot);
    expect(list.map((t) => t.id)).toEqual(["plugin:has"]);
    expect(templatePluginFolder("plugin:has", globalRoot)).toBe(
      Path.join(globalRoot, "plugins", "has")
    );
    expect(templatePluginFolder("snesblank", globalRoot)).toBeNull();
    expect(() => templatePluginFolder("plugin:../x", globalRoot)).toThrow();
  });
});

test("the manager lists a global plugin as installed from the global root", () => {
  install("theme", "t1", { "theme.json": "{}" });
  const repo = {
    plugins: [
      {
        id: "t1", type: "theme", version: "1.0.0", gbsVersion: "^2.0.0", name: "n",
        author: "a", description: "d", filename: "t1.zip", sha256: "0".repeat(64),
      },
    ],
  };
  const rows = rowsFor(repo, projectRoot, "2.0.0", globalRoot);
  expect(rows[0].status).toBe("installed");
  // looking only in the project it would not be found
  expect(rowsFor(repo, projectRoot, "2.0.0")[0].status).toBe("available");
});
