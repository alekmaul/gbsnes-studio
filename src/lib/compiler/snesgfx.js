/*
 * snesgfx.js - PNG to SNES graphics. Backgrounds are converted here (sprite
 * sheets in compileSnesSprites.js):
 *   - the real palette is extracted from the image (up to 16 colours for a
 *     4bpp background layer), 8-bit RGB -> 15-bit BGR555
 *   - 8x8 tiles are packed as SNES 4bpp planar data (32 bytes/tile)
 *   - tiles are de-duplicated, matching H/V flips, with a 16-bit tilemap
 *     (tile | palette<<10 | prio<<13 | xflip<<14 | yflip<<15)
 *
 * Pure helpers take pixel arrays so they can be unit tested without a PNG;
 * `imageToBGData(filename)` is the file-level entry point.
 */
const getPixels = require("util").promisify(require("get-pixels"));

const TILE = 8;
const MAX_BG_COLORS = 16;
// A scene's background can use up to 6 palettes of 16 colours (scene.c
// SceneUploadBgPalette). Slot 1 is skipped there (the dialogue box owns
// colours 16-19), so logical palette N is hardware palette BG_PAL_SLOTS[N]:
// the number written in the tilemap word, bits 10-12.
const MAX_BG_PALETTES = 6;
const BG_PAL_SLOTS = [0, 2, 3, 4, 5, 6];

/* ---- colour ---------------------------------------------------------- */

// 8-bit R,G,B -> 15-bit BGR555 word (SNES CGRAM entry), 0bbbbbgggggrrrrr
const rgbToBGR555 = (r, g, b) => {
  const r5 = (r >> 3) & 0x1f;
  const g5 = (g >> 3) & 0x1f;
  const b5 = (b >> 3) & 0x1f;
  return (b5 << 10) | (g5 << 5) | r5;
};

// [ [r,g,b], ... ] -> [ word, ... ], padded to `size` entries with 0
const paletteToBGR555 = (colors, size) => {
  const out = colors.map(([r, g, b]) => rgbToBGR555(r, g, b));
  const n = size || out.length;
  while (out.length < n) out.push(0);
  return out;
};

// low/high byte stream for a palette word array (CGRAM DMA order)
const paletteBytes = words => {
  const out = [];
  for (const w of words) {
    out.push(w & 0xff, (w >> 8) & 0xff);
  }
  return out;
};

/* ---- tiles ---------------------------------------------------------- */

// rows: 8 arrays of 8 palette indices (0..15). Returns 32 bytes of SNES 4bpp
// planar data: [bp0/bp1 interleaved for 8 rows][bp2/bp3 interleaved for 8 rows].
const tileFromIndices = rows => {
  const bytes = [];
  for (const planePair of [0, 2]) {
    for (let y = 0; y < TILE; y++) {
      let lo = 0;
      let hi = 0;
      for (let x = 0; x < TILE; x++) {
        const v = rows[y][x] & 0x0f;
        const bit = 7 - x;
        lo |= ((v >> planePair) & 1) << bit;
        hi |= ((v >> (planePair + 1)) & 1) << bit;
      }
      bytes.push(lo, hi);
    }
  }
  return bytes;
};

const flipRowsH = rows => rows.map(r => r.slice().reverse());
const flipRowsV = rows => rows.slice().reverse();
const rowsKey = rows => rows.map(r => r.join(",")).join("|");

/* ---- image -------------------------------------------------------- */

/*
 * Split the tiles of an image with more than 16 colours into up to
 * MAX_BG_PALETTES palettes of 16 colours.
 *
 * Colour 0 of every palette is the image's first colour (colour 0 is
 * transparent on a SNES background: it shows CGRAM entry 0, so it has to be
 * the same colour in every palette). Each tile then takes its other colours
 * (15 at most) from one palette. Tiles are placed greedily, the biggest
 * colour sets first, in the palette that has to grow the least.
 *
 * tileColors: per tile (raster order), the list of colour keys it uses.
 * Returns { palettes: [[key, ...], ...] (without colour 0), tilePal: [n, ...],
 * forced: true when 6 palettes were not enough }.
 */
