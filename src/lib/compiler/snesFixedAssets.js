/*
 * Engine assets that don't come from the project: the BG3 dialogue font, a
 * placeholder 16x16 player sprite, and the 8 emote bubbles (M5c). Shared by the
 * real data compiler (compileSnesData.js) and the throwaway generator
 * (appData/src/snes/tools/gen-dummy-gfx.js) so both emit byte-identical data.
 *
 * This module only builds the fixed part of a scene's OBJ tiles (16-wide tile
 * grid, slot k -> tiles 2k, 2k+1, 2k+16, 2k+17):
 *   0-31    the placeholder sprite (used by the dummy data only)
 *   32-63   the 8 emotes
 *   64-95   up to 8 dialogue portraits, placed by compileSnesData.js
 * The sprite sheets of each scene fill the rest of the 512 tiles
 * (compileSnesSprites.js packSceneSprites, reserving tiles 32-95).
 *
 * OBJ palettes (8, CGRAM 128..255, 16 colours each): palette 1 = the emotes,
 * palette 2 = the dialogue portraits, the sprite sheets share the others.
 */
const path = require("path");
const getPixels = require("util").promisify(require("get-pixels"));

const TOOLS = path.join(
  __dirname,
  "..",
  "..",
  "..",
  "appData",
  "src",
  "snes",
  "tools"
);
// Legacy fallback emotes.png for callers that pass neither a project
// uiAssetDir nor real Emote entity files (the dummy-asset generator,
// gen-dummy-gfx.js, and any project not yet using assets/emotes/*.png) -
// see buildSpriteSheet()'s emoteSources fallback in snesFixedAssets() below.
const DEFAULT_EMOTES_PNG = path.join(TOOLS, "emotes.png");

