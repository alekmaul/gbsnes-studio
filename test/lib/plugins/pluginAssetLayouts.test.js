import fs from "fs";
import os from "os";
import Path from "path";
import loadAllSfxData from "../../../src/lib/project/loadSfxData";
import { assetFilename } from "../../../src/lib/helpers/gbstudio";

// The asset loaders find a plugin's files in the older layout
// (plugins/<plugin>/sounds) and in the GB Studio 4 one
// (plugins/<plugin>/assets/sounds), and assetFilename() gives the real file back.
describe("plugin asset layouts", () => {
  let root;
  beforeEach(() => {
    root = fs.mkdtempSync(Path.join(os.tmpdir(), "gb2snes-assets-"));
  });
  afterEach(() => {
    fs.rmdirSync(root, { recursive: true });
  });
  const touch = rel => {
    const file = Path.join(root, rel);
    fs.mkdirSync(Path.dirname(file), { recursive: true });
    fs.writeFileSync(file, "x");
  };

  test("finds project, old-layout and assets-layout sounds", async () => {
    touch("assets/sounds/own.wav");
    touch("plugins/old-pack/sounds/old.wav");
    touch("plugins/new-pack/assets/sounds/sub/new.wav");

    const sounds = await loadAllSfxData(root);
    const byName = {};
    sounds.forEach(s => {
      byName[s.name.replace(/\\/g, "/")] = s;
    });

    expect(Object.keys(byName).sort()).toEqual(["old", "own", "sub/new"]);
    expect(byName.own.plugin).toBeUndefined();
    expect(byName.old.plugin).toBe("old-pack");
    expect(byName["sub/new"].plugin).toBe("new-pack/assets");

    // every sound maps back to a file which exists
    sounds.forEach(s => {
      expect(fs.existsSync(assetFilename(root, "sounds", s))).toBe(true);
    });
  });
});
