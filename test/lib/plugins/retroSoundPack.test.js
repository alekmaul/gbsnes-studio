import fs from "fs";
import Path from "path";
import { validatePluginManifest } from "../../../src/lib/plugins/pluginManifest";

const dir = Path.join(__dirname, "../../../plugins-src/retro-sound-pack");

describe("the Retro sound pack plugin", () => {
  test("its manifest is valid", () => {
    const manifest = JSON.parse(fs.readFileSync(Path.join(dir, "plugin.json"), "utf8"));
    expect(validatePluginManifest(manifest).manifest).not.toBeNull();
  });

  const files = fs
    .readdirSync(Path.join(dir, "assets/sounds"))
    .filter((f) => f.endsWith(".wav"));

  test("it has its eight effects", () => {
    expect(files.length).toBe(8);
  });

  files.forEach((f) => {
    // 16 bit mono PCM; once converted an effect must fit in 2 KB (3600 samples)
    test(`${f} is a mono PCM wav of at most 3600 samples`, () => {
      const b = fs.readFileSync(Path.join(dir, "assets/sounds", f));
      expect(b.toString("ascii", 0, 4)).toBe("RIFF");
      expect(b.toString("ascii", 8, 12)).toBe("WAVE");
      expect(b.readUInt16LE(20)).toBe(1); // PCM
      expect(b.readUInt16LE(22)).toBe(1); // mono
      const bits = b.readUInt16LE(34);
      const dataLength = b.readUInt32LE(40);
      expect(dataLength / (bits / 8)).toBeLessThanOrEqual(3600);
    });
  });
});
