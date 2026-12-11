// A background of more than 16 colours is split in up to 6 palettes, each tile
// using one of them (snesgfx.js splitPalettes).
import fs from "fs";
import Path from "path";
import os from "os";
import { PNG } from "pngjs";
import {
  imageToBGData,
  decodeBGData,
  BG_PAL_SLOTS
} from "../../../src/lib/compiler/snesgfx";
import {
  buildMapEngineBackground,
  decodeMapEngineBackground
} from "../../../src/lib/compiler/snesMapEngine";

const tmpDir = fs.mkdtempSync(Path.join(os.tmpdir(), "snes-gfx-pal-test-"));

// `groups` bands of 4 tiles; band g has its own `perBand` colours (plus a black
// colour 0 shared by all) spread over the pixels of its tiles.
const writeBands = (name, groups, perBand) => {
  const size = 8;
  const png = new PNG({ width: 4 * size, height: groups * size });
  for (let g = 0; g < groups; g++) {
    for (let y = 0; y < size; y++) {
      for (let x = 0; x < 4 * size; x++) {
        const idx = (png.width * (g * size + y) + x) << 2;
        // the first pixel of the image is black (colour 0)
        const n = (y * 4 * size + x) % (perBand + 1);
        let r = 0;
        let gr = 0;
        let b = 0;
        if (n > 0) {
          r = 16 * g + 8;
          gr = 12 * n + 4;
          b = 200 - 8 * n;
        }
        png.data[idx] = r;
        png.data[idx + 1] = gr;
        png.data[idx + 2] = b;
        png.data[idx + 3] = 255;
      }
    }
  }
  const file = Path.join(tmpDir, `${name}.png`);
  fs.writeFileSync(file, PNG.sync.write(png));
  return file;
};

const rgbOfWord = w => [(w & 31) << 3, ((w >> 5) & 31) << 3, ((w >> 10) & 31) << 3];

// the colour each pixel ends up with, through the palette of its tile
const decodeColours = conv => {
  const idx = decodeBGData(conv);
  const out = [];
  for (let y = 0; y < idx.length; y++) {
    const row = [];
    for (let x = 0; x < idx[y].length; x++) {
      const e = conv.tilemap[Math.floor(y / 8) * conv.tileW + Math.floor(x / 8)];
      const slot = (e >> 10) & 7;
      const region = BG_PAL_SLOTS.indexOf(slot);
      row.push(rgbOfWord(conv.palette[region * 16 + idx[y][x]]));
    }
    out.push(row);
  }
  return out;
};

describe("background with more than 16 colours", () => {
  test("one palette when it fits in 16 colours, as before", async () => {
    const conv = await imageToBGData(writeBands("one", 1, 10));
    expect(conv.paletteCount).toBe(1);
    expect(conv.paletteBytes.length).toBe(11 * 2);
    expect(conv.tilePalettes.every(p => p === 0)).toBe(true);
  });

  test("splits in several palettes, every colour kept", async () => {
    const file = writeBands("three", 3, 12);
    const conv = await imageToBGData(file);
    expect(conv.warnings).toEqual([]);
    expect(conv.paletteCount).toBe(3);
    // 16 colours of 4 bytes... 32 bytes per palette
    expect(conv.paletteBytes.length).toBe(3 * 32);
    // colour 0 is the same in every palette
    for (let n = 1; n < 3; n++) {
      expect(conv.palette[n * 16]).toBe(conv.palette[0]);
    }
    // tiles use the hardware palette numbers, slot 1 is never used
    const used = new Set(conv.tilePalettes);
    used.forEach(p => expect(BG_PAL_SLOTS).toContain(p));
    expect(used.has(1)).toBe(false);

    // each pixel shows its own colour (the 5 bit value of it)
    const png = PNG.sync.read(fs.readFileSync(file));
    const colours = decodeColours(conv);
    for (let y = 0; y < png.height; y++) {
      for (let x = 0; x < png.width; x++) {
        const i = (png.width * y + x) << 2;
        const want = [png.data[i] & 0xf8, png.data[i + 1] & 0xf8, png.data[i + 2] & 0xf8];
        expect(colours[y][x]).toEqual(want);
      }
    }
  });

  test("the map engine definitions carry the palette of each tile", async () => {
    const conv = await imageToBGData(writeBands("map", 3, 12));
    const built = buildMapEngineBackground(conv);
    const back = decodeMapEngineBackground(built);
    expect(back.tilemap).toEqual(conv.tilemap);
  });

  test("warns when 6 palettes are not enough", async () => {
    const conv = await imageToBGData(writeBands("many", 7, 14));
    expect(conv.paletteCount).toBe(6);
    expect(conv.warnings.length).toBe(1);
  });

  test("maxPalettes 1 keeps the one palette limit", async () => {
    const conv = await imageToBGData(writeBands("limit", 3, 12), {
      maxPalettes: 1
    });
    expect(conv.paletteCount).toBe(1);
    expect(conv.warnings.length).toBe(1);
  });
});
