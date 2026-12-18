import fs from "fs-extra";
import path from "path";
import os from "os";
import stripInvalidFilenameCharacters from "../helpers/stripInvalidFilenameCharacters";
import { projectTemplatesRoot } from "../../consts";
import copy from "../helpers/fsCopy";
import { templatePluginFolder } from "../plugins/templatePlugins";

const ERR_PROJECT_EXISTS = "ERR_PROJECT_EXISTS";

const createProject = async options => {
  const projectFolderName = stripInvalidFilenameCharacters(options.name);
  const projectPath = path.join(options.path, projectFolderName);
  // a template plugin ("plugin:<folder>") lives in the user's plugins folder
  const pluginTemplate = templatePluginFolder(
    options.target,
    options.globalRoot || ""
  );
  const templatePath =
    pluginTemplate || `${projectTemplatesRoot}/${options.target}`;
  const projectTmpDataPath = `${projectPath}/project.gbsproj`;
  const projectDataPath = `${projectPath}/${projectFolderName}.gbsproj`;
  const { username } = os.userInfo();

  if (fs.existsSync(projectPath)) {
    throw ERR_PROJECT_EXISTS;
  }

  await fs.ensureDir(projectPath);
  await copy(templatePath, projectPath);

  // Replace placeholders in data file
  const dataFile = (await fs.readFile(projectTmpDataPath, "utf8"))
    .replace(/___PROJECT_NAME___/g, projectFolderName)
    .replace(/___AUTHOR___/g, username);

  await fs.writeFile(projectDataPath, dataFile);
  await fs.unlink(projectTmpDataPath);
  if (pluginTemplate) {
    // the plugin's own files do not belong to the new project
    await fs.remove(`${projectPath}/plugin.json`);
    await fs.remove(`${projectPath}/thumbnail.png`);
  }
  return projectDataPath;
};

export default createProject;

export { ERR_PROJECT_EXISTS };
