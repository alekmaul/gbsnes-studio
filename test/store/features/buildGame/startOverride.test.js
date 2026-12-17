import { withStartOverride } from "../../../../src/store/features/buildGame/startOverride";

const project = {
  name: "p",
  settings: { startSceneId: "a", startX: 1, startY: 2, other: true },
};

describe("withStartOverride", () => {
  test("changes the start scene and tile, nothing else", () => {
    const r = withStartOverride(project, { startSceneId: "b", startX: 7, startY: 9 });
    expect(r.settings).toEqual({ startSceneId: "b", startX: 7, startY: 9, other: true });
    expect(r.name).toBe("p");
  });
  test("does not modify the project it is given", () => {
    withStartOverride(project, { startSceneId: "b", startX: 7, startY: 9 });
    expect(project.settings.startSceneId).toBe("a");
  });
  test("without a scene the project is unchanged", () => {
    expect(withStartOverride(project, {})).toBe(project);
    expect(withStartOverride(project, { startX: 5 })).toBe(project);
  });
  test("a missing tile keeps the project's own", () => {
    expect(withStartOverride(project, { startSceneId: "b" }).settings).toEqual({
      startSceneId: "b", startX: 1, startY: 2, other: true,
    });
  });
});

describe("a Run From Here project compiles with the chosen start", () => {
  const fs = require("fs");
  const Path = require("path");
  const compileSnesData = require("../../../../src/lib/compiler/compileSnesData").default;
  const dir = Path.join(__dirname, "../../../projects/Test_Math");

  test("START_X / START_Y / start scene", async () => {
    const file = fs.readdirSync(dir).find((x) => x.endsWith(".gbsproj"));
    const p = JSON.parse(fs.readFileSync(Path.join(dir, file), "utf8"));
    const r = withStartOverride(p, {
      startSceneId: p.scenes[0].id,
      startX: 9,
      startY: 5,
    });
    const data = await compileSnesData(r, { projectRoot: dir, warnings: () => {} });
    expect(data.assetsH).toMatch(/#define START_X 9\b/);
    expect(data.assetsH).toMatch(/#define START_Y 5\b/);
    expect(p.settings.startX).not.toBe(9);
  });
});
