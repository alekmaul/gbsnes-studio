# SNES target — performance profile (M11)

Measured 2026-09-05 in **Mesen 2** (cycle-accurate) against real project ROMs built through the
normal pipeline. Method notes at the bottom. **Re-checked 2026-09-19** (see "2026-09-19
re-profile" below) after a whole v4 milestone's worth of new engine code (RPN evaluator, bulk
event port, Font/Emote entities, HDMA parallax, priority tiles, per-scene player sprite, and a
real Projectiles subsystem) - ROM headroom has genuinely shrunk a lot; CPU has not regressed.

**TL;DR** — WRAM, VRAM and ARAM still have comfortable headroom. **ROM headroom is now the real
soft spot** (see below - a full sample project sits at 97% of its default 8-bank allocation,
down from the ~77% this doc originally measured against a smaller stress fixture), and **CPU
time per frame** is still the other one: a typical scene holds a locked 60 fps, but a scene with
more than ~5–6 *simultaneously moving* actors starts dropping the odd frame (graceful — ~54 fps,
not 30). That ceiling is a property of the `816-tcc` toolchain (a small non-optimising C
compiler), not a bug. 2026-09-11: found and fixed a real O(N²) spike in the movement/collision
path (an actor-count scan that could run once per actor on the very frame several actors' AI
ticks coincided) - see "Done" below. The underlying `816-tcc`-is-slow ceiling itself is
unchanged.

---

## ROM speed (2026-11-28)

ROMs are SlowROM by default, FastROM being a project setting. Main loop rate over 900 frames in
Mesen, same builds apart from the speed:

| Scene | SlowROM | FastROM |
| --- | --- | --- |
| Sample "Outside" / "Sample Town" / "Path to Sample Town" | 58.6 to 59.5 | 59.4 to 59.9 |
| 6 moving actors | 60.0 | 60.0 |
| 10 moving actors | 53.6 | 60.0 |
| 14 moving actors | 30.0 | 53.3 |
| 14 moving actors, wide scene | 29.7 | 50.3 |
| Sample "Space Battle" (15 actors with an On Update script) | 20.7 | 27.8 |

The sections below were measured in FastROM.

## ROM

`snesromusage` on a 9-actor / 32×32-scene / music stress ROM:

| Bank | Contents | Used |
| --- | --- | --- |
| $00 | crt0 + PVSnesLib runtime + snesmod SPC driver blob (~7 KB) + `.rodata` + initialised globals | **100 %** (91 B free) |
| $01 | more engine code (`scene.c`, `ui.c`, …) + `libc` bits | **100 %** (1 B free) |
| $02 | generated game data (scene blobs, scripts, BG tiles/maps) | 20 % |
| $05 | soundbank, chunk 0 | 86 % demo bank / 100 % with one converted project `.mod` |
| $06 | soundbank, chunk 1 (only when the soundbank is > 32 KB — a project song usually pushes it there) | ~78 % (1 converted `.mod` + effects ≈ 57 KB total) |
| $03 $04 $07 | *empty* | 0 % |

The ROM is padded to the 8-bank (256 KB) minimum; ~77 % of the used banks is occupied
(demo soundbank) rising to ~5 of 8 banks with one project song. A soundbank needing more than
banks $05–$07 gets a build warning (`compileSnesMusic.js`).
Banks $00/$01 read as "full" only because `wla` packs `SUPERFREE` sections tightly — new engine
code spills into the empty banks automatically, and the ROM can grow to 128 banks (4 MB).
**ROM is not a constraint.** *(2026-09-19: this "not a constraint" verdict is now stale - see
below. Still true that it's elastic, not a hard wall - just much less headroom than this table
suggests today.)*

## WRAM

14 % of the 128 KB main work RAM; 6 % of the 8 KB fast LowRAM (`$7E:0000–1FFF`). The largest
consumers are snesmod's own driver state and the initialised-globals block. **Not a constraint.**

**But bank `$7E` is the tight one (2026-12-07).** The C `.bss` and the library's RAM sections all
sit in `$7E:2000-FFFF` (56 KB); only the initialised globals go to `$7F`. **The C variables must
stay below `$7E:8000`**: with `scene_col_dir` at 16384 bytes (`SCENE_COL_DIR_BYTES`, scene.c and
compileSnesData.js) the sprite engine's variables (`sprites.asm_oam_next`...) were placed at
`$7E:8375-8480` and the real "Space Battle" project drew **no sprite at all** (the build linked
without a word); at 14336 bytes (last one at `$7E:7C7E`) it was fine. The cause was not found
(nothing in the code treats `$8000` as special), the limit was measured. It is 8192 bytes now (last
sprite variable at `$7E:647E`, about 7 KB below the line): 128x64 tiles, and the 4508 tiles of
"Path to Sample Town". After any growth of the RAM, read `game.sym` and run a project with
sprites, not only a build.