const splitPalettes = (tileColors, zeroKey, perPalette, maxPalettes) => {
  const groups = new Map(); // set signature -> { keys, tiles }
  tileColors.forEach((keys, t) => {
    const own = keys.filter(k => k !== zeroKey).sort((a, b) => a - b);
    const sig = own.join(",");
    if (!groups.has(sig)) groups.set(sig, { keys: own, tiles: [] });
    groups.get(sig).tiles.push(t);
  });
  const ordered = Array.from(groups.values()).sort(
    (a, b) => b.keys.length - a.keys.length
  );
  const palettes = []; // { set: Set }
  const tilePal = new Array(tileColors.length).fill(0);
  let forced = false;
  const growth = (pal, keys) => keys.filter(k => !pal.set.has(k)).length;
  for (const g of ordered) {
    let best = -1;
    let bestGrowth = Infinity;
    palettes.forEach((pal, i) => {
      const gr = growth(pal, g.keys);
      if (pal.set.size + gr <= perPalette && gr < bestGrowth) {
        best = i;
        bestGrowth = gr;
      }
    });
    if (best === -1) {
      if (palettes.length < maxPalettes) {
        palettes.push({ set: new Set() });
        best = palettes.length - 1;
      } else {
        forced = true;
        palettes.forEach((pal, i) => {
          const gr = growth(pal, g.keys);
          if (gr < bestGrowth) {
            best = i;
            bestGrowth = gr;
          }
        });
      }
    }
    const pal = palettes[best];
    for (const k of g.keys) {
      if (pal.set.size < perPalette || pal.set.has(k)) pal.set.add(k);
    }
    g.tiles.forEach(t => {
      tilePal[t] = best;
    });
  }
  if (palettes.length === 0) palettes.push({ set: new Set() });
  return {
    palettes: palettes.map(p => Array.from(p.set)),
    tilePal,
    forced
  };
};

// Walk the image, collect unique colours in first-seen (raster) order.
const extractColors = pixels => {
  const [w, h] = pixels.shape;
  const seen = new Map();
  const colors = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const r = pixels.get(x, y, 0);
      const g = pixels.get(x, y, 1);
      const b = pixels.get(x, y, 2);
      const key = (r << 16) | (g << 8) | b;
      if (!seen.has(key)) {
        seen.set(key, colors.length);
        colors.push([r, g, b]);
      }
    }
  }
  return { colors, keyOf: (r, g, b) => (r << 16) | (g << 8) | b, seen };
};

const dist2 = (a, b) => {
  const dr = a[0] - b[0];
  const dg = a[1] - b[1];
  const db = a[2] - b[2];
  return dr * dr + dg * dg + db * db;
};

/*
 * PNG -> SNES background data.
 *   { palette, paletteBytes, tiles, tileBytes, tilemap, tilePalettes, tileW,
 *     tileH, tileCount, paletteCount, warnings }
 * options: { maxColors, maxPalettes (default 6), dedupeFlips (default true),
 *            paletteSlot (default 0), priority (default false) }
 *
 * An image of up to `maxColors` colours gets one palette. A bigger one is
 * split in up to `maxPalettes` palettes (see splitPalettes), each tile using
 * one of them: `tilePalettes[i]` is the hardware palette number of tile i
 * (also written in the tilemap words), `paletteBytes` holds the palettes one
 * after the other, 32 bytes each.
 */
