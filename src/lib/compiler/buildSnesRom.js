import childProcess from "child_process";
import fs from "fs-extra";
import os from "os";
import Path from "path";
import { pvsneslibVendorDir } from "../../consts";
import copy, { pathExists } from "../helpers/fsCopy";

/*
 * SNES build orchestration (PVSnesLib), M8.
 *
 * The Game Boy target shells out to `lcc` through a generated make.bat
 * (buildMakeBat.js) via makeBuild.js. PVSnesLib normally builds through a
 * GNU-make file (`snes_rules`) which needs make + a Unix shell + coreutils.
 * To avoid shipping those, this module drives the tools directly, the
 * same way snes_rules does:
 *
 *   <root>/hdr.asm            generated here from devkitsnes/include/hdr.asm.in
 *   *.c   -> 816-tcc -> .ps -> 816-opt -> .asp -> constify -> .asm
 *            -> wla-65816 -> .obj
 *   *.asm ->    wla-65816 -> .obj
 *   linkfile (local .obj + pvsneslib/lib/<map>_<speed>/*.obj)
 *   wlalink -> build/rom/game.sfc
 *
 * Decisions D3 (LoROM, SlowROM or FastROM, SRAM 8 KB, auto header) and D7 (vendored
 * toolchain) from the M0 cadrage. Ported forward from the v1.1.4 SNES port
 * (main branch) with no functional changes - resolvePvsHome()'s asar fixes
 * (v1.1.2/v1.1.3) already apply cleanly since helpers/fsCopy.js's asar-safe
 * pathExists() was re-added in M2, ahead of this port.
 */

const HDR_TEMPLATE_REL = Path.join("devkitsnes", "include", "hdr.asm.in");

