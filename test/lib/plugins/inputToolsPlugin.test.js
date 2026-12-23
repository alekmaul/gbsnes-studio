import fs from "fs-extra";
import os from "os";
import Path from "path";
import ScriptBuilder from "../../../src/lib/compiler/scriptBuilder";
import { commandIndex } from "../../../src/lib/events/scriptCommands";
import { collectNativeCommands } from "../../../src/lib/plugins/nativeCommands";
import buildProject from "../../../src/lib/compiler/buildProject";
import { pvsneslibVendorDir } from "../../../src/consts";

const plugin = Path.join(__dirname, "../../../plugins-src/input-tools");
const NATIVE = ["plugin_store_buttons"];

const run = (file, input) => {
  const event = require(Path.join(plugin, "events", file));
  const output = [];
  const sb = new ScriptBuilder(output, {
    nativeCommands: NATIVE,
    variables: ["3", "5"],
  });
  event.compile(input, { ...sb, variables: ["3", "5"] });
  return output;
};

describe("the Input Tools plugin", () => {
  let root;
  beforeEach(() => {
    root = fs.mkdtempSync(Path.join(os.tmpdir(), "inputtools-"));
    fs.copySync(plugin, Path.join(root, "plugins/input-tools"));
  });
  afterEach(() => fs.removeSync(root));

  test("its function is collected", async () => {
    expect(await collectNativeCommands(root, "2.0.0")).toEqual(NATIVE);
  });

  test("Store Buttons In Variable sends the variable", () => {
    expect(run("eventPluginStoreButtons.js", { variable: "5" }).slice(0, 4)).toEqual([
      commandIndex("PLUGIN_CMD"),
      0,
      0,
      1,
    ]);
  });

  const maybe = fs.existsSync(pvsneslibVendorDir()) ? test : test.skip;
  maybe(
    "a project with the plugin builds a ROM",
    async () => {
      const dir = Path.join(__dirname, "../../projects/Test_Math");
      fs.copySync(dir, root);
      const gbs = fs.readdirSync(root).find((x) => x.endsWith(".gbsproj"));
      const p = JSON.parse(fs.readFileSync(Path.join(root, gbs), "utf8"));
      const out = fs.mkdtempSync(Path.join(os.tmpdir(), "inputtools-out-"));
      const warnings = [];
      try {
        await buildProject(p, {
          projectRoot: root,
          outputRoot: out,
          progress: () => {},
          warnings: (m) => warnings.push(m),
        });
        const table = fs.readFileSync(Path.join(out, "src/plugin_cmds.c"), "utf8");
        NATIVE.forEach((n) => expect(table).toMatch(n));
        expect(fs.statSync(Path.join(out, "build/rom/game.sfc")).size).toBeGreaterThan(0);
        expect(warnings.filter((w) => /plugin/i.test(w))).toEqual([]);
      } finally {
        fs.removeSync(out);
      }
    },
    120000
  );
});