## VRAM (64 KB / 32 K words)

**v4 (user-asked): re-laid-out, fixed engine map** - every region now lives at the same address
whether or not a scene routes through the Map Engine (previously BG1's tilemap switched between
`0x0000` and `0x6800` depending on routing; see `appData/src/snes/src/scene.h`'s own
`OBJ_GFX_VRAM`/`BG1_GFX_VRAM`/`BG1_MAP_VRAM` constants, shared by `game.c`/`scene.c`):

| Words | Region | Size |
| --- | --- | --- |
| `0x0000–0x1FFF` | OBJ tiles (the scene's sprite sheets, emotes and portraits; uploaded per scene, only as many as used) | up to 8 KW → **512 tiles** |
| `0x2000–0x5FFF` | BG1 tileset | 16 KW → **1024-tile cap** (`targets/snes.js` `maxTilesetTiles`) |
| `0x6000–~0x6758` | BG3 font | ~1.8 KW (235 2bpp tiles, `UI_FONT_SIZE` 3760 B = 1880 words - the old version of this table had a stale, too-small figure for this region, corrected here) |
| `0x6800–0x77FF` | BG1 tilemap | 4 KW (all of it for an `SC_64x64` scene or the Map Engine's own `SC_64x32`; less for a smaller `SC_32x32` scene) — also PVSnesLib's own hardcoded Map Engine address (`map.h`: "layer address is 6800 for Layer 1"), so this never moves by routing |
| `0x7800–0x7BFF` | BG3 UI tilemap | 1 KW |

High-water ≈ `0x7C00` ≈ **97 %** of VRAM (up from the old layout's ≈62% - BG1's own tileset
region alone now reserves 16 KW, most of it unused by a typical background, versus the old
layout's tight 4 KW). Two things can still sit at a real ceiling: the **1024-tile BG tileset
budget** (`maxTilesetTiles` - also the real hardware ceiling now, not just a VRAM-layout choice:
a tilemap cell's own tile-index field is only 10 bits, `snesgfx.js`'s packed
`tile|pal<<10|prio<<13|xflip<<14|yflip<<15` format, so 1024 is the most any background could
ever address no matter how much VRAM it were given) and the **512 OBJ tiles** (both name
pages, ending where BG1's tiles start).

**Background streaming, for a scene wider than 64 tiles (v4, user-found — Space Battle/
`leaving_earth.png`, 255 tiles wide).** The BG1 tilemap region above is a **hard 64×64-tile
ceiling** (`SC_64x64`'s real VRAM capacity) — a wider background can't have its whole tilemap
resident in VRAM at once. `compileSnesData.js` still loads the initial 64-tile window at
`SceneInit` exactly as any other background does, but also emits the background's *complete*,
unclamped tilemap as a second ROM array (`bg<i>_fullmap`, `bg_fullmap_ptrs[]` — null for every
background that already fits). `scene.c` streams in new tile columns from that ROM array as the
camera scrolls past the loaded window, at most `STREAM_MAX_COLUMNS_PER_FRAME` (2) per parallax
band and per frame; a farther jump catches up over the next frames, and a scene's start is loaded
while the screen is blanked. Horizontal only (no current scene exceeds 64 tiles tall).

2026-11-26: the columns used to be written during the vertical blank with one `dmaCopyVram` per
row, from 816-tcc code: about 3 scanlines a row, 80 to 90 lines for a column, when the blank has
37. VRAM ignored the rest, leaving wrong tiles. Now `SceneStreamPrepare()` copies them to a WRAM
queue during the frame and `SceneStreamBackground()` sends each with a single DMA stepping 32
words (`vram_column.asm`); streaming, the HDMA table and the dialogue box all end before the
picture starts (measured in Mesen on the parallax sample).

Two real bugs were found and fixed on the way here, both worth remembering if this code is
touched again: an **SC_64x64 tilemap is four separate 32×32-tile "screens"** (VRAM word offsets
`0x000/0x400/0x800/0xC00`, not a flat row-major array) — the first version of the >32-tile-wide
fix got this wrong and was caught only by a real Mesen spike (a background half blue/half red,
seam on the real quadrant boundary at column 32; the flat version showed a scrambled horizontal
band instead of a clean vertical split — `compileSnesData.js`'s `mapByteIndex`/`usesQuadrants`
is the shared, since-fixed source of truth, reused by `scene.c`'s `BgMapWordOffset`). And doing
this fix at all, without a VRAM-size clamp, silently turns a background's tilemap into a real
`dmaCopyVram` overflow into BG3's tilemap/font — the `SceneInit` clamp to 8192 bytes stays in
place as a harmless backstop even though the corrected quadrant layout can no longer produce a
buffer that large to begin with.

**Superseded for the common case by PVSnesLib's own Map Engine (v4 follow-up).** The
hand-rolled streaming above is 816-tcc-compiled C — real but measurably slow on the widest
scene (a real Mesen call-counter showed `Update_Shmup` running well under 1 call per real frame
against the 255-tile Space Battle background). `scene.c`'s `SceneInit` now routes any scene
whose background needs streaming (`bg_mapdata_ptrs[bg_index]` non-null — the same `w > 64`
threshold as `bg_fullmap_ptrs`) to PVSnesLib's own hand-asm Map Engine (`maps.asm`'s
`mapLoad`/`mapUpdate`/`mapVblank`) **instead**, UNLESS the scene also uses parallax — the two
real conflicts are `mapUpdateCamera()`'s own independent deadzone-based camera algorithm
(never called; `game.c` writes `x_pos`/`y_pos` directly from this engine's own already-computed
`scroll_x`/`scroll_y` instead, bypassing it entirely) and the Map Engine's own `BG1HOFS`
fine-scroll write colliding with parallax's banded HDMA override of the same register. The
hand-rolled path above is kept, not deleted, specifically for that excluded case (a wide scene
that *also* uses parallax — "Parallax Example", 80 tiles wide, is real and stays on it).
`map_engine_active` (scene.c/scene.h) is the runtime flag `game.c`'s main loop reads to pick
which of the two streaming paths runs each frame — mutually exclusive with `stream_bg_index`
being set. Collision is untouched either way: it stays on this engine's own
`col_solid()`/`scene_col[]` bitmap, never the Map Engine's own tile-identity-keyed
`mapGetMetaTilesProp` (one of the two real wide scenes in the reference project has 11 of 49
distinct tile graphics used as both solid and open at different positions — genuinely
incompatible with that model without re-authoring art).

One real link-time bug was found and fixed while wiring this in: `compileSnesData.js` originally
bundled a background's `mapdata`/`metatiles` into the *same* `.as` `superfree` section as its
`tiles`/`pal`/`map`/`fullmap` — fine for a background just under the old ceiling, but a 255-wide
background's full set (tiles ~8 KB + pal + map 8 KB + fullmap 14 KB + mapdata 14 KB + metatiles
4 KB) comfortably exceeds the 32 KB single-bank `superfree` limit, so `wlalink` refused to link
("No room for section ... in ROM bank 0") the moment a real, non-synthetic wide background (not
just a test fixture) exercised it. Fixed by giving `mapdata`/`metatiles` their own
`<name>_mapengine_data.as`/section, so `wlalink` can place it in a different bank than the rest
of that background's data instead of forcing both to fit as one atomic unit.

Verified against the real reference project (`sne0410_1`, not a synthetic fixture) in Mesen,
one build per start scene, holding the d-pad right for 600 frames and scanning the *entire*
active BG1 tilemap window (not just a slice — a slice can land on a legitimately blank area,
e.g. sky at the top of a platform scene, and look like corruption when it isn't) each sample:

| Scene | Routing | Result |
| --- | --- | --- |
| Space Battle (255 wide, Shmup, no parallax) | Map Engine (`map_engine_active=1`, `stream_bg_index=0xFF`) | Player and `scroll_x` advance smoothly (0→156 px by frame 600); VRAM window settles at 74 distinct tiles, non-zero count *grows* 453→735/2048 as new ground streams in — real content, not corruption. |
| Path to Sample Town (161 wide, Platform, real painted collision, no parallax) | Map Engine (`map_engine_active=1`, `stream_bg_index=0xFF`) | Player advances then hits a real wall (stops dead for the last ~300 of 600 frames while Right is still held — the collision bitmap, untouched by this change, still blocks correctly); VRAM window converges to 76-79 distinct tiles, ~742/2048 non-zero (plausible for a platform scene: mostly sky, some ground) — fully populated by frame ~400, not instant at `SceneInit` (an internal PVSnesLib Map Engine behaviour, not a bug introduced here). |
| Parallax Example (80 wide, Platform, parallax) | unchanged hand-rolled path (`map_engine_active=0`, `parallax_active=1`, `stream_bg_index=0x0C`) | Player and `scroll_x` advance to the real clamp (384 px = 640px scene − 256px screen); VRAM window shows 19-25 distinct tiles, 62-63/64 non-zero in the sampled slice throughout — the control case, confirmed byte-for-byte unaffected by the routing change. |

Not re-profiled with exact fps numbers against the CPU-budget table above (the Mesen harness
used here measures WRAM/VRAM state, not PPU frame timing) — the architectural win (hand-asm
instead of 816-tcc-compiled C for the two real wide, non-parallax scenes) is the change; a
follow-up session with the frame-ratio methodology from the CPU section above would quantify it
precisely if ever needed.

## ARAM (SPC700, 64 KB)

Managed by snesmod: one music module resident at a time, ~58 KB cap (PVSnesLib's own figure).
Each song is streamed from ROM on `MUSIC_PLAY`, so what has to fit ARAM is one song's samples,
not the whole soundbank — `smconv` reports per-module ARAM use at build time. The soundbank as a
whole sits in ROM (banks 5+, ~2 banks for one converted `.mod`). The built-in BRR sound effects
reserve a fixed **2 KB** region (`spcAllocateSoundRegion(8)` in `music.c`) for the effect
stream, carved out at boot and independent of the music module — a small, constant cost.

## CPU — the frame budget

Measured by comparing the engine's main-loop tick counter (`time`, incremented once per
iteration) against elapsed PPU frames over ~15 s runs, with the player walked around by a Lua
script to keep movement / collision / camera hot. Ratio `1.00` = locked 60 fps; `0.90` ≈ 54 fps.

| Scene | Ratio | |
| --- | --- | --- |
| Typical: ≤ 5 actors, ≤ 20×18 background, music playing | **1.00** | locked 60 fps |
| 9 actors **static**, 32×32 background, music | **1.00** | rendering 9 sprites + a big scene + music, on their own, cost nothing measurable |
| 9 actors **random-walk**, 32×32 background, music | **0.91** | ~54 fps |
| …same, music removed | 0.90 | `spcProcess()` (per-frame SPC streaming) costs ~nothing |

So the ~10 % slowdown is **entirely the per-frame AI + tile-locked-movement + collision path**
for actors with a non-`static` movement type. It degrades gracefully — the odd dropped frame,
never a halving to 30 fps.

Deeper: even the *static* 9-actor scene already spends **~175 of the 224 active-display
scanlines** (~75 % of the frame's CPU budget) inside `SceneUpdate` + `UIUpdate` + `CameraUpdate`.
The headroom is only moderate because `816-tcc` emits slow code — no register allocation, a
software-stack calling convention; the `816-opt` peephole pass helps but it's still several
times heavier than hand asm or SDCC. A demanding scene therefore doesn't have much room before
it tips over one frame.

### Done

- `SceneRenderActors` now walks only the *used* OAM slots each frame (`SceneInit` hides the rest
  once) instead of iterating all 9 unconditionally. Helps every scene with fewer than 9 actors
  (i.e. all realistic ones); free; verified no regression (Mesen OAM dump — right sprites shown,
  unused slots parked at `y=240`).
- **Movement/collision hot-path cleanup (still plain C, no asm).** The ~10 % slowdown above traced
  to `npc_blocking()` - an O(actor count) scan run by *every* actor that attempts a step - being
  called by potentially every actor on the *same* frame: `SceneUpdateAi()` gated all actors on one
  shared `(time & 0x3F) == 0` tick, so an AI-tick frame could trigger up to N calls to
  `npc_blocking()`, each itself O(N) - an O(N²) spike concentrated on exactly the frames that could
  drop. Three fixes, all mechanical/low-risk:
  1. `actor_try_move()` now computes the destination tile (`tx, ty`) **once** and passes it to both
     `npc_blocking()` and `can_step()`, instead of each independently re-deriving it via
     `SceneActorTileX/Y()` - two redundant function calls per move attempt removed (816-tcc does no
     CSE, so every one of those was a real call with software-stack overhead).
  2. `npc_blocking()`'s inner scan inlines `SceneActorTileX/Y(j)` (`(actors[j].x - 8) >> 3` etc.)
     instead of calling them - up to `2*(N-1)` call eliminations per invocation.
  3. `SceneUpdateAi()` now stripes actors by index parity across the 64-frame ticks (odd indices on
     `time == 0/128`, even on `64/192`) instead of touching every actor on every tick - **porting
     the GB engine's own already-shipped design** (`Scene_b.c` does exactly this striping; the SNES
     port had never replicated it, so it was touching every actor twice as often as GB *and* with
     no spread). Each actor's own AI decision cadence is now every 128 frames, matching GB exactly,
     and no two actors' `npc_blocking()` scans ever land on the same frame.

  No behaviour change to collision itself (same `tx`/`ty` arithmetic, just not recomputed) and no
  new opcodes/fields. Verified: `buildSnesRom.js`/`compileSnesData.js` fixture suite still compiles
  and links; a Mesen run of the retargeted sample (spawned directly in Outside) confirmed the
  player still walks and collides normally in all four directions and the scene's one `randomWalk`
  actor still moves over time (its position changed between two WRAM snapshots ~400 frames apart).
- **`OVERLAY_MOVE_TO` slide (user-found: "le slide... est très lent et pas très joli").**
  `ui_update_overlay()` (`ui.c`) advances the BG3 curtain one tile row per tick but was doing so by
  calling `ui_overlay_fill_from()` - rewriting **all 32 rows** of the BG3 tilemap (1024 WRAM writes
  in 816-tcc-generated C) and forcing a full 2 KB VRAM DMA on *every single tick*, even though at
  most one row's fill state actually changes per step. Replaced with `ui_overlay_step(old_row,
  new_row)`: touches only the row(s) that actually changed (almost always exactly 1, up to ~5 at
  the one hidden/visible boundary crossing) and `UIFlush()` DMAs only that narrow range. No
  behaviour/timing change (same tick cadence, same final content - see below), ~32× fewer WRAM
  writes on a typical tick. Verified in Mesen (WRAM + real VRAM, not just the write-side buffer):
  every row settles to the intended content one frame after its transition, including the
  hidden-boundary crossing this exists to get right (rows 28-31 all confirmed blank in VRAM, not
  just WRAM - the original "stray dark line" bug this design predates was not reintroduced). Also
  *directly observed* the CPU-budget tightness this file already documents: a couple of ticks were
  caught by the Lua script mid-write (columns 0-8 of a row already rewritten, 9-31 still holding
  the old value, settled correctly by the very next frame) - i.e. even a ~32-write tick can
  occasionally straddle a frame boundary on this build, consistent with "a typical scene already
  spends ~75% of its budget" above. Doesn't fix the coarseness (still 8px/tick, not a smooth
  pixel-by-pixel wipe like the GB engine's hardware window-Y scroll) - that would need driving the
  curtain via a real BG3 vscroll register, deferred (BG3 is shared with the dialogue/menu box,
  which would need to compensate its own draw position to stay fixed on screen while the curtain
  scrolls - a bigger, riskier change than this mechanical one).

### 2026-09-19 re-profile

Same two methods as above (`snesromusage`, and the `time`-vs-PPU-frame ratio), run against a
different and more representative ROM than the original 2026-09-05 measurement: the **`sneshtml`
sample project** (8 real scenes, real backgrounds/sprites/music) built through the normal
pipeline, rather than a synthetic "9-actor stress" fixture - and against today's engine, after a
whole v4 milestone's worth of new code landed since (RPN evaluator, bulk event port, Font/Emote
entities, HDMA parallax, priority tiles, per-scene player sprite override, a real Projectiles
subsystem with its own new per-frame `ProjectilesUpdate()` call). Prompted by the user, right
after Projectiles shipped, specifically to check whether that much new code had eaten into the
headroom this doc promised.

**ROM: genuinely tighter now, still not a hard wall.** `snesromusage -r lorom -g -i game.sym`:

| Bank | Used | Free |
| --- | --- | --- |
| $00 – $05 | **100%** each | 75, 0, 0, 0, 0, 0 bytes |
| $06 | 79% | 6854 B (21%) |
| **Total (7 banks)** | **97%** | **6929 B (3%)** |

Six banks fully packed (vs. two in the original measurement) and only ~6.9 KB free across the
whole ROM - a real, substantial drop from the ~77%-used figure this doc originally reported,
because this is a much bigger real project *and* a lot of new engine/compiler code has landed
since. Still genuinely elastic, not a hard ceiling: the build log already shows `OBTAIN_ROMBANKS:
Using the biggest selected amount of ROM banks (8)` - i.e. `settings.snesRomBanks` (Settings >
SNES Options) is what actually caps this, and it can go up to 128 banks (4 MB) same as before.
**Practical guidance**: a project that's this close to its currently-configured bank count and
hits a real "doesn't fit" build error should just raise `snesRomBanks` in Settings - not a code
fix, an author-facing setting already in place for exactly this.

**CPU: no regression.** `time` turned out to be a `u8` (wraps mod 256, not `u16` as first
assumed when this check was set up - re-derived correctly after the first attempt's numbers came
out nonsensically low, a measurement bug on this session's part, not an engine one). Corrected
measurement: **777 engine ticks / 780 PPU frames = 0.9962** (essentially locked 60 fps) over a
~13 s window spanning several of the sample's real scenes with the player idle (no simulated
movement - the same Mesen input-simulation gap this doc's own Method section already worked
around by walking the player via script for the original 2026-09-05 numbers is still unfixed
this session, see memory `gbsnes-v2-migration`). This *does* confirm the new unconditional
per-frame `ProjectilesUpdate()` call (added for v4's Projectiles subsystem - it scans
`MAX_PROJECTILES(4)` pool slots every frame regardless of how many are actually active) costs
nothing measurable at idle. It does **not** by itself re-confirm the ~90% (moving-actor) or
~54 fps (heavy collision) numbers further down this doc, which specifically need real movement
to exercise - those numbers are carried forward unchanged, not re-verified this pass.

### 2026-11-26: sprite system from GB Studio 3.2.1

Frames made of several hardware sprites are drawn by `sprites.c`. With one function call per
sprite, 14 standing actors no longer fitted in a frame (the earlier fixed 16x16 renderer did);
writing the OAM entry inside the frame loop recovered most of it. Mesen, main loop ticks per
video frame, Top Down scene, actors of 7 different 16x16 sheets:

| Actors | earlier renderer | one call per sprite | one C loop | `sprites_draw.asm` |
| --- | --- | --- | --- | --- |
| 6 / 10, standing | 1.00 | 1.00 | 1.00 | 1.00 |
| 10, walking | 0.99 | — | 0.99 | 0.99 |
| 14, standing | 1.00 | 0.50 | 0.89 | 0.99 |
| 14, walking | 0.99 | 0.50 | 0.79 | 0.94 |

Space Battle (15 On Update scripts): 0.48, against 0.44 with the earlier renderer.
`SpriteDrawList` was checked against the C loop on 1500 random sprite lists and positions
(identical OAM). What is left of `SceneRenderActors`' time is its C part (actor loop, animation
choice, finding the frame).

### 2026-11-27: `oamMetaDrawMix`

`sprites_draw.asm` was replaced by the same loop in PVSnesLib (`oamMetaDrawMix`), with its
toolchain update (V4.8.0, `constify`). Same ticks per video frame in every case of the table
above, and the same screens as before, pixel for pixel, on the two sample projects. A frame
entry went from 5 to 8 bytes (about 2 KB more ROM for the larger sample), an off-screen sprite
of a drawn frame now takes a hidden OAM entry, and `constify` moved the constant tables from
WRAM to ROM (about 1 KB of WRAM).

### Not done — future work

- Hand-optimising the render / actor-update hot path (or the parts of it that `816-opt` leaves
  fat) in 65816 asm. High effort, real regression risk across every scene feature, and low
  confidence it's worth it — deliberately deferred rather than rushed.
- Re-measuring the exact fps ratio after the movement/collision cleanup above (same Mesen Lua
  method as the table above) — expected to help most on a frame where several actors' AI ticks
  used to coincide, but not re-profiled with numbers yet.
- **Practical guidance until then:** a scene with 14 or more walking actors on screen drops
  the odd frame. Static NPCs, dialogue, camera work,
  music and large backgrounds are all fine.

---

## Method

- ROM/RAM: `buildTools/win32-x64/pvsneslib/devkitsnes/tools/snesromusage.exe -r lorom -g -i game.sym`.
- VRAM: read straight from the engine's `#define`d layout (`game.c`, `ui.c`, `targets/snes.js`).
- CPU: Mesen Lua — `emu.eventType.endFrame` to count PPU frames, `emu.read(0x2CB7,
  emu.memType.snesWorkRam)` for the `time` tick (address from `game.sym`, re-grep every build),
  `emu.setInput({...}, 0)` to keep the player moving. Frame-cost breakdown via
  `emu.addMemoryCallback(fn, emu.callbackType.exec, <SceneUpdate addr>)` + `emu.getState()
  ["ppu.scanline"]` at the `SceneUpdate` and `spcProcess` entry points.
