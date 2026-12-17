import fs from "fs-extra";
import compileSnesData from "./compileSnesData";
import ejectBuild from "./ejectBuild";
import { collectNativeCommands } from "../plugins/nativeCommands";
import buildSnesRom from "./buildSnesRom";
import compileSnesMusic from "./compileSnesMusic";
import compileSnesSfx from "./compileSnesSfx";
import { snesEmulatorRoot } from "../../consts";
import copy from "../helpers/fsCopy";
import checkBuildHost from "./checkBuildHost";

// Copies the JS-emulator template into build/web, drops the built ROM in
// next to it, and fills in the placeholders the template contains
// (___PROJECT_NAME___ / ___AUTHOR___ / ___PROJECT_HEAD___ /
// ___CUSTOM_CONTROLS___).
const buildWebPlayer = async ({ outputRoot, data, emulatorDir, romFilename }) => {
  await copy(emulatorDir, `${outputRoot}/build/web`);
  await copy(
    `${outputRoot}/build/rom/${romFilename}`,
    `${outputRoot}/build/web/rom/${romFilename}`
  );
  const sanitize = (s) => String(s || "").replace(/["<>]/g, "");
  const projectName = sanitize(data.name);
  const author = sanitize(data.author);
  const customHead = data.settings.customHead || "";
  const customControls = JSON.stringify({
    up: data.settings.customControlsUp,
    down: data.settings.customControlsDown,
    left: data.settings.customControlsLeft,
    right: data.settings.customControlsRight,
    a: data.settings.customControlsA,
    b: data.settings.customControlsB,
    start: data.settings.customControlsStart,
    select: data.settings.customControlsSelect,
    x: data.settings.customControlsX,
    y: data.settings.customControlsY,
    l: data.settings.customControlsL,
    r: data.settings.customControlsR,
  });
  const html = (
    await fs.readFile(`${outputRoot}/build/web/index.html`, "utf8")
  )
    .replace(/___PROJECT_NAME___/g, projectName)
    .replace(/___AUTHOR___/g, author)
    .replace(/___PROJECT_HEAD___/g, customHead)
    .replace(/___CUSTOM_CONTROLS___/g, customControls);
  await fs.writeFile(`${outputRoot}/build/web/index.html`, html);
};

// Eject the appData/src/snes engine and compile the project's scenes /
// scripts / strings / backgrounds into src/assets.{c,h} + src/data/* (M7).
// This is the "project data" half of a build - no soundbank, no ROM
// assembly, no toolchain required - reused as-is by both a full buildProject()
// and the standalone "Export Project Data" menu action (which stops here).
const buildProjectData = async (
  data,
  {
    projectRoot = "/tmp",
    outputRoot = "/tmp/testing",
    progress = (_msg) => {},
    warnings = (_msg) => {},
  } = {}
) => {
  // VERSION comes from webpack.plugins.js; tests run without it.
  const appVersion = typeof VERSION !== "undefined" ? VERSION : undefined;
  const nativeCommands = await collectNativeCommands(projectRoot, appVersion);
  await ejectBuild({
    projectType: "snes",
    projectRoot,
    outputRoot,
    compiledData: { files: {} },
    nativeCommands,
    progress,
    warnings,
  });
  progress("Compiling SNES data");
  const snesData = await compileSnesData(data, {
    projectRoot,
    warnings,
    nativeCommands,
  });
  await fs.writeFile(`${outputRoot}/src/assets.h`, snesData.assetsH);
  await fs.writeFile(`${outputRoot}/src/assets.c`, snesData.assetsC);
  // Engine Fields (v4) - real project-chosen values baked into a real C
  // global per appData/src/snes/engine.json field (see compileSnesData.js's
  // own compileEngineFields comment).
  await fs.writeFile(`${outputRoot}/src/engine_fields.c`, snesData.engineFieldsC);
  // Button remapping (v4 follow-up) - INPUT_PLATFORM_JUMP/RUN/INTERACT,
  // INPUT_TOPDOWN_INTERACT compile to real #defines here instead (GB
  // Studio's own "define" cType, see compileSnesData.js's own
  // compileInputDefines comment), consumed by scene.c.
  await fs.writeFile(`${outputRoot}/src/input_defines.h`, snesData.inputDefinesH);
  // Graphic assets go in src/data/: one `<name>_data.as` (superfree section)
  // per background / font / OBJ sheet / OBJ palette, plus data.asm that
  // `.include`s them - so wla spreads them across banks instead of one atomic
  // 32 KB-capped `.rodata` section. Drop any stale assets_spr.asm shipped in
  // the engine tree (its blobs live in src/data/ now).
  await fs.remove(`${outputRoot}/src/assets_spr.asm`);
  await fs.ensureDir(`${outputRoot}/src/data`);
  for (const [name, content] of Object.entries(snesData.assetsData || {})) {
    await fs.writeFile(`${outputRoot}/src/data/${name}`, content);
  }
};

// Full build: project data (above), then rebuild the snesmod soundbank from
// the project's .mod music (M8 phase 2), then build the ROM (M8 phase 1).
// M12: also exports a "web" build via buildWebPlayer().
const buildProject = async (
  data,
  {
    buildType = "rom",
    projectRoot = "/tmp",
    outputRoot = "/tmp/testing",
    progress = (_msg) => {},
    warnings = (_msg) => {},
  } = {}
) => {
  checkBuildHost(); // before the first tool of the toolchain runs
  await buildProjectData(data, { projectRoot, outputRoot, progress, warnings });
  await compileSnesMusic({
    music: data.music || [],
    projectRoot,
    buildRoot: outputRoot,
    progress,
    warnings,
  });
  await compileSnesSfx({
    soundEffects: data.soundEffects || [],
    projectRoot,
    buildRoot: outputRoot,
    progress,
    warnings,
  });
  await buildSnesRom({
    buildRoot: outputRoot,
    data,
    progress,
    warnings,
  });
  if (buildType === "web") {
    await buildWebPlayer({
      outputRoot,
      data,
      emulatorDir: snesEmulatorRoot,
      romFilename: "game.sfc",
    });
  }
};

export { buildProjectData };
export default buildProject;
