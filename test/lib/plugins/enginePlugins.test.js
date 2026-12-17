import fs from "fs";
import os from "os";
import Path from "path";
import { createPatch } from "diff";
import {
  listEnginePlugins,
  applyEnginePlugins,
} from "../../../src/lib/plugins/enginePlugins";

let root;
let out;
const write = (rel, text) => {
  const f = Path.join(root, rel);
  fs.mkdirSync(Path.dirname(f), { recursive: true });
  fs.writeFileSync(f, text);
};
const plugin = (id, extra = {}) =>
  write(
    `plugins/${id}/plugin.json`,
    JSON.stringify({
      id,
      type: "enginePlugin",
      version: "1.0.0",
      gbsVersion: "^2.0.0",
      name: id,
      author: "me",
      description: "d",
      ...extra,
    })
  );
const run = (opts = {}) => {
  const warnings = [];
  return applyEnginePlugins({
    projectRoot: root,
    outputRoot: out,
    appVersion: "2.0.0",
    expectedEngineVersion: "2.0.0-e2",
    warnings: (m) => warnings.push(m),
    ...opts,
  }).then((entries) => ({ entries, warnings }));
};

beforeEach(() => {
  root = fs.mkdtempSync(Path.join(os.tmpdir(), "eng-p-"));
  out = fs.mkdtempSync(Path.join(os.tmpdir(), "eng-o-"));
  fs.mkdirSync(Path.join(out, "src"));
  fs.writeFileSync(Path.join(out, "src/scene.c"), "a\nb\nc\n");
});
afterEach(() => {
  fs.rmdirSync(root, { recursive: true });
  fs.rmdirSync(out, { recursive: true });
});

test("copies files, applies patches, ignores engine.json", async () => {
  plugin("p1");
  write("plugins/p1/engine/engine.json", '{"version":"2.0.0-e2"}');
  write("plugins/p1/engine/src/new.c", "int x;\n");
  write(
    "plugins/p1/engine/src/scene.c.patch",
    createPatch("src/scene.c", "a\nb\nc\n", "a\nB\nc\n")
  );
  const { warnings } = await run();
  expect(fs.readFileSync(Path.join(out, "src/new.c"), "utf8")).toBe("int x;\n");
  expect(fs.readFileSync(Path.join(out, "src/scene.c"), "utf8")).toBe("a\nB\nc\n");
  expect(fs.existsSync(Path.join(out, "engine.json"))).toBe(false);
  expect(fs.existsSync(Path.join(out, "src/scene.c.patch"))).toBe(false);
  expect(warnings).toEqual([]);
});

test("patch works on a file with Windows line ends", async () => {
  fs.writeFileSync(Path.join(out, "src/scene.c"), "a\r\nb\r\nc\r\n");
  plugin("p1");
  write("plugins/p1/engine/engine.json", '{"version":"2.0.0-e2"}');
  write(
    "plugins/p1/engine/src/scene.c.patch",
    createPatch("src/scene.c", "a\nb\nc\n", "a\nB\nc\n")
  );
  await run();
  expect(fs.readFileSync(Path.join(out, "src/scene.c"), "utf8")).toBe("a\r\nB\r\nc\r\n");
});

test("order, collisions and conflicting patches are reported", async () => {
  plugin("a", { order: 2 });
  plugin("b", { order: 1 });
  write("plugins/a/engine/src/x.c", "from a\n");
  write("plugins/b/engine/src/x.c", "from b\n");
  write(
    "plugins/b/engine/src/scene.c.patch",
    createPatch("src/scene.c", "zzz\n", "yyy\n")
  );
  const { entries, warnings } = await run();
  expect(entries.map((e) => e.id)).toEqual(["b", "a"]);
  expect(fs.readFileSync(Path.join(out, "src/x.c"), "utf8")).toBe("from a\n");
  expect(warnings.some((w) => /replaces src\/x.c/.test(w))).toBe(true);
  expect(warnings.some((w) => /could not patch src\/scene.c/.test(w))).toBe(true);
  expect(warnings.some((w) => /no engine\/engine.json/.test(w))).toBe(true);
});

test("an engine written for another engine version warns", async () => {
  plugin("p1");
  write("plugins/p1/engine/engine.json", '{"version":"1.0.0-e1"}');
  write("plugins/p1/engine/src/../../..x.patch", "x");
  const { warnings } = await run();
  expect(warnings.some((w) => /written for engine 1.0.0-e1/.test(w))).toBe(true);
});

test("incompatible plugins are skipped; plugins without engine ignored", async () => {
  plugin("old", { gbsVersion: "^9.0.0" });
  write("plugins/old/engine/src/y.c", "y\n");
  plugin("noengine");
  const { entries, warnings } = await run();
  expect(entries.map((e) => e.id)).toEqual(["old"]);
  expect(fs.existsSync(Path.join(out, "src/y.c"))).toBe(false);
  expect(warnings.some((w) => /another version/.test(w))).toBe(true);
  expect((await listEnginePlugins(root, "2.0.0")).length).toBe(1);
});

test("ejectBuild applies the engine plugins to the real engine", async () => {
  const ejectBuild = require("../../../src/lib/compiler/ejectBuild").default;
  plugin("p1");
  write("plugins/p1/engine/engine.json", '{"version":"2.0.0-e2"}');
  write("plugins/p1/engine/src/plugin_added.c", "int added;\n");
  const target = Path.join(out, "built");
  await ejectBuild({
    outputRoot: target,
    projectRoot: root,
    compiledData: { files: {} },
  });
  expect(fs.existsSync(Path.join(target, "src/game.c"))).toBe(true);
  expect(fs.readFileSync(Path.join(target, "src/plugin_added.c"), "utf8")).toBe("int added;\n");
});
