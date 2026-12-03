import fs from "fs-extra";
import Path from "path";
import dedupeEntityIds from "../../../src/lib/project/dedupeEntityIds";

const templates = Path.join(__dirname, "../../../appData/templates");

const hide = (actorId) => ({
  command: "EVENT_ACTOR_HIDE",
  args: { actorId },
});

const scene = (id, actorIds, script = []) => ({
  id,
  script,
  actors: actorIds.map((actorId) => ({ id: actorId, script: [] })),
  triggers: [],
});

test("Should leave scenes with unique ids as they are", () => {
  const scenes = [scene("s1", ["a", "b"]), scene("s2", ["c"])];
  expect(dedupeEntityIds(scenes)).toEqual(scenes);
});

test("Should give an actor with another scene's id a new one, which its scene's scripts follow", () => {
  const [first, second] = dedupeEntityIds([
    scene("s1", ["a"], [hide("a")]),
    scene(
      "s2",
      ["a", "b"],
      [{ command: "EVENT_GROUP", args: {}, children: { true: [hide("a")] } }]
    ),
  ]);
  const id = second.actors[0].id;
  expect(id).not.toEqual("a");
  expect(first.actors[0].id).toEqual("a");
  expect(first.script[0].args.actorId).toEqual("a");
  expect(second.actors[1].id).toEqual("b");
  expect(second.script[0].children.true[0].args.actorId).toEqual(id);
});

test("Should keep the scripts on the first of two actors of one scene", () => {
  const [only] = dedupeEntityIds([scene("s1", ["a", "a"], [hide("a")])]);
  expect(only.actors[0].id).toEqual("a");
  expect(only.actors[1].id).not.toEqual("a");
  expect(only.script[0].args.actorId).toEqual("a");
});

test.each(["snesblank", "sneshtml", "snesgbs2"])(
  "The %s template gives every actor and trigger its own id",
  (template) => {
    const project = fs.readJsonSync(
      Path.join(templates, template, "project.gbsproj")
    );
    const ids = [];
    (project.scenes || []).forEach((s) => {
      s.actors.concat(s.triggers).forEach((entity) => ids.push(entity.id));
    });
    expect(ids.length - new Set(ids).size).toEqual(0);
  }
);