// Tidy a tool's console line: drop ANSI colour codes, shorten leading paths,
// and swallow the pure version/banner noise (816-opt prints its version on
// every file even with -q; wla/wlalink print a box banner). Returns "" for a
// line that should not reach the build log.
// eslint-disable-next-line no-control-regex
const ANSI_RE = /\u001b\[[0-9;]*m/g;
const NOISE_RE = /^816opt: \([\d.]+\) version|^-{5,}$|Macro Assembler.*v\d/i;
const filterLog = (str) => {
  const s = str
    .replace(ANSI_RE, "")
    .replace(/.*[/\\]/g, "")
    .trim();
  return NOISE_RE.test(s) ? "" : s;
};

// ROM size byte ($08 = 2 Mbit / 8 LoROM banks) and the power-of-2 bank count,
// mirroring GB Studio's cart sizing in buildProject.js.
const romSizing = (requestedBanks) => {
  let banks = 8;
  let code = 0x08;
  while (banks < requestedBanks) {
    banks *= 2;
    code += 1;
  }
  return { banks, romSize: code.toString(16).toUpperCase().padStart(2, "0") };
};

// A path with no spaces that the toolchain is happy to run from. Mirrors the
// logic in helpers/getTmp.js without the electron dependency.
const spaceFreeTmp = () => {
  let tmp = os.tmpdir();
  const bad =
    tmp.indexOf(" ") > -1 ||
    tmp.indexOf(".itch") > -1 ||
    (process.platform === "win32" && tmp.length >= 35);
  if (bad) {
    tmp = process.platform === "win32" ? "C:\\tmp" : "/tmp";
  }
  fs.ensureDirSync(tmp);
  return tmp;
};

// Identifies a toolchain by the names and sizes of its programs and library,
// so that the copy extracted by another version of the app isn't reused.
// readdir and lstat work inside app.asar.
const toolchainStamp = async (root) => {
  const folders = [
    "devkitsnes/bin",
    "devkitsnes/tools",
    "pvsneslib/lib/LoROM_FastROM",
    "pvsneslib/lib/LoROM_SlowROM",
  ];
  const lines = [];
  for (const folder of folders) {
    const dir = Path.join(root, folder);
    const names = (await fs.readdir(dir)).sort();
    for (const name of names) {
      const { size } = await fs.lstat(Path.join(dir, name));
      lines.push(`${folder}/${name} ${size}`);
    }
  }
  return lines.join("\n");
};

// Locate the vendored PVSnesLib for this platform, extracted to a real,
// space-free path first if needed - either because the install dir contains
// spaces (GBDK/tcc/wla all misbehave then), or because it's packed inside a
// packaged app's app.asar. The asar case isn't just "misbehaves": nothing
// inside app.asar is a real file, and child_process.spawn() needs one -
// Electron's asar support makes *reading* transparent (stat/lstat/readdir/
// readFile/createReadStream), never execution - so every tool spawn below
// (816-tcc, wla-65816, wlalink, 816-opt, constify, smconv) would fail with
// ENOENT otherwise.
const resolvePvsHome = async ({ progress }) => {
  const vendored = pvsneslibVendorDir();
  if (!(await pathExists(vendored))) {
    throw new Error(
      `PVSnesLib toolchain not found for ${process.platform}-${process.arch} ` +
        `(expected at ${vendored}).`
    );
  }

  const inAsar = vendored.indexOf(".asar") !== -1;
  if (vendored.indexOf(" ") === -1 && !inAsar) {
    return vendored;
  }

  const dest = Path.join(spaceFreeTmp(), "gbs-pvsneslib");
  // Written only after a copy fully completes - guards the cache-reuse
  // check below against a partial/interrupted extraction (crashed mid-copy)
  // looking like a valid one. It holds the toolchain's stamp.
  const doneMarker = Path.join(dest, ".extracted-ok");

  if (inAsar) {
    // A real extraction (tens of MB) is the one genuinely slow case here -
    // reuse a previous build's copy instead of redoing it every time.
    const stamp = await toolchainStamp(vendored);
    if (
      (await pathExists(doneMarker)) &&
      (await fs.readFile(doneMarker, "utf8")) === stamp
    ) {
      return dest;
    }
    progress("Extracting the build toolchain (first SNES build only)");
    await fs.remove(dest);
    // mode: 0o755, not left to fsCopy.js's own "preserve the source file's
    // mode" default - `vendored` is a path *inside* app.asar, and trusting
    // whatever mode the asar packer/Electron's own asar-transparent
    // fs.lstat() reports for a file inside the archive isn't something to
    // rely on blindly - forcing every extracted file executable sidesteps
    // the question entirely (harmless on the handful of non-binary files in
    // this tree - headers, .obj library objects - matching the same
    // explicit override ensureBuildTools.js already uses). Ported from the
    // identical fix on `main`, where the EACCES this avoids was user-found
    // on a real packaged Linux build.
    await copy(vendored, dest, { overwrite: false, mode: 0o755 });
    await fs.writeFile(doneMarker, stamp);
    return dest;
  }

  // Not inside asar, just a path with a space in it - a cheap symlink is
  // enough, same as before.
  progress("Copying toolchain to a space-free path");
  try {
    await fs.remove(dest);
    await fs.ensureSymlink(vendored, dest);
  } catch (e) {
    await copy(vendored, dest, { overwrite: false });
  }
  return dest;
};

// The cartridge header holds 21 characters of upper case ASCII. No double
// quote: it would end the string the assembler reads the title from.
const headerTitle = (title) =>
  String(title || "GB STUDIO")
    .toUpperCase()
    .replace(/[^\x20-\x7E]|"/g, " ")
    .slice(0, 21);

// ROM + save RAM, or ROM only
const cartridgeType = (sramSize) => (sramSize !== "00" ? "02" : "00");

const MAKE_SETTINGS =
  "ROMTITLE|CARTRIDGETYPE|ROMSIZE|ROMBANKS|SRAMSIZE|COUNTRY";

// The engine's Makefile with the project's header settings, so that `make` on an
// exported source builds the same cartridge as the app, rather than PVSnesLib's
// defaults (256 KB, no save RAM). Returns null if the file doesn't include
// snes_rules, the place the settings have to come before.
const makefileWithSettings = (makefile, opts) => {
  const include = /^include[ \t].*snes_rules.*$/m;
  // characters which make or the sed building hdr.asm would interpret
  const title =
    headerTitle(opts.title)
      .replace(/[/\\&'"$#`|;()<>]/g, " ")
      .trim() || "GB STUDIO";
  const settings = [
    `export ROMTITLE ?= ${title}`,
    `export CARTRIDGETYPE ?= ${cartridgeType(opts.sramSize)}`,
    `export ROMSIZE ?= ${opts.romSize}`,
    `export ROMBANKS ?= ${opts.romBanks}`,
    `export SRAMSIZE ?= ${opts.sramSize}`,
    `export COUNTRY ?= ${opts.country}`,
  ].join("\n");
  const others = makefile.replace(
    new RegExp(
      `^(export[ \\t]+)?(${MAKE_SETTINGS})[ \\t]*[:?]?=.*\\r?\\n`,
      "gm"
    ),
    ""
  );
  if (!include.test(others)) {
    return null;
  }
  // FASTROM stays where the engine's Makefile sets it, if it does
  const fast = `FASTROM := ${opts.fastrom ? 1 : 0}`;
  const fastLine = /^FASTROM[ \t]*[:?]?=[^\r\n]*/m;
  const hasFast = fastLine.test(others);
  return others
    .replace(fastLine, fast)
    .replace(
      include,
      (line) => `${hasFast ? "" : `${fast}\n`}${settings}\n\n${line}`
    );
};

const writeMakefileSettings = async (buildRoot, opts, warnings) => {
  const file = Path.join(buildRoot, "Makefile");
  let makefile;
  try {
    makefile = await fs.readFile(file, "utf8");
  } catch (e) {
    return; // an engine without a Makefile can't be built with make anyway
  }
  const updated = makefileWithSettings(makefile, opts);
  if (updated === null) {
    warnings(
      "The engine's Makefile doesn't include snes_rules: the project's ROM settings were not written to it."
    );
    return;
  }
  await fs.writeFile(file, updated, "utf8");
};

const generateHeader = async (pvsHome, buildRoot, opts) => {
  const template = await fs.readFile(
    Path.join(pvsHome, HDR_TEMPLATE_REL),
    "utf8"
  );
  const subs = {
    "@HIROMDEF@": opts.hirom ? ".DEFINE HIROM 1" : "",
    "@FASTROMDEF@": opts.fastrom ? ".DEFINE FASTROM 1" : "",
    "@ROMTITLE@": headerTitle(opts.title),
    "@CARTRIDGETYPE@": cartridgeType(opts.sramSize),
    "@ROMSIZE@": opts.romSize,
    "@SRAMSIZE@": opts.sramSize,
    "@COUNTRY@": opts.country,
    "@LICENSEECODE@": "00",
    "@VERSION@": "00",
    "@ROMBANKS@": String(opts.romBanks),
    "@ROMBANKSIZE@": opts.hirom ? "10000" : "8000",
    "@ROMMODE@": opts.hirom ? "HIROM" : "LOROM",
    "@ROMSPEED@": opts.fastrom ? "FASTROM" : "SLOWROM",
  };
  let out = template;
  Object.keys(subs).forEach((key) => {
    out = out.split(key).join(subs[key]);
  });
  await fs.writeFile(Path.join(buildRoot, "hdr.asm"), out, "utf8");
};

// Collect *.c / *.asm the way snes_rules does: project root + up to 3 levels
// under src/. Generated data files land in src/data/ and are picked up here.
const collectSources = async (buildRoot) => {
  const cFiles = [];
  const sFiles = [];
  const skip = ["obj", "build", "node_modules"];
  const walk = async (dir, depth) => {
    if (depth > 4) return;
    const entries = await fs.readdir(dir);
    for (const name of entries) {
      const full = Path.join(dir, name);
      const stat = await fs.lstat(full);
      if (stat.isDirectory()) {
        if (skip.indexOf(name) === -1) {
          await walk(full, depth + 1);
        }
      } else if (name.endsWith(".c")) {
        cFiles.push(full);
      } else if (name.endsWith(".asm")) {
        sFiles.push(full);
      }
    }
  };
  await walk(buildRoot, 0);
  return { cFiles, sFiles };
};

const spawnTool = (label, cmd, args, cwd, { progress, warnings }) =>
  new Promise((resolve, reject) => {
    progress(`${label} ${Path.basename(args[args.length - 1] || "")}`.trim());
    const child = childProcess.spawn(cmd, args, { cwd, shell: false });
    let stderr = "";
    child.stdout.on("data", (data) => {
      data
        .toString()
        .split("\n")
        .forEach((line) => {
          const clean = filterLog(line);
          if (clean) progress(clean);
        });
    });
    child.stderr.on("data", (data) => {
      stderr += data.toString();
      data
        .toString()
        .split("\n")
        .forEach((line) => {
          const clean = filterLog(line);
          if (clean) warnings(clean);
        });
    });
    child.on("error", (err) =>
      reject(new Error(`${label}: could not run ${cmd} (${err.message})`))
    );
    child.on("close", (code, signal) => {
      if (code === 0) resolve();
      else reject(new Error(`${label} failed (${describeExit(code, signal)})\n${stderr.trim()}`));
    });
  });

// Some tools return before the OS has flushed their output file when the build
// dir is on a network/shared mount. Give it a beat before the next step reads it.
// When a tool is killed (exit code null) Node gives the signal instead: say
// which one and what it usually means, so that a report from a machine we
// cannot test on tells us something.
export const describeExit = (code, signal) => {
  if (code !== null && code !== undefined) {
    return `exit ${code}`;
  }
  const meaning = {
    SIGILL: "the CPU does not support an instruction the program uses",
    SIGSEGV: "the program crashed (memory access)",
    SIGBUS: "the program crashed (memory access)",
    SIGKILL: "the system stopped it, often for lack of memory",
    SIGABRT: "the program stopped itself after an error",
  }[signal];
  return `killed by ${signal || "an unknown signal"}${meaning ? ` - ${meaning}` : ""}`;
};

const waitForFile = async (file, tries = 40) => {
  for (let i = 0; i < tries; i++) {
    if (await pathExists(file)) return;
    await new Promise((r) => setTimeout(r, 25));
  }
  throw new Error(`Expected build output was not produced: ${file}`);
};

const buildSnesRom = async ({
  buildRoot = "/tmp",
  data = {},
  progress = () => {},
  warnings = () => {},
} = {}) => {
  const settings = data.settings || {};
  const hirom = false; // D3
  // SlowROM, the usual speed of a cartridge, unless the project asks for more
  const fastrom = settings.snesFastRom === true;
  const romMode = hirom ? "HiROM" : "LoROM";
  const romSpeed = fastrom ? "FastROM" : "SlowROM";

  const pvsHome = await resolvePvsHome({ progress });
  const binDir = Path.join(pvsHome, "devkitsnes", "bin");
  const toolsDir = Path.join(pvsHome, "devkitsnes", "tools");
  const libDir = Path.join(
    pvsHome,
    "pvsneslib",
    "lib",
    `${romMode}_${romSpeed}`
  );
  const includeArgs = [
    `-I${Path.join(pvsHome, "pvsneslib", "include")}`,
    `-I${Path.join(pvsHome, "devkitsnes", "include")}`,
    `-I${buildRoot}`,
  ];
  const ext = process.platform === "win32" ? ".exe" : "";
  const exe = (name) => Path.join(binDir, name) + ext;
  const tool = (name) => Path.join(toolsDir, name) + ext;

  const { banks, romSize } = romSizing(settings.snesRomBanks || 8);

  progress("Generating SNES header");
  const header = {
    hirom,
    fastrom,
    title: data.name,
    romSize,
    romBanks: banks,
    sramSize: settings.snesSramSize || "03", // D3: 8 KB battery-backed save
    country: settings.snesRegion === "pal" ? "02" : "01",
  };
  await generateHeader(pvsHome, buildRoot, header);
  await writeMakefileSettings(buildRoot, header, warnings);

  const { cFiles, sFiles } = await collectSources(buildRoot);
  if (cFiles.length === 0) {
    warnings("No C source files found for the SNES target");
  }

  await fs.ensureDir(Path.join(buildRoot, "build", "rom"));

  const objFiles = [];
  // wla resolves `.include "hdr.asm"` relative to its working dir, and snes_rules
  // runs every tool from the project root with root-relative paths — match that.
  const fromRoot = (p) => Path.relative(buildRoot, p).split(Path.sep).join("/");

  // C sources: 816-tcc -> 816-opt -> constify -> wla-65816 (as snes_rules)
  for (const cFile of cFiles) {
    const base = cFile.replace(/\.c$/, "");
    await spawnTool(
      "Compiling",
      exe("816-tcc"),
      [
        ...includeArgs,
        "-Wall",
        ...(fastrom ? ["-F"] : []),
        ...(hirom ? ["-H"] : []),
        "-c",
        cFile,
        "-o",
        `${base}.ps`,
      ],
      buildRoot,
      { progress, warnings }
    );
    await waitForFile(`${base}.ps`);
    await spawnTool(
      "Optimising",
      tool("816-opt"),
      ["-q", "-i", `${base}.ps`, "-o", `${base}.asp`],
      buildRoot,
      { progress, warnings }
    );
    await waitForFile(`${base}.asp`);
    // Puts the `const` data in ROM; it reads the C source to know which it is
    await spawnTool(
      "Moving constants",
      tool("constify"),
      [cFile, `${base}.asp`, `${base}.asm`],
      buildRoot,
      { progress, warnings }
    );
    await fs.remove(`${base}.asp`);
    await waitForFile(`${base}.asm`);
    await spawnTool(
      "Assembling",
      exe("wla-65816"),
      ["-d", "-s", "-x", "-o", `${fromRoot(base)}.obj`, `${fromRoot(base)}.asm`],
      buildRoot,
      { progress, warnings }
    );
    await waitForFile(`${base}.obj`);
    objFiles.push(`${fromRoot(base)}.obj`);
  }

  // Hand-written / generated asm (hdr.asm, data.asm, ...): wla-65816 only
  for (const sFile of sFiles) {
    const base = sFile.replace(/\.asm$/, "");
    await spawnTool(
      "Assembling",
      exe("wla-65816"),
      ["-d", "-s", "-x", "-o", `${fromRoot(base)}.obj`, fromRoot(sFile)],
      buildRoot,
      { progress, warnings }
    );
    await waitForFile(`${base}.obj`);
    objFiles.push(`${fromRoot(base)}.obj`);
  }

  // Linkfile: local objects (root-relative) + PVSnesLib runtime objects.
  // wlalink on Windows needs native `C:\...` paths for the library objects,
  // not msys-style `/c/...` (per the snes_rules comment).
  const winPath = (p) =>
    process.platform === "win32" ? p.split("/").join("\\") : p;
  const libObjs = (await fs.readdir(libDir))
    .filter((f) => f.endsWith(".obj"))
    .map((f) => winPath(Path.join(libDir, f)));
  const linkfile = ["[objects]"].concat(objFiles).concat(libObjs).join("\n");
  await fs.writeFile(Path.join(buildRoot, "linkfile"), `${linkfile}\n`, "utf8");

  // wlalink writes <name>.sfc and <name>.sym next to its output; snes_rules
  // runs it from the project root, so do the same and move the results.
  progress("Linking game.sfc");
  await spawnTool(
    "Linking",
    exe("wlalink"),
    ["-d", "-s", "-A", "-c", "-L", winPath(libDir), "linkfile", "game.sfc"],
    buildRoot,
    { progress, warnings }
  );
  await waitForFile(Path.join(buildRoot, "game.sfc"));

  const romPath = Path.join(buildRoot, "build", "rom", "game.sfc");
  const symOut = Path.join(buildRoot, "build", "rom", "game.sym");
  await fs.move(Path.join(buildRoot, "game.sfc"), romPath, { overwrite: true });

  // Normalise the symbol file for Mesen (snes_rules strips the ':' too).
  const symSrc = Path.join(buildRoot, "game.sym");
  if (await pathExists(symSrc)) {
    const sym = await fs.readFile(symSrc, "utf8");
    await fs.writeFile(symOut, sym.replace(/:/g, ""), "utf8");
    await fs.remove(symSrc);
  }

  progress(`ROM ready (${romMode} ${romSpeed}, ${banks} banks)`);
  return { romPath };
};

export default buildSnesRom;
export { resolvePvsHome, filterLog, makefileWithSettings, toolchainStamp };
