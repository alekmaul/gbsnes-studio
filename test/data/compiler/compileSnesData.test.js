import fs from "fs-extra";
import os from "os";
import Path from "path";
import { PNG } from "pngjs";
import compileSnesData, {
  resolvePlaceholders,
} from "../../../src/lib/compiler/compileSnesData";
import { COLLISION_ALL, COLLISION_TOP, TILE_PROP_PRIORITY } from "../../../src/consts";
import snesTarget from "../../../src/lib/compiler/targets/snes";
import {
  METATILE_DEF_WORDS,
  METATILE_PROP_WORDS,
} from "../../../src/lib/compiler/snesMapEngine";

const PROJECT_DIR = Path.join(__dirname, "..", "..", "projects", "Test_Math");
const loadProject = () => {
  const p = JSON.parse(fs.readFileSync(Path.join(PROJECT_DIR, "Test_Math.gbsproj"), "utf8"));
  return { ...p, settings: { ...p.settings, target: "snes" } };
};

// several tests compile a whole sample: past Jest's 5 seconds when every suite
// runs at once
jest.setTimeout(30000);

describe("resolvePlaceholders", () => {
  const warn = () => {};
  test("STRING_* triple -> 0 / hi / lo of the string index", () => {
    expect(
      resolvePlaceholders(
        [1, "__REPLACE:STRING_BANK:5", "__REPLACE:STRING_HI:5", "__REPLACE:STRING_LO:5"],
        "x",
        warn
      )
    ).toEqual([1, 0, 0, 5]);
    expect(resolvePlaceholders(["__REPLACE:STRING_LO:300"], "x", warn)).toEqual([300 & 0xff]);
    expect(resolvePlaceholders(["__REPLACE:STRING_HI:300"], "x", warn)).toEqual([1]);
  });

  test("truncates numbers to bytes", () => {
    expect(resolvePlaceholders([0x1234, -1], "x", warn)).toEqual([0x34, 0xff]);
  });
});