const imageToBGData = async (filename, options = {}) => {
  const {
    maxColors = MAX_BG_COLORS,
    maxPalettes = MAX_BG_PALETTES,
    maxTiles = 0, // 0 = no check; targets/snes.js maxTilesetTiles feeds this
    dedupeFlips = true,
    paletteSlot = 0,
    priority = false
  } = options;
  const warnings = [];
  const pixels = await getPixels(filename);
  const [imgW, imgH] = pixels.shape;

  if (imgW % TILE !== 0 || imgH % TILE !== 0) {
    warnings.push(
      `Image ${filename} is ${imgW}x${imgH}, not a multiple of 8 - edge pixels are dropped`
    );
  }
  const tileW = Math.floor(imgW / TILE);
  const tileH = Math.floor(imgH / TILE);
  const keyOf = (r, g, b) => (r << 16) | (g << 8) | b;
  const rgbOfKey = k => [(k >> 16) & 255, (k >> 8) & 255, k & 255];

  // colours
  let { colors } = extractColors(pixels);
  const multi = colors.length > maxColors && maxPalettes > 1;
  if (colors.length > maxColors && !multi) {
    warnings.push(
      `Image ${filename} has ${colors.length} colours, over the ${maxColors}-colour ` +
        `limit for a background - extra colours are snapped to the nearest kept colour. ` +
        `Re-export as an indexed PNG with <= ${maxColors} colours.`
    );
    colors = colors.slice(0, maxColors);
  }

  // The colour keys of every tile (raster order), 64 per tile.
  const tileKeys = [];
  for (let ty = 0; ty < tileH; ty++) {
    for (let tx = 0; tx < tileW; tx++) {
      const keys = [];
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          keys.push(
            keyOf(
              pixels.get(tx * TILE + x, ty * TILE + y, 0),
              pixels.get(tx * TILE + x, ty * TILE + y, 1),
              pixels.get(tx * TILE + x, ty * TILE + y, 2)
            )
          );
        }
      }
      tileKeys.push(keys);
    }
  }

  // regions[n] = list of colour keys (index 0 first); tileRegion[t] = n.
  let regions;
  let tileRegion;
  let snapped = false;
  const nearestKey = (key, list) => {
    let best = list[0];
    let bestD = Infinity;
    for (const k of list) {
      const d = dist2(rgbOfKey(k), rgbOfKey(key));
      if (d < bestD) {
        bestD = d;
        best = k;
      }
    }
    return best;
  };
  if (!multi) {
    regions = [colors.map(c => keyOf(c[0], c[1], c[2]))];
    tileRegion = tileKeys.map(() => 0);
  } else {
    const zero = keyOf(colors[0][0], colors[0][1], colors[0][2]);
    const per = maxColors - 1;
    // a tile can show 15 colours besides colour 0: keep its most used ones
    tileKeys.forEach((keys, t) => {
      const count = new Map();
      keys.forEach(k => count.set(k, (count.get(k) || 0) + 1));
      count.delete(zero);
      if (count.size > per) {
        const keep = Array.from(count.entries())
          .sort((a, b) => b[1] - a[1])
          .slice(0, per)
          .map(e => e[0])
          .concat([zero]);
        tileKeys[t] = keys.map(k => (keep.includes(k) ? k : nearestKey(k, keep)));
        snapped = true;
      }
    });
    const split = splitPalettes(
      tileKeys.map(keys => Array.from(new Set(keys))),
      zero,
      per,
      maxPalettes
    );
    regions = split.palettes.map(list => [zero].concat(list));
    tileRegion = split.tilePal;
    if (split.forced) snapped = true;
  }
  if (snapped) {
    warnings.push(
      `Image ${filename} has too many colours for ${maxPalettes} palettes of ` +
        `${maxColors} colours - some colours are snapped to the nearest one of their ` +
        `palette. Reduce the colours of the image.`
    );
  }
  const indexInRegion = (region, key) => {
    const i = region.indexOf(key);
    if (i !== -1) return i;
    return region.indexOf(nearestKey(key, region));
  };

  // tiles + tilemap
  const tiles = [];
  const tilePalettes = [];
  const lookup = new Map(); // orientation key -> index
  const tilemap = [];
  const prioBit = priority ? 1 << 13 : 0;

  for (let t = 0; t < tileKeys.length; t++) {
    const region = regions[tileRegion[t]];
    const slot = multi ? BG_PAL_SLOTS[tileRegion[t]] : paletteSlot;
    const palBits = (slot & 7) << 10;
    const rows = [];
    for (let y = 0; y < TILE; y++) {
      const row = [];
      for (let x = 0; x < TILE; x++) {
        row.push(indexInRegion(region, tileKeys[t][y * TILE + x]));
      }
      rows.push(row);
    }

    // Each stored tile is keyed by its own pixels (and palette). To place the
    // current tile we test its 4 orientations against those keys: a hit on
    // flipH(current) means the stored tile == flipH(current), so display it
    // with xflip set.
    const orientations = dedupeFlips
      ? [
          [rows, 0, 0],
          [flipRowsH(rows), 1, 0],
          [flipRowsV(rows), 0, 1],
          [flipRowsV(flipRowsH(rows)), 1, 1]
        ]
      : [[rows, 0, 0]];

    let entry = null;
    for (const [r, xf, yf] of orientations) {
      const hitIndex = lookup.get(`${slot}:${rowsKey(r)}`);
      if (hitIndex !== undefined) {
        entry = { index: hitIndex, xflip: xf, yflip: yf };
        break;
      }
    }
    if (!entry) {
      const index = tiles.length;
      tiles.push(tileFromIndices(rows));
      tilePalettes.push(slot);
      lookup.set(`${slot}:${rowsKey(rows)}`, index);
      entry = { index, xflip: 0, yflip: 0 };
    }

    tilemap.push(
      (entry.index & 0x3ff) |
        palBits |
        prioBit |
        (entry.xflip << 14) |
        (entry.yflip << 15)
    );
  }

  if (maxTiles && tiles.length > maxTiles) {
    warnings.push(
      `Image ${filename} needs ${tiles.length} unique 8x8 tiles, over the ` +
        `${maxTiles}-tile VRAM budget for one background layer - it may not ` +
        `display correctly. Reduce the detail in this image.`
    );
  }

  // one palette keeps its own length; several are 16 colours each (the
  // engine reads them 32 bytes apart)
  const palette = multi
    ? [].concat(
        ...regions.map(region =>
          paletteToBGR555(region.map(rgbOfKey), MAX_BG_COLORS)
        )
      )
    : paletteToBGR555(colors);
  const tileBytes = [].concat(...tiles);

  return {
    palette,
    paletteBytes: paletteBytes(palette),
    tiles,
    tileBytes,
    tilemap,
    tilePalettes,
    tileW,
    tileH,
    tileCount: tiles.length,
    colorCount: colors.length,
    paletteCount: regions.length,
    warnings
  };
};