// The BG3 UI graphics come from a project's assets/ui/{ascii,frame,cursor}.png.
// When no project dir is given - the dummy-asset generator (gen-dummy-gfx.js)
// - fall back to the stock sample's. Was appData/templates/gbhtml (the GB
// sample) until v3 removed that template entirely (M15) without updating
// this fallback - genuinely broken since then, since nothing exercised the
// no-args call path until M5's tests did. sneshtml is the SNES sample's own
// equivalent (same 4 files).
const DEFAULT_UI_DIR = path.join(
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

// A font is a 16-wide grid of 8x8 glyphs for the characters 0x20..0xFF.
const NUM_UI_GLYPHS = 224;
// The BG3 tiles of the box. The glyphs aren't among them: the engine draws the
// text into tiles of its own (ui.c) from the font, which stays in ROM.
const UI_FILL_TILE = 1; // solid dark tile - the OVERLAY_SHOW panel (0: blank)
const UI_FRAME_TILE0 = 2; // 9 nine-slice tiles: TL T TR L C R BL B BR
const UI_CURSOR_TILE = 11; // menu ">" pointer
const NUM_EMOTES = 8;
const EMOTE_TILE0 = 32; // OBJ grid tile of emote 0
const AVATAR_TILE0 = 64; // OBJ grid tile of avatar 0
// Portrait k sits at slot AVATAR_SLOT0 + k, i.e. tile AVATAR_TILE0 + 2k
const AVATAR_SLOT0 = 32;
const SHEET_TILES = 256; // size of the fixed sheet; only tiles 0-95 are used

// 8-bit r,g,b (0..31 each) -> BGR555 low/high bytes
const palBytes = colours => {
  const out = [];
  for (const [r, g, b] of colours) {
    const w = ((b & 31) << 10) | ((g & 31) << 5) | (r & 31);
    out.push(w & 0xff, (w >> 8) & 0xff);
  }
  return out;
};

// 8 rows of 8-nibble strings -> 32 bytes of SNES 4bpp planar data
const tile4bpp = rows => {
  const out = [];
  for (let plane = 0; plane < 4; plane += 2) {
    for (let y = 0; y < 8; y++) {
      let lo = 0;
      let hi = 0;
      for (let x = 0; x < 8; x++) {
        const v = parseInt(rows[y][x], 16);
        lo |= ((v >> plane) & 1) << (7 - x);
        hi |= ((v >> (plane + 1)) & 1) << (7 - x);
      }
      out.push(lo, hi);
    }
  }
  return out;
};

// pixels -> palette-index rows for one 8x8 quad, extracting a shared palette
const quadFromPixels = (pixels, ox, oy, colors, keyIndex) => {
  const rows = [];
  for (let y = 0; y < 8; y++) {
    const row = [];
    for (let x = 0; x < 8; x++) {
      const r = pixels.get(ox + x, oy + y, 0);
      const g = pixels.get(ox + x, oy + y, 1);
      const b = pixels.get(ox + x, oy + y, 2);
      row.push(keyIndex(r, g, b, colors));
    }
    rows.push(row);
  }
  return tile4bpp(rows);
};

// 8 rows of 8 palette indices (0..3) -> 16 bytes of SNES 2bpp planar data
// (BG3 in Mode 1 is 2bpp): bp0/bp1 interleaved, one byte pair per row.
const tile2bpp = rows => {
  const out = [];
  for (let y = 0; y < 8; y++) {
    let lo = 0;
    let hi = 0;
    for (let x = 0; x < 8; x++) {
      const v = rows[y][x] & 3;
      lo |= (v & 1) << (7 - x);
      hi |= ((v >> 1) & 1) << (7 - x);
    }
    out.push(lo, hi);
  }
  return out;
};

const lum = ([r, g, b]) => 0.299 * r + 0.587 * g + 0.114 * b;

// Build the BG3 UI graphics from a project's assets/ui/{frame,cursor}.png and
// its font:
//   gfx     [0] blank, [UI_FILL_TILE] solid darkest colour,
//           [UI_FRAME_TILE0 .. +8] nine-slice frame  TL T TR / L C R / BL B BR,
//           [UI_CURSOR_TILE] the menu ">" pointer
//   font    NUM_UI_GLYPHS glyphs, 16 bytes each, drawn from their left edge
//   widths  the width of each glyph in pixels, one byte each
//   fontFill  the colour index of the box interior, which the engine fills its
//           lines of text with
//   convertFont(path)  { font, widths } of another font, in the same colours
// As in GB Studio, a variable width font marks the columns a letter doesn't use
// in magenta; a font without magenta has 8 pixel wide letters. The font's own
// background (the colour of its space, or transparent pixels) shows as the box
// interior, whatever its colour.
// Palette: index 0 is left unused (BG colour 0 is transparent); the images'
// colours are mapped to 1..3 by luminance (lightest = box interior), a 4th
// colour snaps to the nearest of those - the stock UI art is 2-4 GB shades.
// M5 (v4): fontPath overrides where the font glyph grid is read from - a
// project's own Font entity (assets/fonts/*.png), falling back to uiDir's
// ascii.png otherwise (see snesFixedAssets() below). frame.png/cursor.png
// stay fixed in uiDir regardless - they're not entities (yet), and the whole
// point of a shared palette scan across all three only works when they're all
// read together here either way.
const isMagenta = ([r, g, b]) => r > 249 && g < 6 && b > 249;

// A pixel of a font: null for a magenta one, else its "r,g,b" key, "" for a
// transparent one
const fontPixel = ({ px }, x, y) => {
  const c = [px.get(x, y, 0), px.get(x, y, 1), px.get(x, y, 2)];
  if (isMagenta(c)) return null;
  return px.get(x, y, 3) < 128 ? "" : c.join(",");
};

// The colour of the space glyph, or of the whole image if the space is all
// magenta
const fontBackground = image => {
  const mostUsed = (width, height) => {
    const counts = new Map();
    for (let y = 0; y < height; y++) {
      for (let x = 0; x < width; x++) {
        const key = fontPixel(image, x, y);
        if (key) counts.set(key, (counts.get(key) || 0) + 1);
      }
    }
    return Array.from(counts.keys()).sort((a, b) => counts.get(b) - counts.get(a))[0];
  };
  return mostUsed(8, 8) || mostUsed(image.w, image.h);
};

const buildUiGfx = async (uiDir, fontPath) => {
  const load = async filePath => {
    const px = await getPixels(filePath);
    const [w, h] = px.shape;
    return { px, w, h };
  };
  // a font pixel with a colour of its own: not magenta, transparent or the
  // font's background
  const inkOf = image => {
    const background = fontBackground(image);
    return (x, y) => {
      const key = fontPixel(image, x, y);
      return !!key && key !== background;
    };
  };
  const ascii = await load(fontPath || path.join(uiDir, "ascii.png"));
  const frame = await load(path.join(uiDir, "frame.png"));
  const cursor = await load(path.join(uiDir, "cursor.png"));

  // collect distinct colours across all three images, with pixel counts -
  // the count is what tells a real content colour apart from a stray
  // anti-aliased / resave-artefact pixel (frame.png and cursor.png are tiny,
  // 24x24 / 8x8, so a single soft edge pixel is enough to add a 4th colour).
  const seen = new Map();
  const scan = ({ px, w, h }, wanted = () => true) => {
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        if (wanted(x, y)) {
          const c = [px.get(x, y, 0), px.get(x, y, 1), px.get(x, y, 2)];
          const k = c.join(",");
          const entry = seen.get(k);
          if (entry) entry.count += 1;
          else seen.set(k, { c, count: 1 });
        }
      }
    }
  };
  scan(ascii, inkOf(ascii));
  scan(frame);
  scan(cursor);

  // -> palette indices 1,2,3. BG3 colour 0 is transparent, so an opaque box
  // gets at most 3 colours: the lightest (box interior) and the darkest
  // (text/border) are kept as anchors regardless of how few pixels use them
  // (a cursor or frame corner can be almost entirely one of those two);
  // everything in between competes for the single middle slot by pixel
  // count, not by luminance rank, so a rare stray colour can never win it
  // away from the font's actual ink colour just by sitting next in the
  // brightness order. Any further extra colours snap to the nearest of the
  // three at render time (below).
  // v2: Array.from(), not [...seen.values()] - this codebase's babel target
  // compiles array spread via a __spreadArrays helper that assumes every
  // spread source has a real .length property (fine for arrays/array-likes,
  // but a Map iterator has none) - `[...iterator]` throws "Invalid array
  // length" here (NaN accumulated from an undefined .length). Array.from()
  // consumes any iterable directly and isn't subject to that helper at all.
  const byLum = Array.from(seen.values()).sort((a, b) => lum(b.c) - lum(a.c));
  let palColours;
  if (byLum.length <= 3) {
    palColours = byLum.map(e => e.c);
  } else {
    const lightest = byLum[0];
    const darkest = byLum[byLum.length - 1];
    // a shade next to an anchor shows well enough as that anchor: keep the
    // middle colour for one which doesn't, if there is any
    const near = (a, b) =>
      (a[0] - b[0]) ** 2 + (a[1] - b[1]) ** 2 + (a[2] - b[2]) ** 2 < 48 ** 2;
    const inner = byLum.slice(1, -1);
    const apart = inner.filter(
      e => !near(e.c, lightest.c) && !near(e.c, darkest.c)
    );
    const middle = (apart.length ? apart : inner).reduce((best, e) =>
      e.count > best.count ? e : best
    );
    palColours = [lightest.c, middle.c, darkest.c];
  }
  while (palColours.length < 3) palColours.push([0, 0, 0]);
  const nearest = c => {
    let best = 0;
    let bd = Infinity;
    palColours.forEach((p, i) => {
      const d =
        (p[0] - c[0]) ** 2 + (p[1] - c[1]) ** 2 + (p[2] - c[2]) ** 2;
      if (d < bd) {
        bd = d;
        best = i;
      }
    });
    return best + 1; // -> 1..3
  };
  const idxOf = c => nearest(c);

  const quad = ({ px }, ox, oy) => {
    const rows = [];
    for (let y = 0; y < 8; y++) {
      const row = [];
      for (let x = 0; x < 8; x++) {
        row.push(idxOf([px.get(ox + x, oy + y, 0), px.get(ox + x, oy + y, 1), px.get(ox + x, oy + y, 2)]));
      }
      rows.push(row);
    }
    return tile2bpp(rows);
  };
  const solid = i => tile2bpp(new Array(8).fill(new Array(8).fill(i)));

  const gfx = [];
  gfx.push(...solid(0)); // blank: every BG3 cell outside the box
  gfx.push(...solid(3)); // UI_FILL_TILE - darkest, the overlay curtain
  // frame nine-slice, row-major TL T TR / L C R / BL B BR
  for (let fy = 0; fy < 3; fy++) {
    for (let fx = 0; fx < 3; fx++) {
      gfx.push(...quad(frame, fx * 8, fy * 8));
    }
  }
  gfx.push(...quad(cursor, 0, 0));

  // the colour most of the frame's centre tile has: the box interior
  const counts = [0, 0, 0, 0];
  for (let y = 0; y < 8; y++) {
    for (let x = 0; x < 8; x++) {
      counts[idxOf([0, 1, 2].map(i => frame.px.get(8 + x, 8 + y, i)))] += 1;
    }
  }
  const fontFill = counts.indexOf(Math.max(...counts));

  const glyphs = image => {
    const isInk = inkOf(image);
    const font = [];
    const widths = [];
    const cols = image.w >> 3;
    for (let t = 0; t < NUM_UI_GLYPHS; t++) {
      const gx = (t % cols) * 8;
      const gy = ((t / cols) | 0) * 8;
      const present = gy + 8 <= image.h;
      const rgb = (x, y) =>
        [0, 1, 2].map(i => image.px.get(gx + x, gy + y, i));
      // the columns between the first and the last which aren't all magenta
      let first = 8;
      let last = -1;
      for (let x = 0; present && x < 8; x++) {
        for (let y = 0; y < 8; y++) {
          if (!isMagenta(rgb(x, y))) {
            first = Math.min(first, x);
            last = Math.max(last, x);
          }
        }
      }
      // a glyph the image doesn't have is a blank 8 pixel one
      const width = present ? Math.max(0, last - first + 1) : 8;
      const rows = [];
      for (let y = 0; y < 8; y++) {
        const row = [];
        for (let x = 0; x < 8; x++) {
          // the space is blank whatever its tile holds
          let index = fontFill;
          if (present && t !== 0 && x < width) {
            if (isInk(gx + first + x, gy + y)) {
              index = idxOf(rgb(first + x, y));
            }
          }
          row.push(index);
        }
        rows.push(row);
      }
      font.push(...tile2bpp(rows));
      widths.push(width);
    }
    return { font, widths };
  };
  const { font, widths } = glyphs(ascii);
  const convertFont = async filePath => glyphs(await load(filePath));

  // palette: [0]=unused, [1..3] by luminance (bytes = BGR555 lo/hi)
  const words = [0].concat(
    palColours.map(([r, g, b]) =>
      (((b >> 3) & 31) << 10) | (((g >> 3) & 31) << 5) | ((r >> 3) & 31)
    )
  );
  const palOut = [];
  for (const w of words) palOut.push(w & 0xff, (w >> 8) & 0xff);

  // The box interior as it appears on screen: the dialogue portraits are
  // composed over it (compileSnesSprites.js compileSnesAvatars)
  const boxFill = Array.from({ length: 8 }, (_, y) =>
    Array.from({ length: 8 }, (__, x) => {
      const c = [0, 1, 2].map(i => frame.px.get(8 + x, 8 + y, i));
      return palColours[idxOf(c) - 1];
    })
  );

  return {
    gfx,
    font,
    widths,
    fontFill,
    convertFont,
    palette: palOut,
    boxFill
  };
};

