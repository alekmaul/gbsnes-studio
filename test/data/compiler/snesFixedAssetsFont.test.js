// M5 (v4): Font is a real project entity (assets/fonts/*.png) - only one
// font is ever compiled in (no in-game switching), resolved by
// compileSnesData.js from the project's first Font entity and passed down
// as `fontFilename`, overriding the default assets/ui/ascii.png.
import fs from "fs";
import Path from "path";
import os from "os";
import { PNG } from "pngjs";
import { snesFixedAssets } from "../../../src/lib/compiler/snesFixedAssets";

const SNESHTML_UI_DIR = Path.join(
  __dirname,
  "..",
  "..",
  "..",
  "appData",
  "templates",
  "sneshtml",
  "assets",
  "ui"
);

const tmpDir = fs.mkdtempSync(Path.join(os.tmpdir(), "snes-font-test-"));

const writeSolidPng = (filePath, size, [r, g, b]) => {
  const png = new PNG({ width: size, height: size });
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const idx = (size * y + x) << 2;
      png.data[idx] = r;
      png.data[idx + 1] = g;
      png.data[idx + 2] = b;
      png.data[idx + 3] = 255;
    }
  }
  fs.writeFileSync(filePath, PNG.sync.write(png));
};

describe("snesFixedAssets - real Font entity (M5)", () => {
  test("a custom fontFilename changes the compiled font data vs the default ascii.png", async () => {
    const defaultBuild = await snesFixedAssets({ uiAssetDir: SNESHTML_UI_DIR });

    const customFont = Path.join(tmpDir, "custom-font.png");
    writeSolidPng(customFont, 8, [16, 200, 240]); // a colour ascii.png doesn't use
    const customBuild = await snesFixedAssets({
      uiAssetDir: SNESHTML_UI_DIR,
      fontFilename: customFont,
    });

    // A solid tiny swatch produces a uniform tile (all one colour index),
    // unlike ascii.png's real glyph shapes - the palette bytes alone aren't
    // reliable here (the new colour can lose the vote to frame/cursor's own
    // richer colour set and just snap to an existing slot), but the actual
    // glyph tile data will still differ in shape.
    expect(customBuild.uiFont).not.toEqual(defaultBuild.uiFont);
  });

  test("falls back to assets/ui/ascii.png when no fontFilename is given", async () => {
    const fixed = await snesFixedAssets({ uiAssetDir: SNESHTML_UI_DIR });
    expect(fixed.uiFont).toBeDefined();
    expect(fixed.uiFont.length).toBeGreaterThan(0);
  });
});

describe("snesFixedAssets - variable width fonts", () => {
  const MAGENTA = [255, 0, 255];
  const INK = [0, 0, 0];
  const PAPER = [255, 255, 255];

  // two rows of glyphs: 0x20..0x3F. Glyph 1 ("!") has 3 columns between
  // magenta ones, every other glyph is plain paper.
  const buildVariableFont = () => {
    const png = new PNG({ width: 128, height: 16 });
    for (let y = 0; y < 16; y++) {
      for (let x = 0; x < 128; x++) {
        let colour = PAPER;
        if (y < 8 && x >= 8 && x < 16) {
          colour = x >= 10 && x < 13 ? INK : MAGENTA;
        }
        const idx = (128 * y + x) << 2;
        [png.data[idx], png.data[idx + 1], png.data[idx + 2]] = colour;
        png.data[idx + 3] = 255;
      }
    }
    const file = Path.join(tmpDir, "variable-font.png");
    fs.writeFileSync(file, PNG.sync.write(png));
    return file;
  };

  const build = () =>
    snesFixedAssets({
      uiAssetDir: SNESHTML_UI_DIR,
      fontFilename: buildVariableFont(),
    });

  const glyph = (fixed, index) =>
    fixed.uiFont.slice(index * 16, index * 16 + 16);

  const rows = (plane0, plane1) =>
    [].concat(...Array(8).fill([plane0, plane1]));

  test("magenta columns give the width, and the letter starts at the left", async () => {
    const fixed = await build();
    expect(fixed.uiFontFill).toEqual(1);
    expect(fixed.uiFontWidths[1]).toEqual(3);
    // 3 pixels of ink (colour 3), then the box colour (1)
    expect(glyph(fixed, 1)).toEqual(rows(0xff, 0xe0));
  });

  test("a glyph without magenta is 8 pixels wide, as are missing ones", async () => {
    const fixed = await build();
    expect(fixed.uiFontWidths).toHaveLength(224);
    expect(fixed.uiFont).toHaveLength(224 * 16);
    expect(fixed.uiFontWidths[2]).toEqual(8);
    expect(fixed.uiFontWidths[100]).toEqual(8);
    expect(glyph(fixed, 100)).toEqual(rows(0xff, 0x00));
  });

  test("magenta isn't one of the box colours", async () => {
    const fixed = await build();
    const plain = await snesFixedAssets({ uiAssetDir: SNESHTML_UI_DIR });
    expect(fixed.uiPaletteBytes).toHaveLength(plain.uiPaletteBytes.length);
    const magentaBGR = [0x1f, 0x7c];
    for (let i = 0; i < fixed.uiPaletteBytes.length; i += 2) {
      expect(fixed.uiPaletteBytes.slice(i, i + 2)).not.toEqual(magentaBGR);
    }
  });

  test("the font's background shows as the box colour, whatever it is", async () => {
    // the frame of this sample is (216,228,216), the font's paper white
    const fixed = await build();
    expect(glyph(fixed, 100)).toEqual(rows(0xff, 0x00));
    const white = [0xff, 0x7f];
    for (let i = 2; i < fixed.uiPaletteBytes.length; i += 2) {
      expect(fixed.uiPaletteBytes.slice(i, i + 2)).not.toEqual(white);
    }
  });

  test("another font is converted in the same colours", async () => {
    const fixed = await snesFixedAssets({ uiAssetDir: SNESHTML_UI_DIR });
    const other = await fixed.convertFont(buildVariableFont());
    expect(other.widths[1]).toEqual(3);
    expect(other.widths).toHaveLength(224);
    expect(other.font.slice(16, 32)).toEqual(rows(0xff, 0xe0));
  });

  test("a font with an almost black ink leaves the frame its colours", async () => {
    // GBS Mono's ink, (7,24,33), is next to the sample frame's black: the
    // frame's gold must keep the third colour
    const sample = Path.join(SNESHTML_UI_DIR, "..", "fonts", "gbs-mono.png");
    const fixed = await snesFixedAssets({
      uiAssetDir: SNESHTML_UI_DIR,
      fontFilename: sample,
    });
    const bgr = (r, g, b) => (r >> 3) | ((g >> 3) << 5) | ((b >> 3) << 10);
    const colours = [1, 2, 3].map(
      (i) =>
        fixed.uiPaletteBytes[i * 2] | (fixed.uiPaletteBytes[i * 2 + 1] << 8)
    );
    expect(colours).toContain(bgr(212, 168, 56));
  });
});