describe("compileSnesData - Test_Math fixture", () => {
  let out;
  const warnings = [];
  beforeAll(async () => {
    out = await compileSnesData(loadProject(), {
      projectRoot: PROJECT_DIR,
      warnings: (m) => warnings.push(m),
    });
  });

  test("one scene, one background, scene + actor scripts", () => {
    expect(out.stats.scenes).toBe(1);
    expect(out.stats.backgrounds).toBe(1);
    // scene start script + the scene's 3 playerHit1/2/3Script slots + 1 actor
    // script + that actor's 3 hit1/2/3Script slots (v4, Projectiles) + 1
    // updateScript slot (v4, On Update subsystem) - always compiled, even
    // empty, same as .script
    expect(out.stats.scripts).toBe(9);
  });

  test("collects the actor's dialogue strings and variables", () => {
    expect(out.stats.strings).toBeGreaterThan(10); // the actor spams TEXT
    expect(out.stats.variables).toBeGreaterThanOrEqual(0);
  });

  // Script indices are 2 bytes (little endian): a project has more than 256
  test("scene blob header, parallax and playerHit tables, then the actors", () => {
    const blob = out.stats.sceneBlobs[0];
    expect(blob.slice(0, 3)).toEqual([0, 1, 0]); // bgIndex, numActors, numTriggers
    expect(blob.slice(5, 7)).toEqual([20, 18]); // w, h
    expect(blob[7]).toBe(0); // scene.type undefined -> defaults to 0 (Top Down)
    expect(blob.slice(8, 14)).toEqual([0, 0, 0, 0, 0, 0]); // no parallax
    // playerHit1/2/3 scripts, empty ones still compiled
    expect(blob.slice(14, 20)).toEqual([1, 0, 2, 0, 3, 0]);
    // x, y, dir(down=1), move(static=1), sprite slot, script (2 bytes)
    expect(blob.slice(20, 27)).toEqual([9, 7, 1, 1, 0, 4, 0]);
  });

  test("the actor's first TEXT resolves to a string index", () => {
    // actor script index 4 (0=scene start, 1-3=playerHit1/2/3); first op is
    // TEXT (0x01) then bank/hi/lo of string 0
    const s = out.stats.scriptBytes[4];
    expect(s[0]).toBe(0x01);
    expect(s[1]).toBe(0); // bank
    expect(s[2]).toBe(0); // hi
    expect(s[3]).toBe(0); // lo -> string index 0
  });

  test("assets.h exposes the start position and table sizes", () => {
    expect(out.assetsH).toMatch(/#define START_SCENE 0/);
    // settings.startX/Y/Direction = 11 / 7 / "left"(2)
    expect(out.assetsH).toMatch(/#define START_X 11/);
    expect(out.assetsH).toMatch(/#define START_Y 7/);
    expect(out.assetsH).toMatch(/#define START_DIR 2/);
    expect(out.assetsH).toMatch(/#define NUM_BGS 1/);
    expect(out.assetsH).toMatch(new RegExp(`event_ptrs\\[${out.stats.scripts}\\]`));
  });

  test("no unresolved-placeholder warnings", () => {
    expect(warnings.filter((w) => /Unresolved placeholder/.test(w))).toEqual([]);
  });
});

describe("compileSnesData - collision bitmap (v2 M13, real user-found bug)", () => {
  // GB Studio 1.2.2 (main branch) stored scene.collisions already bit-packed
  // (1 bit/tile) - GB Studio 2.0.0-beta5 (this branch's base) changed it to
  // one BYTE per tile (COLLISION_TOP/BOTTOM/LEFT/RIGHT flags, consts.js;
  // GB's own compileData.js has no `/8` in its collisionsLength). The SNES
  // compiler was ported from main without noticing the format changed, so it
  // just truncated the first colLen raw per-tile bytes instead of packing
  // them - every SNES scene's collision data was meaningless. User-found:
  // the player could only ever walk in whichever direction happened to read
  // a truncated-but-zero byte; every other direction reported blocked
  // (`can_step`) regardless of the scene's real layout.
  test("a scene's per-tile collision bytes are packed into a real 1-bit-per-tile bitmap", async () => {
    // The background asset's real pixel size drives the scene's compiled
    // w/h (20x18, Test_Math's own placeholder.png), regardless of what a
    // scene JSON's own width/height say - so the collisions array below is
    // sized for a real 20x18 = 360-tile scene, not an arbitrary small one.
    const w = 20;
    const h = 18;
    const collisions = new Array(w * h).fill(0);
    collisions[0] = COLLISION_ALL; // tile 0 -> bit 0 of byte 0
    collisions[2] = COLLISION_ALL; // tile 2 -> bit 2 of byte 0
    collisions[5] = COLLISION_TOP; // tile 5 -> bit 5 of byte 0 (any nonzero flag counts as solid)
    const project = {
      // compileSnesData.js runs migrateProject() on its input - without an
      // explicit up-to-date version, migrateProject assumes "1.0.0" and runs
      // the *entire* migration chain, including the older collision
      // fixups, which would scramble this already-2.0.0-shaped synthetic
      // fixture. Pin to the latest known version/release so migrateProject
      // treats it as already migrated and leaves collisions untouched.
      _version: "2.0.0",
      _release: "6",
      settings: { target: "snes", startSceneId: "s0", startX: 0, startY: 0 },
      backgrounds: [{ id: "bg", filename: "placeholder.png", width: w, height: h }],
      variables: [],
      scenes: [
        {
          id: "s0",
          name: "collisionTest",
          backgroundId: "bg",
          width: w,
          height: h,
          actors: [],
          triggers: [],
          script: [],
          collisions,
        },
      ],
    };
    const out = await compileSnesData(project, {
      projectRoot: PROJECT_DIR,
      warnings: () => {},
    });
    const blob = out.stats.sceneBlobs[0];
    // header(8) + parallax(6) + playerHit(6), then the ceil(w*h/8) bitmap,
    // the two music preload bytes and the has_col_dir flag + table (this
    // scene paints a lone COLLISION_TOP tile, so there is one).
    const colLen = Math.ceil((w * h) / 8);
    expect(blob.length).toBe(20 + colLen + 2 + 1 + w * h);
    const colByte = blob[20];
    // bit i set <=> tile i was solid in the flat 1-bit bitmap. Any nonzero
    // flag byte counts as solid here - the real directional distinction
    // lives in the separate colDirBytes table Update_Platform alone reads.
    expect(colByte & (1 << 0)).toBeTruthy(); // tile 0: COLLISION_ALL
    expect(colByte & (1 << 1)).toBeFalsy(); // tile 1: clear
    expect(colByte & (1 << 2)).toBeTruthy(); // tile 2: COLLISION_ALL
    expect(colByte & (1 << 3)).toBeFalsy(); // tile 3: clear
    expect(colByte & (1 << 4)).toBeFalsy(); // tile 4: clear
    expect(colByte & (1 << 5)).toBeTruthy(); // tile 5: COLLISION_TOP (nonzero)
    expect(colByte & (1 << 6)).toBeFalsy(); // tile 6: clear
    expect(colByte & (1 << 7)).toBeFalsy(); // tile 7: clear
    // Every other collision byte should be 0 - this is the crux of the bug:
    // the old code truncated the raw per-tile array instead of packing it,
    // so most of the "bitmap" ended up reading whatever raw per-tile bytes
    // happened to land within the first colLen indices (mostly garbage
    // relative to real tile positions), not real per-tile solidity.
    expect(blob.slice(21, 20 + colLen)).toEqual(new Array(colLen - 1).fill(0));

    // Ladders / one-way platforms (v4): tile 5's lone COLLISION_TOP byte
    // (not COLLISION_ALL) is exactly the case that makes colDirBytes a
    // real table instead of just the [0] flag - Update_Platform's own
    // directional/ladder data, independent of the flat bitmap above.
    const dirStart = 20 + colLen + 2;
    expect(blob[dirStart]).toBe(1); // has_col_dir
    const dir = blob.slice(dirStart + 1, dirStart + 1 + w * h);
    expect(dir[0]).toBe(COLLISION_ALL);
    expect(dir[2]).toBe(COLLISION_ALL);
    expect(dir[5]).toBe(COLLISION_TOP);
    expect(dir.filter((_, i) => i !== 0 && i !== 2 && i !== 5)).toEqual(
      new Array(w * h - 3).fill(0)
    );
  });
});

describe("compileSnesData - sprites", () => {
  const sheet = (id, tilesPerFrame, states = [""]) => ({
    id,
    name: id,
    filename: "static.png",
    states: states.map((name) => ({
      id: `${id}-${name}`,
      name,
      animationType: "fixed",
      flipLeft: false,
      animations: Array.from({ length: 8 }, (_, i) => ({
        id: `${i}`,
        frames: [
          {
            id: `f${i}`,
            tiles: Array.from({ length: tilesPerFrame }, (_, t) => ({
              id: `t${t}`,
              x: 0,
              y: t,
              sliceX: 0,
              sliceY: 0,
              size: 16,
              flipX: false,
              flipY: false,
              priority: false,
            })),
          },
        ],
      })),
    })),
  });

  const project = (spriteSheets, actors, script = []) => ({
    _version: "2.0.0",
    _release: "7",
    settings: {
      target: "snes",
      startSceneId: "s0",
      startX: 0,
      startY: 0,
      playerSpriteSheetId: spriteSheets[0].id,
    },
    backgrounds: [
      { id: "bg", filename: "placeholder.png", width: 20, height: 18 },
    ],
    spriteSheets,
    variables: [],
    scenes: [
      {
        id: "s0",
        name: "Town",
        backgroundId: "bg",
        width: 20,
        height: 18,
        actors,
        triggers: [],
        script,
      },
    ],
  });

  const actors = (count, spriteSheetId, extra = {}) =>
    Array.from({ length: count }, (_, i) => ({
      id: `a${i}`,
      x: i,
      y: 1,
      spriteSheetId,
      script: [],
      ...extra,
    }));

  const compile = async (input) => {
    const warnings = [];
    const out = await compileSnesData(input, {
      projectRoot: PROJECT_DIR,
      warnings: (w) => warnings.push(w),
    });
    return { out, warnings };
  };

  test("warns when a scene can need more than 128 hardware sprites", async () => {
    const few = await compile(project([sheet("p", 2)], actors(10, "p")));
    expect(few.warnings.filter((w) => /hardware sprites/.test(w))).toEqual([]);

    const many = await compile(project([sheet("p", 8)], actors(19, "p")));
    expect(many.warnings.find((w) => /hardware sprites/.test(w))).toMatch(
      /'Town' can need 167 hardware sprites/
    );
  });

  test("an actor carries its sheet's slot and the frame it starts on", async () => {
    const { out } = await compile(
      project(
        [sheet("p", 1), sheet("npc", 1)],
        actors(1, "npc", { frame: 3 })
      )
    );
    const actor = out.stats.sceneBlobs[0].slice(20, 39);
    expect(actor[4]).toBe(1);
    expect(actor[7]).toBe(3);
  });

  test("@NAME@ of a project constant is replaced in a dialogue text", async () => {
    const text = { id: "t", command: "EVENT_TEXT", args: { text: ["Lives @LIVES@"] } };
    const p = project([sheet("p", 1)], [], [text]);
    p.constants = [{ id: "c1", name: "LIVES", value: 7 }];
    const { out } = await compile(p);
    expect(out.assetsC).toMatch(/string_0\[8\] = \{\s*76,\s*105,\s*118,\s*101,\s*115,\s*32,\s*55,\s*0/);
  });

  test("a hit script which only waits for itself runs beside the game (flag 0x8000 in its index)", async () => {
    const wait = { id: "w", command: "EVENT_WAIT", args: { time: 0.5 } };
    const text = { id: "t", command: "EVENT_TEXT", args: { text: ["Hi"] } };
    const shake = { id: "s", command: "EVENT_CAMERA_SHAKE", args: { time: 0.5 } };
    const { out } = await compile(
      project(
        [sheet("p", 1), sheet("npc", 1)],
        actors(1, "npc", {
          collisionGroup: "1",
          hit1Script: [wait],
          hit2Script: [wait, text],
          hit3Script: [shake],
        })
      )
    );
    const actor = out.stats.sceneBlobs[0].slice(20, 39);
    const idx = (at) => actor[at] | (actor[at + 1] << 8);
    expect(idx(11) & 0x8000).toBe(0x8000);
    expect(idx(13) & 0x8000).toBe(0); // a dialogue waits for the box
    expect(idx(15) & 0x8000).toBe(0); // a camera shake for the shake
  });

  test("Set Animation State refers to the project's state names", async () => {
    const { out } = await compile(
      project([sheet("p", 1, ["", "Jump"])], [], [
        {
          id: "e1",
          command: "EVENT_ACTOR_SET_STATE",
          args: { actorId: "player", spriteStateId: "Jump" },
        },
      ])
    );
    const script = out.stats.scriptBytes[0];
    // then the scene's automatic Fade In (nothing here waits for it) and END
    expect(script.slice(-5)).toEqual([0x7c, 1, 0x0d, 1, 0]);
    // two states in the player's slot
    const { data } = out.stats.sceneSprites[0];
    expect(data[(data[1] | (data[2] << 8)) + 4]).toBe(2);
  });

  test("a scene holds more than 8 sprite sheets, and warns past 32", async () => {
    const many = Array.from({ length: 34 }, (_, i) => sheet(`s${i}`, 1));
    const people = (count) =>
      many.slice(1, count).map((s, i) => actors(1, s.id)[0]);

    const twelve = await compile(project(many.slice(0, 12), people(12)));
    expect(twelve.out.stats.sceneSpriteIds[0].length).toBe(12);

    const tooMany = await compile(project(many, people(34)));
    expect(tooMany.out.stats.sceneSpriteIds[0].length).toBe(32);
    expect(tooMany.warnings.some((w) => /more than 32 sprite/.test(w))).toBe(
      true
    );
  });
});

describe("compileSnesData - scene_type (v2 M5a genre dispatch)", () => {
  const baseProject = {
    settings: { target: "snes", startSceneId: "s0", startX: 1, startY: 1 },
    backgrounds: [{ id: "bg", filename: "placeholder.png", width: 20, height: 18 }],
    variables: [],
    scenes: [
      { id: "s0", name: "topdown", type: "0", backgroundId: "bg", width: 20, height: 18, actors: [], triggers: [], script: [] },
      { id: "s1", name: "platform", type: "1", backgroundId: "bg", width: 20, height: 18, actors: [], triggers: [], script: [] },
      { id: "s2", name: "adventure", type: "2", backgroundId: "bg", width: 20, height: 18, actors: [], triggers: [], script: [] },
      { id: "s3", name: "shmup", type: "3", backgroundId: "bg", width: 20, height: 18, actors: [], triggers: [], script: [] },
      { id: "s4", name: "pointnclick", type: "4", backgroundId: "bg", width: 20, height: 18, actors: [], triggers: [], script: [] },
    ],
  };

  test("each scene's type string becomes the scene blob's byte 7", async () => {
    const out = await compileSnesData(baseProject, {
      projectRoot: PROJECT_DIR,
      warnings: () => {},
    });
    expect(out.stats.sceneBlobs.map((b) => b[7])).toEqual([0, 1, 2, 3, 4]);
  });

  test("a scene with no type field defaults to 0 (Top Down)", async () => {
    const project = {
      ...baseProject,
      scenes: [{ ...baseProject.scenes[0], type: undefined }],
    };
    const out = await compileSnesData(project, {
      projectRoot: PROJECT_DIR,
      warnings: () => {},
    });
    expect(out.stats.sceneBlobs[0][7]).toBe(0);
  });
});

describe("compileSnesData - too many actors in one scene (v4 fix)", () => {
  // v4 fix (user-found, code review: "can scene_num_actors be >=
  // MAX_ACTORS?"): scene.actors.length is written into the scene blob
  // unclamped - nothing here ever stopped a scene compiling with more
  // actors than the engine can load (SceneInit's own i < MAX_ACTORS guard,
  // scene.c, silently drops the rest rather than corrupting memory, which
  // is worse for being silent). This warning is the only thing that
  // surfaces the problem during an actual build - the World editor's own
  // per-scene hint (SceneInfo.js) is editor-time only, never seen if this
  // scene isn't the one open when a build happens.
  const PROJECT_ROOT = Path.join(__dirname, "..", "..", "projects", "Test_ActorInvoke");
  const makeProject = (actorCount) => ({
    settings: { target: "snes", startSceneId: "s", startX: 0, startY: 0 },
    backgrounds: [{ id: "bg", filename: "placeholder.png", width: 20, height: 18 }],
    spriteSheets: [{ id: "npc", filename: "signpost.png", numFrames: 1 }],
    variables: [],
    scenes: [
      {
        id: "s",
        name: "Too Many Actors",
        backgroundId: "bg",
        width: 20,
        height: 18,
        actors: Array.from({ length: actorCount }, (_, i) => ({
          id: `a${i}`,
          x: 1,
          y: 1,
          spriteSheetId: "npc",
          script: [],
        })),
        triggers: [],
        script: [],
      },
    ],
  });

  test("exactly at the real capacity (maxActors) does not warn", async () => {
    const warnings = [];
    await compileSnesData(makeProject(snesTarget.maxActors), {
      projectRoot: PROJECT_ROOT,
      warnings: (m) => warnings.push(m),
    });
    expect(warnings.some((w) => w.includes("actors"))).toBe(false);
  });

  test("one over the real capacity warns, naming the scene and the real limit", async () => {
    const warnings = [];
    await compileSnesData(makeProject(snesTarget.maxActors + 1), {
      projectRoot: PROJECT_ROOT,
      warnings: (m) => warnings.push(m),
    });
    expect(
      warnings.some(
        (w) => w.includes("Too Many Actors") && w.includes(String(snesTarget.maxActors))
      )
    ).toBe(true);
  });
});

describe("compileSnesData - banded parallax scrolling (M6, v4)", () => {
  // screenTileHeight (targets/snes.js) is 28 tiles = 224 scanlines (NTSC).
  const w = 20;
  const h = 18;

  const baseProject = (parallax) => ({
    _version: "2.0.0",
    _release: "6",
    settings: { target: "snes", startSceneId: "s0", startX: 0, startY: 0 },
    backgrounds: [{ id: "bg", filename: "placeholder.png", width: w, height: h }],
    variables: [],
    scenes: [
      {
        id: "s0",
        name: "parallaxTest",
        backgroundId: "bg",
        width: w,
        height: h,
        actors: [],
        triggers: [],
        script: [],
        parallax,
      },
    ],
  });

  test("no parallax field emits an all-zero [6] table", async () => {
    const out = await compileSnesData(baseProject(undefined), {
      projectRoot: PROJECT_DIR,
      warnings: () => {},
    });
    expect(out.stats.sceneBlobs[0].slice(8, 14)).toEqual([0, 0, 0, 0, 0, 0]);
  });

  test("layer heights convert to scanlines and the last layer fills the rest of the screen", async () => {
    const out = await compileSnesData(
      baseProject([
        { height: 4, speed: 2 },
        { height: 6, speed: 1 },
      ]),
      {
        projectRoot: PROJECT_DIR,
        warnings: () => {},
      }
    );
    const table = out.stats.sceneBlobs[0].slice(8, 14);
    // layer 0: 4 tiles * 8 = 32 lines, shift 2
    // layer 1 (last): auto-extends to 224 - 32 = 192 lines, shift 1
    expect(table).toEqual([32, 2, 192, 1, 0, 0]);
  });

  test("a negative speed (faster than camera) round-trips as a signed byte", async () => {
    const out = await compileSnesData(baseProject([{ height: 4, speed: -1 }]), {
      projectRoot: PROJECT_DIR,
      warnings: () => {},
    });
    const table = out.stats.sceneBlobs[0].slice(8, 14);
    // Single layer auto-extends to the full screen (224 lines); -1 as an
    // unsigned byte is 0xff (255), matching the engine's (s8) reinterpret.
    expect(table).toEqual([224, 255, 0, 0, 0, 0]);
  });

  test("warns and truncates when more than 3 layers are given", async () => {
    const warnings = [];
    await compileSnesData(
      baseProject([
        { height: 4, speed: 1 },
        { height: 4, speed: 1 },
        { height: 4, speed: 1 },
        { height: 4, speed: 1 },
      ]),
      {
        projectRoot: PROJECT_DIR,
        warnings: (m) => warnings.push(m),
      }
    );
    expect(warnings.some((w2) => /parallax layers/.test(w2))).toBe(true);
  });
});

describe("compileSnesData - per-scene Player Sprite Sheet override (v4)", () => {
  // Reuses Test_Math's real sprite fixtures: actor_animated (6 frames, the
  // project-wide default) and static (1 frame) - frame count is an easy,
  // unambiguous signal that a scene's own override sheet was really loaded
  // into player slot 0, not just the global default every time.
  const PLAYER_DEFAULT_ID = "581d34d0-9591-4e6e-a609-1d94f203b0cd"; // actor_animated, 6 frames
  const OVERRIDE_ID = "daf95270-e30d-423b-9ee7-990ae29f57f6"; // static, 1 frame

  const project = {
    _version: "2.0.0",
    _release: "7",
    settings: {
      target: "snes",
      startSceneId: "s0",
      startX: 0,
      startY: 0,
      playerSpriteSheetId: PLAYER_DEFAULT_ID,
    },
    backgrounds: [
      { id: "bg", filename: "placeholder.png", width: 20, height: 18 },
    ],
    spriteSheets: [
      { id: PLAYER_DEFAULT_ID, filename: "actor_animated.png", type: "actor_animated" },
      { id: OVERRIDE_ID, filename: "static.png", type: "static" },
    ],
    variables: [],
    scenes: [
      {
        id: "s0",
        name: "overridden",
        backgroundId: "bg",
        width: 20,
        height: 18,
        actors: [],
        triggers: [],
        script: [],
        playerSpriteSheetId: OVERRIDE_ID,
      },
      {
        id: "s1",
        name: "usesDefault",
        backgroundId: "bg",
        width: 20,
        height: 18,
        actors: [],
        triggers: [],
        script: [],
      },
    ],
  };

  test("a scene's own playerSpriteSheetId loads into slot 0 instead of the project default", async () => {
    const out = await compileSnesData(project, {
      projectRoot: PROJECT_DIR,
      warnings: () => {},
    });
    expect(out.stats.sceneSpriteIds[0][0]).toBe(OVERRIDE_ID);
    expect(out.stats.sceneSpriteIds[1][0]).toBe(PLAYER_DEFAULT_ID);
    expect(out.stats.sceneSprites[0].data).not.toEqual(
      out.stats.sceneSprites[1].data
    );
  });

  test("no scene falls back to the removed PLAYER_SPRITE_TYPE/_PAL compile-time constants", async () => {
    const out = await compileSnesData(project, {
      projectRoot: PROJECT_DIR,
      warnings: () => {},
    });
    expect(out.assetsH).toContain("PLAYER_SPRITE_SLOT");
    expect(out.assetsH).not.toContain("PLAYER_SPRITE_TYPE");
    expect(out.assetsH).not.toContain("PLAYER_SPRITE_PAL");
  });
});

describe("compileSnesData - Adventure genre Option 1: player collision bounds (v4)", () => {
  // The player's collision box, read by Update_Adventure
  const PLAYER_ID = "581d34d0-9591-4e6e-a609-1d94f203b0cd";

  const baseProject = (spriteSheet) => ({
    _version: "2.0.0",
    _release: "7",
    settings: {
      target: "snes",
      startSceneId: "s0",
      startX: 0,
      startY: 0,
      playerSpriteSheetId: PLAYER_ID,
    },
    backgrounds: [
      { id: "bg", filename: "placeholder.png", width: 20, height: 18 },
    ],
    spriteSheets: [spriteSheet],
    variables: [],
    scenes: [
      {
        id: "s0",
        name: "adventure",
        type: "2", // Adventure
        backgroundId: "bg",
        width: 20,
        height: 18,
        actors: [],
        triggers: [],
        script: [],
      },
    ],
  });

  // The first slot of the scene's sprite data starts with its collision box
  const playerBounds = async (project) => {
    const out = await compileSnesData(project, {
      projectRoot: PROJECT_DIR,
      warnings: () => {},
    });
    const { data } = out.stats.sceneSprites[0];
    const slot = data[1] | (data[2] << 8);
    return data.slice(slot, slot + 4);
  };

  test("authored boundsX/Y/Width/Height compile to the exact signed left/right/top/bottom bytes", async () => {
    // x from the left of the 16px box under the actor, y upwards from its
    // feet: left = 2 - 8, right = left + 9, top = -(3 + 12), bottom = -3 - 1
    expect(
      await playerBounds(
        baseProject({
          id: PLAYER_ID,
          filename: "static.png",
          type: "static",
          boundsX: 2,
          boundsY: 3,
          boundsWidth: 10,
          boundsHeight: 12,
        })
      )
    ).toEqual([250, 3, 241, 252]);
  });

  test("no authored bounds default to a 16x16 box above the actor's feet", async () => {
    expect(
      await playerBounds(
        baseProject({ id: PLAYER_ID, filename: "static.png", type: "static" })
      )
    ).toEqual([248, 7, 240, 255]);
  });
});

describe("compileSnesData - MUSIC_PLAY preload hoist (v4, 'Space Battle' fix)", () => {
  // PVSnesLib's spcLoad/spcPlay (inside MusicPlay()) take dramatically
  // longer to complete the more CPU load is running concurrently - badly
  // enough, in a real Shoot Em Up scene with many active On-Update
  // contexts, to never resolve at all if MUSIC_PLAY runs at its normal
  // position in the script. When a scene's own top-level script
  // unconditionally reaches MUSIC_PLAY, compileSnesData.js hoists it out
  // and records the track index in the scene blob instead -
  // SceneInit calls MusicPlay() with it directly, before the screen
  // unblanks. 0xff = no hoist (today's unchanged behaviour: MUSIC_PLAY
  // compiles normally into the scene's own script bytes).
  const MUSIC_OPCODE = 30; // 0x1e MUSIC_PLAY - script_cmds.c's SCRIPT_CMD_TABLE
  const TRACK_A_ID = "track-a";
  const TRACK_B_ID = "track-b";

  const baseProject = (sceneScript) => ({
    _version: "2.0.0",
    _release: "7",
    settings: {
      target: "snes",
      startSceneId: "s0",
      startX: 0,
      startY: 0,
    },
    backgrounds: [
      { id: "bg", filename: "placeholder.png", width: 20, height: 18 },
    ],
    spriteSheets: [],
    music: [
      { id: TRACK_A_ID, filename: "a.mod" },
      { id: TRACK_B_ID, filename: "b.mod" },
    ],
    variables: [],
    scenes: [
      {
        id: "s0",
        name: "scene",
        backgroundId: "bg",
        width: 20,
        height: 18,
        actors: [],
        triggers: [],
        script: sceneScript,
      },
    ],
  });

  // The scene blob ends with the music preload byte, its loop flag and the
  // has_col_dir flag (these scenes paint no collision tiles)
  const musicPreloadByte = (blob) => blob[blob.length - 3];
  const musicLoopByte = (blob) => blob[blob.length - 2];
  const anyScriptHasMusicOpcode = (out) =>
    out.stats.scriptBytes.some((bytes) => bytes.includes(MUSIC_OPCODE));

  test("MUSIC_PLAY as the scene script's first event hoists to the trailing byte and is removed from the compiled script", async () => {
    const project = baseProject([
      {
        id: "e1",
        command: "EVENT_MUSIC_PLAY",
        args: { musicId: TRACK_B_ID, loop: true },
      },
      { id: "e2", command: "EVENT_END" },
    ]);
    const out = await compileSnesData(project, {
      projectRoot: PROJECT_DIR,
      warnings: () => {},
    });
    const blob = out.stats.sceneBlobs[0];
    expect(musicPreloadByte(blob)).toBe(1); // track-b is index 1
    expect(anyScriptHasMusicOpcode(out)).toBe(false);
  });

  test.each([
    [{ loop: true }, 1],
    [{ loop: false }, 0],
    [{}, 1],
  ])("a hoisted MUSIC_PLAY keeps its Loop box (%j)", async (args, expected) => {
    const project = baseProject([
      {
        id: "e1",
        command: "EVENT_MUSIC_PLAY",
        args: { musicId: TRACK_A_ID, ...args },
      },
      { id: "e2", command: "EVENT_END" },
    ]);
    const out = await compileSnesData(project, {
      projectRoot: PROJECT_DIR,
      warnings: () => {},
    });
    const blob = out.stats.sceneBlobs[0];
    expect(musicPreloadByte(blob)).toBe(0);
    expect(musicLoopByte(blob)).toBe(expected);
  });

  test("MUSIC_PLAY after a conditional (IF_TRUE) does not hoist - compiles normally", async () => {
    const project = baseProject([
      {
        id: "e1",
        command: "EVENT_IF_TRUE",
        args: { variable: "0" },
        children: {
          true: [],
          false: [],
        },
      },
      {
        id: "e2",
        command: "EVENT_MUSIC_PLAY",
        args: { musicId: TRACK_A_ID, loop: true },
      },
      { id: "e3", command: "EVENT_END" },
    ]);
    const out = await compileSnesData(project, {
      projectRoot: PROJECT_DIR,
      warnings: () => {},
    });
    const blob = out.stats.sceneBlobs[0];
    expect(musicPreloadByte(blob)).toBe(0xff);
    expect(anyScriptHasMusicOpcode(out)).toBe(true);
  });

  test("the real Space Battle shape - a custom event wrapping SET_INPUT_SCRIPT, MUSIC_PLAY as a later sibling - still hoists", async () => {
    const project = baseProject([
      {
        id: "e1",
        command: "EVENT_CALL_CUSTOM_EVENT",
        args: { customEventId: "weapons" },
        children: {
          script: [
            {
              id: "e1a",
              command: "EVENT_SET_INPUT_SCRIPT",
              args: { input: ["a"] },
              children: {
                true: [{ id: "e1a1", command: "EVENT_END" }],
                false: [],
              },
            },
            { id: "e1b", command: "EVENT_END" },
          ],
        },
      },
      {
        id: "e2",
        command: "EVENT_ACTOR_SET_MOVEMENT_SPEED",
        args: { actorId: "$self$", speed: 0 },
      },
      {
        id: "e3",
        command: "EVENT_MUSIC_PLAY",
        args: { musicId: TRACK_A_ID, loop: true },
      },
      { id: "e4", command: "EVENT_END" },
    ]);
    const out = await compileSnesData(project, {
      projectRoot: PROJECT_DIR,
      warnings: () => {},
    });
    const blob = out.stats.sceneBlobs[0];
    expect(musicPreloadByte(blob)).toBe(0); // track-a is index 0
    expect(anyScriptHasMusicOpcode(out)).toBe(false);
  });
});

describe("compileSnesData - automatic fade in", () => {
  const FADE_IN = 0x0d;
  const WAIT = 0x0b;
  const wait = { id: "w", command: "EVENT_WAIT", args: { time: 0.5 } };
  const fadeIn = { id: "f", command: "EVENT_FADE_IN", args: { speed: 4 } };

  const compileScene = async (scene) => {
    const out = await compileSnesData(
      {
        _version: "2.0.0",
        _release: "7",
        settings: { target: "snes", startSceneId: "s0", startX: 0, startY: 0 },
        backgrounds: [
          { id: "bg", filename: "placeholder.png", width: 20, height: 18 },
        ],
        spriteSheets: [],
        variables: [],
        scenes: [
          {
            id: "s0",
            name: "scene",
            backgroundId: "bg",
            width: 20,
            height: 18,
            actors: [],
            triggers: [],
            script: [wait],
            ...scene,
          },
        ],
      },
      { projectRoot: PROJECT_DIR, warnings: () => {} }
    );
    return out.stats.scriptBytes[0];
  };

  test("is added at speed 1 before the first waiting event", async () => {
    const script = await compileScene({});
    expect(script.slice(0, 3)).toEqual([FADE_IN, 1, WAIT]);
  });

  test("takes the speed of the scene", async () => {
    const script = await compileScene({ autoFadeSpeed: 3 });
    expect(script.slice(0, 2)).toEqual([FADE_IN, 3]);
  });

  test("is not added when disabled", async () => {
    const script = await compileScene({ autoFadeSpeed: null });
    expect(script[0]).toBe(WAIT);
  });

  test("is not added to a script which fades in itself", async () => {
    const script = await compileScene({ script: [fadeIn, wait] });
    expect(script.slice(0, 3)).toEqual([FADE_IN, 4, WAIT]);
  });

  test("goes before a waiting event of an actor's start script", async () => {
    const script = await compileScene({
      script: [],
      actors: [
        { id: "a", x: 1, y: 1, startScript: [wait, { command: "EVENT_END" }] },
      ],
    });
    expect(script.slice(0, 3)).toEqual([FADE_IN, 1, WAIT]);
  });

  test("an empty script still fades in", async () => {
    const script = await compileScene({ script: [] });
    expect(script).toEqual([FADE_IN, 1, 0]);
  });
});

describe("compileSnesData - BG-above-OBJ priority tiles (M7, v4)", () => {
  const w = 20;
  const h = 18;

  const baseProject = (collisions) => ({
    _version: "2.0.0",
    _release: "6",
    settings: { target: "snes", startSceneId: "s0", startX: 0, startY: 0 },
    backgrounds: [{ id: "bg", filename: "placeholder.png", width: w, height: h }],
    variables: [],
    scenes: [
      {
        id: "s0",
        name: "priorityTest",
        backgroundId: "bg",
        width: w,
        height: h,
        actors: [],
        triggers: [],
        script: [],
        collisions,
      },
    ],
  });

  test("a scene with no priority tiles gets a null (shared tilemap) entry", async () => {
    const out = await compileSnesData(baseProject(new Array(w * h).fill(0)), {
      projectRoot: PROJECT_DIR,
      warnings: () => {},
    });
    expect(out.assetsC).toMatch(
      /const unsigned char \*const scene_bg_map_ptrs\[1\] = \{\s*0\s*\};/
    );
    expect(Object.keys(out.assetsData)).not.toContain("scene_bgmap_0_data.as");
  });

  test("a painted priority tile gets its own tilemap override with the BG_TIL_PRIO bit set", async () => {
    const collisions = new Array(w * h).fill(0);
    // tile (tx=3, ty=1) -> collision index 1*20+3 = 23
    collisions[23] = TILE_PROP_PRIORITY;
    const out = await compileSnesData(baseProject(collisions), {
      projectRoot: PROJECT_DIR,
      warnings: () => {},
    });
    expect(out.assetsC).toMatch(
      /const unsigned char \*const scene_bg_map_ptrs\[1\] = \{\s*scene_bgmap_0\s*\};/
    );
    const asFile = out.assetsData["scene_bgmap_0_data.as"];
    expect(asFile).toBeDefined();
    // A background at or under 32x32 (w=20 here) fits a single, always-
    // 32-wide SC_32x32 hardware screen - real stride is 32 regardless of
    // the background's own real width, not w itself (a background this
    // small never needs the SC_64x64 four-screen layout at all). tile
    // (3,1) -> byte offset (1*32+3)*2 = 70, high byte (offset 71) should
    // have bit 0x20 set ((1<<13)>>8 - see compileSnesData.js's
    // BG_TIL_PRIO_HI).
    const dbMatch = asFile.match(/scene_bgmap_0:\n([\s\S]*?)\n\.ends/);
    expect(dbMatch).not.toBeNull();
    const bytes = dbMatch[1]
      .split(/\r?\n/)
      .map((line) => line.replace(/^\.db\s*/, "").trim())
      .filter(Boolean)
      .join(",")
      .split(",")
      .map((v) => parseInt(v.trim(), 10));
    expect(bytes[71] & 0x20).toBe(0x20);
  });
});

describe("compileSnesData - Engine Fields (v4)", () => {
  test("an untouched field compiles to its engine.json defaultValue", async () => {
    const project = loadProject();
    project.engineFieldValues = [];
    const out = await compileSnesData(project, {
      projectRoot: PROJECT_DIR,
      warnings: () => {},
    });
    expect(out.engineFieldsC).toMatch(/topdown_grid @0 = 8/);
    expect(out.engineFieldsC).toMatch(/plat_jump_vel @13 = 16384/);
    expect(out.engineFieldsC).toMatch(/shooter_scroll_speed @21 = 2/);
    // the actual byte(s), not just the doc comment - 16384 = 0x4000,
    // little-endian -> lo=0x00, hi=0x40
    expect(out.engineFieldsC).toMatch(/\s+0, 64, \/\* plat_jump_vel @13 = 16384 \*\//);
  });

  test("a project-chosen value overrides the default", async () => {
    const project = loadProject();
    project.engineFieldValues = [
      { id: "shooter_scroll_speed", value: 4 },
      { id: "topdown_grid", value: 16 },
    ];
    const out = await compileSnesData(project, {
      projectRoot: PROJECT_DIR,
      warnings: () => {},
    });
    expect(out.engineFieldsC).toMatch(/shooter_scroll_speed @21 = 4/);
    expect(out.engineFieldsC).toMatch(/topdown_grid @0 = 16/);
    expect(out.engineFieldsC).toMatch(/\s+4, \/\* shooter_scroll_speed @21 = 4 \*\//);
    expect(out.engineFieldsC).toMatch(/\s+16, \/\* topdown_grid @0 = 16 \*\//);
    // an untouched field alongside the overridden ones still falls back to
    // its own default, not some shared/reset value
    expect(out.engineFieldsC).toMatch(/plat_jump_vel @13 = 16384/);
  });
});

describe("compileSnesData - oversized background warning (v4)", () => {
  // user-found: this warning still fired for sample_town (56x56 tiles) even
  // after targets/snes.js's maxBackgroundWidth/Height was raised to 512px -
  // it turned out to be a second, independent check hardcoded to the old
  // pre-SC_64x64 32-tile limit. Uses the real snesgbs2 template (its own
  // real PNG files on disk), not a synthetic fixture, since the bug is
  // specifically about real background dimensions.
  const SNESGBS2_DIR = Path.join(
    __dirname,
    "..",
    "..",
    "..",
    "appData",
    "templates",
    "snesgbs2"
  );

  test("a background within the real 64-tile cap does not warn", async () => {
    const project = JSON.parse(
      fs.readFileSync(Path.join(SNESGBS2_DIR, "project.gbsproj"), "utf8")
    );
    const warnings = [];
    await compileSnesData(project, {
      projectRoot: SNESGBS2_DIR,
      warnings: (w) => warnings.push(w),
    });
    expect(warnings.some((w) => w.includes("sample_town"))).toBe(false);
  });

  // v4 fix (user-found: real projects using real horizontal streaming -
  // leaving_earth.png 255 tiles, platform_path.png 161, parallax.png 80 -
  // still got a "not supported" warning that was simply wrong once
  // streaming existed to genuinely support them). Width's real ceiling is
  // now 255 tiles (bg_map_w[]'s own u8 storage limit, not a guess) -
  // nothing at or under that should warn, regardless of how wide the
  // *screen* is.
  test("a background over 64 tiles wide no longer warns, now that streaming supports it", async () => {
    const project = JSON.parse(
      fs.readFileSync(Path.join(SNESGBS2_DIR, "project.gbsproj"), "utf8")
    );
    const warnings = [];
    await compileSnesData(project, {
      projectRoot: SNESGBS2_DIR,
      warnings: (w) => warnings.push(w),
    });
    expect(warnings.some((w) => w.includes("leaving_earth"))).toBe(false);
    expect(warnings.some((w) => w.includes("platform_path"))).toBe(false);
    expect(warnings.some((w) => w.includes("parallax"))).toBe(false);
  });

  // Height has no streaming equivalent - SC_64x64's own VRAM ceiling is
  // still a real, unaddressed wall on that axis, so the warning should
  // still fire there. Synthetic fixture (no real 65-tile-tall PNG exists
  // in this project) - matches this file's own established pattern for
  // dimension-focused tests elsewhere.
  test("a background over 64 tiles tall still warns - no vertical streaming exists", async () => {
    const projectRoot = fs.mkdtempSync(Path.join(os.tmpdir(), "gbs-tallbg-"));
    fs.ensureDirSync(Path.join(projectRoot, "assets", "backgrounds"));
    const png = new PNG({ width: 32 * 8, height: 65 * 8 });
    png.data.fill(255);
    fs.writeFileSync(
      Path.join(projectRoot, "assets", "backgrounds", "tall.png"),
      PNG.sync.write(png)
    );

    const project = {
      settings: { target: "snes", startSceneId: "s", startX: 0, startY: 0 },
      backgrounds: [{ id: "bg", filename: "tall.png", width: 32, height: 65 }],
      variables: [],
      scenes: [
        {
          id: "s",
          name: "s",
          backgroundId: "bg",
          width: 32,
          height: 65,
          actors: [],
          triggers: [],
          script: [],
        },
      ],
    };
    const warnings = [];
    await compileSnesData(project, {
      projectRoot,
      warnings: (w) => warnings.push(w),
    });
    fs.removeSync(projectRoot);
    expect(warnings.some((w) => w.includes("not supported"))).toBe(true);
  });

  // Horizontal background streaming (v4): a background over 64 tiles wide
  // gets a second, complete (unclamped) flat tilemap in ROM
  // (bg_fullmap_ptrs) for scene.c's SceneStreamBackground to stream new
  // columns from as the camera scrolls past the initial 64-tile VRAM
  // window - see the plan's real Mesen verification (Space Battle's
  // starfield scrolling all the way to reveal the Earth/moon art far along
  // the 255-tile background). A background within the cap gets a null (0)
  // entry - nothing to stream, matching every other background.
  test("a background over 64 tiles wide gets a real bg_fullmap_ptrs entry with its complete tilemap", async () => {
    const project = JSON.parse(
      fs.readFileSync(Path.join(SNESGBS2_DIR, "project.gbsproj"), "utf8")
    );
    const leavingEarthIndex = project.backgrounds.findIndex(
      (b) => b.filename === "leaving_earth.png"
    );
    const sampleTownIndex = project.backgrounds.findIndex(
      (b) => b.filename === "sample_town.png"
    );
    expect(leavingEarthIndex).toBeGreaterThanOrEqual(0);
    expect(sampleTownIndex).toBeGreaterThanOrEqual(0);
    const out = await compileSnesData(project, {
      projectRoot: SNESGBS2_DIR,
      warnings: () => {},
    });
    const ptrsMatch = out.assetsC.match(
      /const unsigned char \*const bg_fullmap_ptrs\[\d+\] = \{\n([\s\S]*?)\n\};/
    );
    expect(ptrsMatch).toBeTruthy();
    const ptrs = ptrsMatch[1].split(",\n").map((s) => s.trim());
    expect(ptrs[leavingEarthIndex]).toBe(`bg${leavingEarthIndex}_fullmap`);
    expect(ptrs[sampleTownIndex]).toBe("0");

    // the extern declaration in assets.h carries the real array size -
    // confirms the fullmap is the *complete* 255x28 tilemap (14280 bytes),
    // not clamped to the 64x64 VRAM window like bg<i>_map is.
    expect(out.assetsH).toMatch(
      new RegExp(`bg${leavingEarthIndex}_fullmap\\[${255 * 28 * 2}\\]`)
    );
    expect(out.assetsData[`bg${leavingEarthIndex}_data.as`]).toMatch(
      new RegExp(`bg${leavingEarthIndex}_fullmap:`)
    );
  });

  // Map Engine streaming (v4): a background needing streaming also gets
  // PVSnesLib's own mapLoad() data (bg_mapdata_ptrs/bg_metatiles_ptrs) -
  // scene.c's SceneInit picks this path at runtime instead of
  // SceneStreamBackground for any scene with no active parallax (see the
  // plan). A background within the cap gets a null (0) entry on both
  // tables, same convention as bg_fullmap_ptrs above.
  test("a background over 64 tiles wide gets real bg_mapdata_ptrs/bg_metatiles_ptrs entries, a smaller one gets null", async () => {
    const project = JSON.parse(
      fs.readFileSync(Path.join(SNESGBS2_DIR, "project.gbsproj"), "utf8")
    );
    const leavingEarthIndex = project.backgrounds.findIndex(
      (b) => b.filename === "leaving_earth.png"
    );
    const sampleTownIndex = project.backgrounds.findIndex(
      (b) => b.filename === "sample_town.png"
    );
    expect(leavingEarthIndex).toBeGreaterThanOrEqual(0);
    expect(sampleTownIndex).toBeGreaterThanOrEqual(0);
    const out = await compileSnesData(project, {
      projectRoot: SNESGBS2_DIR,
      warnings: () => {},
    });

    const mapdataMatch = out.assetsC.match(
      /const unsigned char \*const bg_mapdata_ptrs\[\d+\] = \{\n([\s\S]*?)\n\};/
    );
    const metatilesMatch = out.assetsC.match(
      /const unsigned char \*const bg_metatiles_ptrs\[\d+\] = \{\n([\s\S]*?)\n\};/
    );
    expect(mapdataMatch).toBeTruthy();
    expect(metatilesMatch).toBeTruthy();
    const mapdataPtrs = mapdataMatch[1].split(",\n").map((s) => s.trim());
    const metatilesPtrs = metatilesMatch[1].split(",\n").map((s) => s.trim());

    expect(mapdataPtrs[leavingEarthIndex]).toBe(`bg${leavingEarthIndex}_mapdata`);
    expect(metatilesPtrs[leavingEarthIndex]).toBe(`bg${leavingEarthIndex}_metatiles`);
    expect(mapdataPtrs[sampleTownIndex]).toBe("0");
    expect(metatilesPtrs[sampleTownIndex]).toBe("0");

    // header bytes: width_px/height_px as u16 LE, matching the real
    // leaving_earth.png tile dimensions (255 tiles wide, 28 tall, *8px).
    // Its own section, separate from bg<i>_data.as (see compileSnesData.js -
    // bundled together, a wide background's full set of sub-arrays
    // routinely exceeds the 32 KB single-bank "superfree" ceiling).
    const mapdataText = out.assetsData[`bg${leavingEarthIndex}_mapengine_data.as`];
    expect(mapdataText).toMatch(new RegExp(`bg${leavingEarthIndex}_mapdata:`));
    const body = mapdataText.match(
      new RegExp(`bg${leavingEarthIndex}_mapdata:\\n([\\s\\S]*?)\\n\\.ends`)
    )[1];
    const bytes = [];
    body.split("\n").forEach((line) => {
      const m = line.match(/^\.db (.+)$/);
      if (m) m[1].split(",").forEach((n) => bytes.push(parseInt(n.trim(), 10)));
    });
    const widthPx = bytes[0] | (bytes[1] << 8);
    const heightPx = bytes[2] | (bytes[3] << 8);
    expect(widthPx).toBe(255 * 8);
    expect(heightPx).toBe(28 * 8);

    // metatiles/tilesprop are always emitted at their full fixed DMA size
    // (mapLoad reads the whole table regardless of real tile count).
    expect(out.assetsH).toMatch(
      new RegExp(`bg${leavingEarthIndex}_metatiles\\[${METATILE_DEF_WORDS * 2}\\]`)
    );
    expect(out.assetsH).toMatch(
      new RegExp(`mapengine_tilesprop\\[${METATILE_PROP_WORDS * 2}\\]`)
    );
    expect(out.assetsData["mapengine_tilesprop_data.as"]).toMatch(/mapengine_tilesprop:/);
  });

  // v4 fix, found while scoping background streaming: the two tests above
  // only ever checked whether the *warning* fired - neither actually
  // verified the tilemap DATA itself was complete or correctly laid out.
  // sample_town.png is 56x56 tiles (comfortably between 32 and the 64-tile
  // warning threshold, so it never warned) but bgTables' map-building loop
  // was hardcoded to 32x32, silently dropping everything past that corner.
  // A background this size (over 32 in both dimensions) needs the real
  // SC_64x64 four-screen VRAM layout (see mapByteIndex/usesQuadrants),
  // which always allocates the full 64x64-tile buffer regardless of the
  // source image's exact size - so the fixed expectation here is 8192
  // bytes (64*64*2), not 56*56*2.
  test("a background between 32 and 64 tiles wide compiles a full 64x64 (SC_64x64) tilemap, not a 32x32 corner", async () => {
    const project = JSON.parse(
      fs.readFileSync(Path.join(SNESGBS2_DIR, "project.gbsproj"), "utf8")
    );
    const bgIndex = project.backgrounds.findIndex(
      (b) => b.filename === "sample_town.png"
    );
    expect(bgIndex).toBeGreaterThanOrEqual(0);
    const out = await compileSnesData(project, {
      projectRoot: SNESGBS2_DIR,
      warnings: () => {},
    });
    const lenMatch = out.assetsC.match(/bg_maps_len\[\d+\] = \{ ([^}]+) \};/);
    expect(lenMatch).toBeTruthy();
    const lens = lenMatch[1].split(",").map((s) => parseInt(s.trim(), 10));
    // was hardcoded to 2048 (32x32x2) before the fix.
    expect(lens[bgIndex]).toBe(64 * 64 * 2);
  });

  // The real SC_64x64 hardware layout (found via a real Mesen spike: a
  // background half blue/half red with the seam on tile column 32 - the
  // right half showed up scrambled into the wrong row instead of a clean
  // vertical split). A BG tilemap over 32 tiles in either dimension is
  // built from four 32x32-tile "screens" (TL/TR/BL/BR) at VRAM word
  // offsets 0x000/0x400/0x800/0xC00 - NOT one flat w-wide row-major array.
  // spike48.png is 48x2 tiles, solid blue for columns 0-31 (screen TL) and
  // solid red for columns 32-47 (screen TR, real SNES word offset 0x400 =
  // byte offset 2048) - this proves the actual quadrant jump, not just a
  // stride number.
  test("a background over 32 tiles wide places column 32 at the real SC_64x64 top-right-screen VRAM offset", async () => {
    const project = {
      _version: "2.0.0",
      _release: "7",
      settings: { target: "snes", startSceneId: "s0", startX: 0, startY: 0 },
      backgrounds: [{ id: "bg", filename: "spike48.png", width: 48, height: 2 }],
      spriteSheets: [],
      variables: [],
      scenes: [
        {
          id: "s0",
          name: "spike",
          backgroundId: "bg",
          width: 48,
          height: 2,
          actors: [],
          triggers: [],
          script: [],
        },
      ],
    };
    const out = await compileSnesData(project, {
      projectRoot: PROJECT_DIR,
      warnings: () => {},
    });
    const text = out.assetsData["bg0_data.as"];
    const body = text.match(/bg0_map:\n([\s\S]*?)\n\.ends/)[1];
    const bytes = [];
    body.split("\n").forEach((line) => {
      const m = line.match(/^\.db (.+)$/);
      if (m) m[1].split(",").forEach((n) => bytes.push(parseInt(n.trim(), 10)));
    });
    const tileAt = (byteOffset) => bytes[byteOffset] | (bytes[byteOffset + 1] << 8);
    const blueTile = tileAt(0); // (tx=0,ty=0) - screen TL, byte 0
    const blueTileEdge = tileAt(31 * 2); // (tx=31,ty=0) - still screen TL
    const redTile = tileAt(2048); // (tx=32,ty=0) - screen TR starts at word 0x400 = byte 2048
    const redTileEdge = tileAt(2048 + 15 * 2); // (tx=47,ty=0) - last real red column
    expect(blueTile).toBe(blueTileEdge);
    expect(redTile).toBe(redTileEdge);
    expect(blueTile).not.toBe(redTile);
    // The naive (wrong) flat-stride byte offset for (tx=32,ty=0) would be
    // 32*2=64, not 2048 - assert the flat position is NOT where the red
    // tile actually landed (still blue, since (tx=32,ty=1) in a flat
    // layout - now genuinely part of screen TL's own row 1).
    expect(tileAt(64)).not.toBe(redTile);
  });

  // Same root cause as the two tests above, a second, independent site
  // that has now been wrong twice: first a hardcoded 32-wide stride, then
  // (this test's own earlier version) a flat w-wide stride that didn't
  // account for the real four-screen layout either - a priority tile in
  // the TR screen used to land inside what hardware reads as TL's own data
  // instead. Now shares mapByteIndex with the map builder (see
  // compileSnesData.js) so the two can't drift apart again.
  test("a priority tile in the top-right SC_64x64 screen lands at the real quadrant offset, not a flat stride", async () => {
    const collisions = new Array(40 * 4).fill(0);
    // tx=35 (screen TR, local x=3), ty=1 (still screen row 1, local y=1).
    collisions[1 * 40 + 35] = TILE_PROP_PRIORITY;
    const project = {
      _version: "2.0.0",
      _release: "7",
      settings: { target: "snes", startSceneId: "s0", startX: 0, startY: 0 },
      backgrounds: [{ id: "bg-wide", filename: "wide40.png", width: 40, height: 4 }],
      spriteSheets: [],
      variables: [],
      scenes: [
        {
          id: "s0",
          name: "wide",
          backgroundId: "bg-wide",
          width: 40,
          height: 4,
          actors: [],
          triggers: [],
          script: [],
          collisions,
        },
      ],
    };
    const out = await compileSnesData(project, {
      projectRoot: PROJECT_DIR,
      warnings: () => {},
    });
    const text = out.assetsData["scene_bgmap_0_data.as"];
    expect(text).toBeDefined();
    const body = text.match(/scene_bgmap_0:\n([\s\S]*?)\n\.ends/)[1];
    const bytes = [];
    body.split("\n").forEach((line) => {
      const m = line.match(/^\.db (.+)$/);
      if (m) m[1].split(",").forEach((n) => bytes.push(parseInt(n.trim(), 10)));
    });
    // screen TR starts at word 0x400 (byte 2048); local (lx=3,ly=1) within
    // it -> word 1*32+3=35 -> byte (1024+35)*2=2118, high byte 2119.
    expect(bytes[2119] & 0x20).toBe(0x20);
    // the old flat 40-wide-stride guess: (1*40+35)*2+1 = 151 - must NOT be
    // where the bit actually landed.
    expect(bytes[151] & 0x20).toBe(0);
  });
});

describe("compileSnesData - runtime sprite-swap events get a real slot (v4 fix)", () => {
  // user-found: a sheet referenced *only* via EVENT_ACTOR_SET_SPRITE/
  // EVENT_PLAYER_SET_SPRITE (not any actor's own default sheet, not a
  // projectile/weapon event) used to stay unloaded (0xff slot) - the scanner
  // that feeds sceneSpriteIds only ever looked at LAUNCH_PROJECTILE/
  // WEAPON_ATTACK and avatarId. This is exactly the shape a "named animation
  // state" (a dedicated alternate-look sheet, switched to only via a swap
  // event) needs to work.
  const DEFAULT_ID = "581d34d0-9591-4e6e-a609-1d94f203b0cd"; // actor_animated, 6 frames
  const SWAP_ONLY_ID = "swap-only-sheet";

  const baseProject = {
    _version: "2.0.0",
    _release: "7",
    settings: {
      target: "snes",
      startSceneId: "s0",
      startX: 0,
      startY: 0,
      playerSpriteSheetId: DEFAULT_ID,
    },
    backgrounds: [
      { id: "bg", filename: "placeholder.png", width: 20, height: 18 },
    ],
    spriteSheets: [
      { id: DEFAULT_ID, filename: "actor_animated.png", type: "actor_animated" },
      { id: SWAP_ONLY_ID, filename: "actor.png", type: "actor" },
    ],
    variables: [],
  };

  const sceneWithSwapEvent = (command) => ({
    ...baseProject,
    scenes: [
      {
        id: "s0",
        name: "swap",
        backgroundId: "bg",
        width: 20,
        height: 18,
        actors: [
          {
            id: "a0",
            spriteSheetId: DEFAULT_ID,
            x: 0,
            y: 0,
            script: [
              {
                id: "ev0",
                command,
                args: {
                  actorId: command === "EVENT_ACTOR_SET_SPRITE" ? "a0" : undefined,
                  spriteSheetId: SWAP_ONLY_ID,
                },
              },
            ],
          },
        ],
        triggers: [],
        script: [],
      },
    ],
  });

  test("EVENT_ACTOR_SET_SPRITE's own target sheet gets a real (non-0xff) slot", async () => {
    const out = await compileSnesData(sceneWithSwapEvent("EVENT_ACTOR_SET_SPRITE"), {
      projectRoot: PROJECT_DIR,
      warnings: () => {},
    });
    const swapOnlyIndex = baseProject.spriteSheets.findIndex((s) => s.id === SWAP_ONLY_ID);
    expect(out.stats.sceneSlotForIndex[0][swapOnlyIndex]).not.toBe(0xff);
  });

  test("EVENT_PLAYER_SET_SPRITE's own target sheet gets a real (non-0xff) slot", async () => {
    const out = await compileSnesData(sceneWithSwapEvent("EVENT_PLAYER_SET_SPRITE"), {
      projectRoot: PROJECT_DIR,
      warnings: () => {},
    });
    const swapOnlyIndex = baseProject.spriteSheets.findIndex((s) => s.id === SWAP_ONLY_ID);
    expect(out.stats.sceneSlotForIndex[0][swapOnlyIndex]).not.toBe(0xff);
  });

});
// v4 fix (user-found: a real Shoot Em Up scene - 15 enemies each firing
// EVENT_LAUNCH_PROJECTILE from their own Actor.updateScript ("On Update"
// tab) - warned "Projectile sprite sheet not loaded in this scene" for
// every single one, and the projectile silently fell back to slot 0 (the
// player) at runtime instead of its own real graphic). The scanner that
// feeds a scene's own OBJ sprite pool (sceneRuntimeSpriteIds, upstream of
// _projectileSpriteSlot in scriptBuilder.js) scanned actor.script/
// startScript/hit1-3Script but never actor.updateScript - the one script
// field every one of those 15 real calls actually lived in.
describe("compileSnesData - EVENT_LAUNCH_PROJECTILE inside an Actor's On Update script gets a real slot (v4 fix)", () => {
  const PROJECTILE_SHEET_ID = "projectile-only-sheet";

  const project = {
    _version: "2.0.0",
    _release: "7",
    settings: { target: "snes", startSceneId: "s0", startX: 0, startY: 0 },
    backgrounds: [{ id: "bg", filename: "placeholder.png", width: 20, height: 18 }],
    spriteSheets: [{ id: PROJECTILE_SHEET_ID, filename: "actor.png", type: "actor" }],
    variables: [],
    scenes: [
      {
        id: "s0",
        name: "shmup",
        backgroundId: "bg",
        width: 20,
        height: 18,
        actors: [
          {
            id: "a0",
            x: 0,
            y: 0,
            updateScript: [
              {
                id: "ev0",
                command: "EVENT_LAUNCH_PROJECTILE",
                args: {
                  spriteSheetId: PROJECTILE_SHEET_ID,
                  actorId: "$self$",
                  direction: { type: "direction", value: "left" },
                  speed: 1,
                  collisionGroup: "1",
                  collisionMask: ["player"],
                },
              },
            ],
          },
        ],
        triggers: [],
        script: [],
      },
    ],
  };

  test("the projectile's sprite sheet is loaded into this scene's own OBJ pool, no fallback warning", async () => {
    const warnings = [];
    const out = await compileSnesData(project, {
      projectRoot: PROJECT_DIR,
      warnings: (w) => warnings.push(w),
    });
    expect(warnings.some((w) => w.includes("Projectile sprite sheet not loaded"))).toBe(false);
    const sheetIndex = project.spriteSheets.findIndex((s) => s.id === PROJECTILE_SHEET_ID);
    expect(out.stats.sceneSlotForIndex[0][sheetIndex]).not.toBe(0xff);
  });
});

describe("compileSnesData - 16 bit variables", () => {
  const PROJECT_ROOT = Path.join(__dirname, "..", "..", "projects", "Test_ActorInvoke");
  const makeProject = (variableCount) => ({
    settings: { target: "snes", startSceneId: "s", startX: 0, startY: 0 },
    backgrounds: [{ id: "bg", filename: "placeholder.png", width: 20, height: 18 }],
    spriteSheets: [{ id: "npc", filename: "signpost.png" }],
    variables: [],
    scenes: [
      {
        id: "s",
        name: "Variables",
        backgroundId: "bg",
        width: 20,
        height: 18,
        actors: [],
        triggers: [],
        script: Array.from({ length: variableCount }, (_, i) => ({
          command: "EVENT_SET_TRUE",
          args: { variable: String(i) },
        })),
      },
    ],
  });

  test("the engine has as many variables as the compiler allows", () => {
    const header = fs.readFileSync(
      Path.join(__dirname, "..", "..", "..", "appData", "src", "snes", "src", "gbs_types.h"),
      "utf8"
    );
    expect(header).toContain(`#define NUM_VARIABLES ${snesTarget.maxVariables}\n`);
  });

  test("accepts every variable of the engine", async () => {
    const out = await compileSnesData(makeProject(snesTarget.maxVariables), {
      projectRoot: PROJECT_ROOT,
      warnings: () => {},
    });
    expect(out.stats.variables).toBe(snesTarget.maxVariables);
  });

  test("stops the build with one variable too many", async () => {
    await expect(
      compileSnesData(makeProject(snesTarget.maxVariables + 1), {
        projectRoot: PROJECT_ROOT,
        warnings: () => {},
      })
    ).rejects.toThrow(/uses 769 variables, more than the 768/);
  });
});

describe("compileSnesData - default font", () => {
  let projectRoot;
  beforeAll(() => {
    projectRoot = fs.mkdtempSync(Path.join(os.tmpdir(), "gbs-fonts-"));
    fs.copySync(PROJECT_DIR, projectRoot);
    fs.ensureDirSync(Path.join(projectRoot, "assets", "fonts"));
    // glyphs of 3 and of 5 pixels, the rest of each 8 pixel cell in magenta
    [3, 5].forEach((width) => {
      const png = new PNG({ width: 128, height: 112 });
      for (let i = 0; i < 128 * 112; i++) {
        const colour = i % 8 < width ? [255, 255, 255] : [255, 0, 255];
        png.data.set([...colour, 255], i * 4);
      }
      fs.writeFileSync(
        Path.join(projectRoot, "assets", "fonts", `w${width}.png`),
        PNG.sync.write(png)
      );
    });
  });
  afterAll(() => fs.removeSync(projectRoot));

  const widthOfLetters = async (defaultFontId) => {
    const project = loadProject();
    const out = await compileSnesData(
      {
        ...project,
        fonts: [
          { id: "three", name: "w3", filename: "w3.png" },
          { id: "five", name: "w5", filename: "w5.png" },
        ],
        settings: { ...project.settings, defaultFontId },
      },
      { projectRoot, warnings: () => {} }
    );
    const widths = out.assetsData["uifont_data.as"]
      .split("ui_font_widths:")[1]
      .match(/\.db ([0-9]+)/)[1];
    return Number(widths);
  };

  test("holds the fonts the texts change to, after the default one", async () => {
    const project = loadProject();
    const scenes = project.scenes.map((scene, i) =>
      i
        ? scene
        : {
            ...scene,
            script: [
              {
                id: "t1",
                command: "EVENT_TEXT",
                args: { text: ["a!F:five!b"] },
              },
            ],
          }
    );
    const out = await compileSnesData(
      {
        ...project,
        scenes,
        fonts: [
          { id: "three", name: "w3", filename: "w3.png" },
          { id: "five", name: "w5", filename: "w5.png" },
        ],
        settings: { ...project.settings, defaultFontId: "three" },
      },
      { projectRoot, warnings: () => {} }
    );
    expect(out.assetsH).toContain("#define NUM_UI_FONTS  2");
    expect(out.assetsC).toContain("{ ui_font, ui_font1 }");
    expect(out.assetsData["uifont1_data.as"]).toMatch(
      /ui_font1_widths:\s+\.db 5,/
    );
    // "a", 0x02, 0x80 + 1, "b"
    expect(out.assetsC).toMatch(/97,\s*2,\s*129,\s*98,\s*0/);
  });

  test("uses the Default Font setting", async () => {
    expect(await widthOfLetters("five")).toBe(5);
  });

  test("uses the first font without the setting, or with a font which is gone", async () => {
    expect(await widthOfLetters(undefined)).toBe(3);
    expect(await widthOfLetters("removed")).toBe(3);
  });
});

describe("compileSnesData - ladder / one-way platform table size", () => {
  // The table (scene.c scene_col_dir) lives in WRAM and the compiler warns
  // past its size: both numbers must stay equal, and large enough for the
  // biggest scene the collision bitmap accepts (255x64 tiles) - at 2040 a
  // 4508-tile scene lost its ladders past the limit.
  const fs = require("fs");
  const path = require("path");
  const root = path.join(__dirname, "../../..");
  const engine = fs.readFileSync(
    path.join(root, "appData/src/snes/src/scene.c"),
    "utf8"
  );
  const compiler = fs.readFileSync(
    path.join(root, "src/lib/compiler/compileSnesData.js"),
    "utf8"
  );

  test("the engine and the compiler agree, and it covers the largest scene", () => {
    const inEngine = Number(
      /#define SCENE_COL_DIR_BYTES (\d+)/.exec(engine)[1]
    );
    const inCompiler = Number(
      /const SCENE_COL_DIR_BYTES = (\d+);/.exec(compiler)[1]
    );
    expect(inCompiler).toBe(inEngine);
    expect(inEngine).toBeGreaterThanOrEqual(4508); // Path to Sample Town
    // above ~12 KB the sprite engine's variables pass $7E:8000 and no sprite
    // is drawn (see scene.c)
    expect(inEngine).toBeLessThanOrEqual(12288);
  });
});