const SPR_PALETTE = [
  [0, 0, 0],
  [2, 2, 4],
  [30, 22, 17],
  [7, 10, 27],
  [11, 9, 7],
  [31, 31, 31]
];

// 16x16 placeholder player, OBJ grid tiles 0,1 / 16,17
const SPR = [
  "0000011111100000",
  "0000122222210000",
  "0001222222221000",
  "0001225225221000",
  "0001225225221000",
  "0001222222221000",
  "0001221221221000",
  "0000122222210000",
  "0001333333331000",
  "0013333333333100",
  "0013333333333100",
  "0013333333333100",
  "0001333333331000",
  "0001440000441000",
  "0001440000441000",
  "0000110000110000"
];

// M5 (v4): Emote is now a real project entity (assets/emotes/*.png, one
// 16x16 PNG per emote) instead of one fixed assets/ui/emotes.png sliced into
// a hardcoded 8-wide grid. `emoteSources` is a list of { path, offsetX }
// (offsetY is always 0 - every source is 16px tall): a project with real
// Emote entities passes one entry per entity, offsetX always 0; a project
// with none yet (not migrated to the new entity folder) falls back to 8
// entries all pointing at the legacy assets/ui/emotes.png, offsetX = e*16 -
// same pixels, same slicing, byte-identical output to before this change.
// Capped at NUM_EMOTES (8) - the OBJ region this sheet builds into is a
// project-wide fixed 8-slot area (unlike avatars/actor sheets, which are
// reallocated per scene), a genuine SNES OBJ VRAM budget limit.
const buildSpriteSheet = async emoteSources => {
  const sheet = new Array(SHEET_TILES * 32).fill(0); // 256 tiles, 8 KB. The
  // actor direction regions (tiles 96-255) stay zero here - populated per-
  // project by compileSnesData.js's placeTiles(), same as the avatar region.

  // slot 0: the placeholder player (grid tiles 0,1,16,17)
  const quad = (ox, oy) => {
    const rows = [];
    for (let y = 0; y < 8; y++) rows.push(SPR[oy + y].slice(ox, ox + 8));
    return tile4bpp(rows);
  };
  const parts = [[0, 0, 0], [1, 8, 0], [16, 0, 8], [17, 8, 8]];
  for (const [tile, ox, oy] of parts) {
    const q = quad(ox, oy);
    for (let i = 0; i < 32; i++) sheet[tile * 32 + i] = q[i];
  }

  const colors = [];
  const seen = new Map();
  const key = (r, g, b, list) => {
    const k = (r << 16) | (g << 8) | b;
    if (seen.has(k)) return seen.get(k);
    if (list.length < 16) {
      seen.set(k, list.length);
      list.push([r, g, b]);
      return list.length - 1;
    }
    return 0;
  };

  const pixelsByPath = new Map();
  const loadPixels = async filePath => {
    if (!pixelsByPath.has(filePath)) {
      pixelsByPath.set(filePath, await getPixels(filePath));
    }
    return pixelsByPath.get(filePath);
  };

  const numEmotes = Math.min(emoteSources.length, NUM_EMOTES);
  for (let e = 0; e < numEmotes; e++) {
    const { path: emotePath, offsetX } = emoteSources[e];
    // eslint-disable-next-line no-await-in-loop
    const pixels = await loadPixels(emotePath);
    // emote e -> grid tiles (32+2e), (33+2e), (48+2e), (49+2e)
    const t = [EMOTE_TILE0 + 2 * e, EMOTE_TILE0 + 2 * e + 1, EMOTE_TILE0 + 16 + 2 * e, EMOTE_TILE0 + 17 + 2 * e];
    const q = [
      quadFromPixels(pixels, offsetX, 0, colors, key),
      quadFromPixels(pixels, offsetX + 8, 0, colors, key),
      quadFromPixels(pixels, offsetX, 8, colors, key),
      quadFromPixels(pixels, offsetX + 8, 8, colors, key)
    ];
    q.forEach((tile, qi) => {
      for (let i = 0; i < 32; i++) sheet[t[qi] * 32 + i] = tile[i];
    });
  }
  colors[0] = [0, 0, 0]; // colour 0 transparent
  return { sheet, emoteColors: colors, numEmotes };
};