// 32 bytes of 4bpp planar data -> 8 rows of 8 palette indices (inverse of
// tileFromIndices). Used to verify a conversion round-trips losslessly.
const indicesFromTile = bytes => {
  const rows = [];
  for (let y = 0; y < TILE; y++) {
    const row = [];
    for (let x = 0; x < TILE; x++) {
      const bit = 7 - x;
      const b0 = (bytes[y * 2] >> bit) & 1;
      const b1 = (bytes[y * 2 + 1] >> bit) & 1;
      const b2 = (bytes[16 + y * 2] >> bit) & 1;
      const b3 = (bytes[16 + y * 2 + 1] >> bit) & 1;
      row.push(b0 | (b1 << 1) | (b2 << 2) | (b3 << 3));
    }
    rows.push(row);
  }
  return rows;
};

// Rebuild the full palette-index image from imageToBGData() output.
const decodeBGData = ({ tiles, tilemap, tileW, tileH }) => {
  const decoded = tiles.map(indicesFromTile);
  const out = Array.from({ length: tileH * TILE }, () =>
    Array(tileW * TILE).fill(0)
  );
  for (let ty = 0; ty < tileH; ty++) {
    for (let tx = 0; tx < tileW; tx++) {
      const e = tilemap[ty * tileW + tx];
      let rows = decoded[e & 0x3ff];
      if (e & (1 << 14)) rows = flipRowsH(rows);
      if (e & (1 << 15)) rows = flipRowsV(rows);
      for (let y = 0; y < TILE; y++) {
        for (let x = 0; x < TILE; x++) {
          out[ty * TILE + y][tx * TILE + x] = rows[y][x];
        }
      }
    }
  }
  return out;
};

module.exports = {
  rgbToBGR555,
  paletteToBGR555,
  paletteBytes,
  tileFromIndices,
  indicesFromTile,
  flipRowsH,
  flipRowsV,
  extractColors,
  imageToBGData,
  decodeBGData,
  splitPalettes,
  MAX_BG_PALETTES,
  BG_PAL_SLOTS
};
