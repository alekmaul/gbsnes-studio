import fs from "fs-extra";
import os from "os";
import Path from "path";
import ScriptBuilder from "../../../src/lib/compiler/scriptBuilder";
import { commandIndex } from "../../../src/lib/events/scriptCommands";
import { collectNativeCommands } from "../../../src/lib/plugins/nativeCommands";
import buildProject from "../../../src/lib/compiler/buildProject";
import { pvsneslibVendorDir } from "../../../src/consts";

const plugin = Path.join(__dirname, "../../../plugins-src/actor-tools");
const NATIVE = ["plugin_set_collision_group", "plugin_get_actor_position"];

const run = (file, input) => {
  const event = require(Path.join(plugin, "events", file));
  const output = [];
  const sb = new ScriptBuilder(output, {
    nativeCommands: NATIVE,
    variables: ["3", "5"],
    entity: { id: "self" },
    scene: { actors: [{ id: "self" }] },
  });
  event.compile(input, { ...sb, actorSetActive: sb.actorSetActive, variables: ["3", "5"] });
  return output;
};

describe("the Actor Tools plugin", () => {
  let root;
  beforeEach(() => {
    root = fs.mkdtempSync(Path.join(os.tmpdir(), "actortools-"));
    fs.copySync(plugin, Path.join(root, "plugins/actor-tools"));
  });
  afterEach(() => fs.removeSync(root));

  test("its two functions are collected", async () => {
    expect(await collectNativeCommands(root, "2.0.0")).toEqual(NATIVE);
  });

  test("Set Actor Collision Group selects the actor, then sends the mask", () => {
    const out = run("eventPluginSetCollisionGroup.js", { actorId: "$self$", group: "2" });
    expect(out[0]).toBe(commandIndex("ACTOR_SET_ACTIVE"));
    expect(out[2]).toBe(commandIndex("PLUGIN_CMD"));
    expect(out[3]).toBe(0); // function 0
    expect(out[4]).toBe(4); // group 2
  });

  test("a group None sends 0, Player sends 1", () => {
    expect(run("eventPluginSetCollisionGroup.js", { actorId: "$self$", group: "" })[4]).toBe(0);
    expect(run("eventPluginSetCollisionGroup.js", { actorId: "$self$", group: "player" })[4]).toBe(1);
  });

  test("Get Actor Position sends the two variables", () => {
    const out = run("eventPluginGetActorPosition.js", { actorId: "$self$", x: "3", y: "5" });
    expect(out[2]).toBe(commandIndex("PLUGIN_CMD"));
    expect(out.slice(3, 8)).toEqual([1, 0, 0, 0, 1]);
  });

  const maybe = fs.existsSync(pvsneslibVendorDir()) ? test : test.skip;
  maybe(
    "a project with the plugin builds a ROM",
    async () => {
      const dir = Path.join(__dirname, "../../projects/Test_Math");
      fs.copySync(dir, root);
      const gbs = fs.readdirSync(root).find((x) => x.endsWith(".gbsproj"));
      const p = JSON.parse(fs.readFileSync(Path.join(root, gbs), "utf8"));
      const out = fs.mkdtempSync(Path.join(os.tmpdir(), "actortools-out-"));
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