const snesFixedAssets = async ({ uiAssetDir, emoteFilenames, fontFilename } = {}) => {
  // Real Emote entities (assets/emotes/*.png, M5 v4) take priority; a
  // project with none yet falls back to the legacy fixed
  // assets/ui/emotes.png 8-wide grid (or the stock tools/emotes.png when no
  // uiAssetDir is given at all, e.g. gen-dummy-gfx.js) - see buildSpriteSheet.
  const legacyEmotesPath = uiAssetDir
    ? path.join(uiAssetDir, "emotes.png")
    : DEFAULT_EMOTES_PNG;
  const emoteSources =
    emoteFilenames && emoteFilenames.length > 0
      ? emoteFilenames.map(filePath => ({ path: filePath, offsetX: 0 }))
      : Array.from({ length: NUM_EMOTES }, (_, e) => ({
          path: legacyEmotesPath,
          offsetX: e * 16
        }));
  const { sheet, emoteColors, numEmotes } = await buildSpriteSheet(
    emoteSources
  );
  const ui = await buildUiGfx(uiAssetDir || DEFAULT_UI_DIR, fontFilename);
  return {
    uiGfx: ui.gfx,
    uiFont: ui.font,
    uiFontWidths: ui.widths,
    uiFontFill: ui.fontFill,
    convertFont: ui.convertFont,
    uiPaletteBytes: ui.palette,
    uiBoxFill: ui.boxFill,
    spriteTiles: sheet,
    spritePaletteBytes: palBytes(SPR_PALETTE),
    // palBytes() takes already-5-bit (0..31) components, matching
    // SPR_PALETTE's hand-authored values above - but emoteColors comes
    // straight from emotes.png's raw 8-bit pixels (get-pixels), so it needs
    // the same >>3 scale-down snesgfx.js's rgbToBGR555 does. Without it,
    // palBytes was masking the LOW 5 bits of an 8-bit value instead of the
    // TOP 5 bits - a completely different number for almost any colour
    // (e.g. (224,248,208) -> (0,192,128) instead of ~(224,248,208)).
    // User-found: the emote bubbles rendered in visibly wrong colours.
    emotePaletteBytes: palBytes(
      emoteColors.map(([r, g, b]) => [r >> 3, g >> 3, b >> 3])
    ),
    UI_FILL_TILE,
    NUM_UI_GLYPHS,
    UI_FRAME_TILE0,
    UI_CURSOR_TILE,
    // The real number of emotes actually built into the sheet (<= the fixed
    // NUM_EMOTES=8 OBJ region size) - a project with fewer real Emote
    // entities than the region holds doesn't need to reserve slots for ones
    // that don't exist.
    NUM_EMOTES: numEmotes,
    EMOTE_TILE0,
    AVATAR_TILE0,
    AVATAR_SLOT0
  };
};

module.exports = { snesFixedAssets, palBytes, tile4bpp, UI_FILL_TILE };
