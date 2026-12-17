import fs from "fs-extra";
import os from "os";
import Path from "path";
import ScriptBuilder from "../../../src/lib/compiler/scriptBuilder";
import { commandIndex } from "../../../src/lib/events/scriptCommands";
import {
  collectNativeCommands,
  generatePluginCmdsSource,
} from "../../../src/lib/plugins/nativeCommands";
import { validatePluginManifest } from "../../../src/lib/plugins/pluginManifest";
import buildProject from "../../../src/lib/compiler/buildProject";
import { pvsneslibVendorDir } from "../../../src/consts";

const examplePlugin = Path.join(__dirname, "../../../plugins-src/example-native-event");
const base = {
  type: "enginePlugin",
  version: "1.0.0",
  gbsVersion: "^2.0.0",
  name: "n",
  author: "a",
  description: "d",
};

describe("nativeCommands in plugin.json", () => {
  test("must be C identifiers", () => {
    expect(
      validatePluginManifest({ ...base, id: "p", nativeCommands: ["ok_1"] }).manifest
    ).not.toBeNull();
    ["bad-name", "1x", "a b", 3].forEach((n) => {
      const r = validatePluginManifest({ ...base, id: "p", nativeCommands: [n] });
      expect(r.manifest).toBeNull();
      expect(r.problems.join()).toMatch(/nativeCommands/);
    });
  });
});

describe("_callNative", () => {
  const call = (nativeCommands, ...args) => {
    const output = [];
    const warnings = [];
    const sb = new ScriptBuilder(output, {
      nativeCommands,
      warnings: (m) => warnings.push(m),
    });
    sb._callNative(...args);
    return { output, warnings };
  };

  test("PLUGIN_CMD, the function's number, 8 argument bytes", () => {
    const { output } = call(["a", "b"], "b", 1, 2);
    expect(output).toEqual([commandIndex("PLUGIN_CMD"), 1, 1, 2, 0, 0, 0, 0, 0, 0]);
  });
  test("an unknown function is skipped with a warning", () => {
    const { output, warnings } = call(["a"], "nope");
    expect(output).toEqual([]);
    expect(warnings[0]).toMatch(/not declared/);
  });
  test("more than 8 bytes is refused", () => {
    expect(() => call(["a"], "a", 1, 2, 3, 4, 5, 6, 7, 8, 9)).toThrow(/8 bytes/);
  });
});

test("generated plugin_cmds.c", () => {
  expect(generatePluginCmdsSource([])).toMatch(/plugin_cmd_count = 0;/);
  const c = generatePluginCmdsSource(["f1", "f2"]);
  expect(c).toMatch(/extern void f1\(void\);/);
  expect(c).toMatch(/plugin_cmd_count = 2;/);
  expect(c).toMatch(/plugin_cmds\[2\] = \{f1, f2\};/);
});

describe("the example plugin", () => {
  let root;
  beforeEach(() => {
    root = fs.mkdtempSync(Path.join(os.tmpdir(), "native-"));
    fs.copySync(examplePlugin, Path.join(root, "plugins/example-native-event"));
  });
  afterEach(() => fs.removeSync(root));

  test("its manifest is valid and its function is collected", async () => {
    expect(await collectNativeCommands(root, "2.0.0")).toEqual(["plugin_frame_counter"]);
    expect(await collectNativeCommands(root, "9.0.0")).toEqual([]);
  });

  test("its event compiles to a call of the function", () => {
    const event = require(Path.join(examplePlugin, "events/eventPluginFrameCounter.js"));
    const output = [];
    const sb = new ScriptBuilder(output, {
      nativeCommands: ["plugin_frame_counter"],
      variables: ["5"],
    });
    event.compile({ variable: "5" }, { ...sb, variables: ["5"] });
    expect(output.slice(0, 2)).toEqual([commandIndex("PLUGIN_CMD"), 0]);
    expect(output.slice(2, 4)).toEqual([0, 0]); // variable 5 is the first used: index 0
  });

  const maybe = fs.existsSync(pvsneslibVendorDir()) ? test : test.skip;
  maybe(
    "a project with the plugin builds a ROM",
    async () => {
      const dir = Path.join(__dirname, "../../projects/Test_Math");
      fs.copySync(dir, root);
      const gbs = fs.readdirSync(root).find((x) => x.endsWith(".gbsproj"));
      const p = JSON.parse(fs.readFileSync(Path.join(root, gbs), "utf8"));
      const out = fs.mkdtempSync(Path.join(os.tmpdir(), "native-out-"));
      const warnings = [];
      try {
        await buildProject(p, {
          projectRoot: root,
          outputRoot: out,
          progress: () => {},
          warnings: (m) => warnings.push(m),
        });
        const table = fs.readFileSync(Path.join(out, "src/plugin_cmds.c"), "utf8");
        expect(table).toMatch(/plugin_frame_counter/);
        expect(fs.statSync(Path.join(out, "build/rom/game.sfc")).size).toBeGreaterThan(0);
        expect(warnings.filter((w) => /plugin/i.test(w))).toEqual([]);
      } finally {
        fs.removeSync(out);
      }
    },
    300000
  );
});
