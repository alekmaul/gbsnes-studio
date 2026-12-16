import Path from "path";

// A plugin's assets are either directly under its folder
//   plugins/<plugin>/backgrounds/x.png          (older layout)
// or deeper, as in GB Studio 4 asset packs
//   plugins/<plugin>/assets/backgrounds/x.png
// `plugin` is the path from `plugins/` to the asset folder ("<plugin>" or
// "<plugin>/assets"), so that assetFilename() can rebuild the file's path
// from it in both cases.
const extractPluginPath = (relativePath, assetFolder) => {
  const parts = relativePath.split(Path.sep);
  let folderIndex = -1;
  for (let i = parts.length - 2; i >= 2; i--) {
    if (parts[i] === assetFolder) {
      folderIndex = i;
      break;
    }
  }
  if (folderIndex === -1) {
    return undefined;
  }
  return parts.slice(1, folderIndex).join("/");
};

export default (filename, projectRoot, assetFolder) => {
  const relativePath = Path.relative(projectRoot, filename);
  const plugin = relativePath.startsWith("plugins")
    ? extractPluginPath(relativePath, assetFolder)
    : undefined;
  const file = plugin
    ? Path.relative(`plugins/${plugin}/${assetFolder}/`, relativePath)
    : Path.relative(`assets/${assetFolder}/`, relativePath);
  return {
    relativePath,
    plugin,
    file
  };
};
