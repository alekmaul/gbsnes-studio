import fs from "fs-extra";
import rimraf from "rimraf";
import { promisify } from "util";
import Path from "path";
import { engineRoot } from "../../consts";
import copy from "../helpers/fsCopy";
import ejectEngineChangelog from "../project/ejectEngineChangelog";
import l10n from "../helpers/l10n";
import { applyEnginePlugins } from "../plugins/enginePlugins";
import {
  collectNativeCommands,
  generatePluginCmdsSource,
} from "../plugins/nativeCommands";

const rmdir = promisify(rimraf);

const readEngineVersion = async (path) => {
  return (await fs.readJSON(path, "utf8")).version;
}

const readEngineVersionLegacy = async (path) => {
  return (await fs.readFile(path, "utf8"))
    .replace(/#.*/g, "")
    .trim();
}

const ejectBuild = async ({
  projectType = "snes",
  outputRoot = "/tmp",
  projectRoot = "/tmp",
  compiledData,
  nativeCommands,
  progress = () => {},
  warnings = () => {},
} = {}) => {
  const corePath = `${engineRoot}/${projectType}`;
  const localCorePath = `${projectRoot}/assets/engine`;
  const expectedEngineMetaPath = `${corePath}/engine.json`;

  progress(`Unlink ${Path.basename(outputRoot)}`);
  await rmdir(outputRoot);
  await fs.ensureDir(outputRoot);
  progress("Copy default engine");

  await copy(corePath, outputRoot);
  
  const expectedEngineVersion = await readEngineVersion(expectedEngineMetaPath);

  try {
    progress("Looking for local engine in assets/engine");
    await copy(localCorePath, outputRoot);
    progress("Copy local engine");

    const ejectedEngineMetaPath = `${localCorePath}/engine.json`;
    let ejectedEngineVersion;
    try {
      ejectedEngineVersion = await readEngineVersion(ejectedEngineMetaPath);
    } catch (e) {
      try {
        const ejectedEngineVersionLegacyPath = `${localCorePath}/engine_version`;
        ejectedEngineVersion = await readEngineVersionLegacy(ejectedEngineVersionLegacyPath);
      } catch (e2) {
        ejectedEngineVersion = "2.0.0-e1";
      }
    }
    if (ejectedEngineVersion !== expectedEngineVersion) {
      warnings(
        `${l10n("WARNING_ENGINE_OUT_OF_DATE", {
          ejectedEngineVersion,
          expectedEngineVersion,
        })}\n\n${ejectEngineChangelog(ejectedEngineVersion)}`
      );
    }
  } catch (e) {
    progress("Local engine not found, using default engine");
  }

  // Engine plugins (plugins/<id>/engine): files and patches, after the
  // project's own local engine.
  // VERSION comes from webpack.plugins.js; tests run without it.
  const appVersion = typeof VERSION !== "undefined" ? VERSION : undefined;
  await applyEnginePlugins({
    projectRoot,
    outputRoot,
    appVersion,
    expectedEngineVersion,
    progress,
    warnings,
  });

  // The table of the engine plugins' functions (PLUGIN_CMD opcode). Written
  // only when some plugin declares any, so a project without plugin keeps the
  // engine's own empty plugin_cmds.c.
  const natives =
    nativeCommands || (await collectNativeCommands(projectRoot, appVersion));
  if (natives.length > 0) {
    await fs.writeFile(
      `${outputRoot}/src/plugin_cmds.c`,
      generatePluginCmdsSource(natives)
    );
  }

  await fs.ensureDir(`${outputRoot}/src/data`);
  await fs.ensureDir(`${outputRoot}/obj`);
  await fs.ensureDir(`${outputRoot}/build/rom`);

  for (const filename in compiledData.files) {
    if (filename.endsWith(".h")) {
      progress(`Generate header: ${filename}`);
      await fs.writeFile(
        `${outputRoot}/include/${filename}`,
        compiledData.files[filename]
      );
    } else if (filename.endsWith(".o")) {
      progress(`Generate object file: ${filename}`);
      await fs.writeFile(
        `${outputRoot}/obj/${filename}`,
        compiledData.files[filename]
      );      
    } else {
      progress(`Generate data file: ${filename}`);
      await fs.writeFile(
        `${outputRoot}/src/data/${filename}`,
        compiledData.files[filename]
      );
    }
  }
};

export default ejectBuild;
