jest.mock("path");
import PathMock from "path";
import parseAssetPath from "../../../src/lib/helpers/path/parseAssetPath";
const PathActual = jest.requireActual("path");

test.only("Should parse posix asset paths", async () => {
  PathMock.relative = PathActual.posix.relative;
  PathMock.sep = PathActual.posix.sep;

  const projectRoot = "/home/test/projectname";
  const filename = "/home/test/projectname/assets/backgrounds/testing.png";
  const assetFolder = "backgrounds";

  const { relativePath, plugin, file } = parseAssetPath(
    filename,
    projectRoot,
    assetFolder
  );

  expect(plugin).toBe(undefined);
  expect(relativePath).toBe("assets/backgrounds/testing.png");
  expect(file).toBe("testing.png");
});

test.only("Should parse win32 asset paths", async () => {
  PathMock.relative = PathActual.win32.relative;
  PathMock.sep = PathActual.win32.sep;

  const projectRoot = "C:\\home\\test\\projectname";
  const filename =
    "C:\\home\\test\\projectname\\assets\\backgrounds\\testing.png";
  const assetFolder = "backgrounds";

  const { relativePath, plugin, file } = parseAssetPath(
    filename,
    projectRoot,
    assetFolder
  );

  expect(plugin).toBe(undefined);
  expect(relativePath).toBe("assets\\backgrounds\\testing.png");
  expect(file).toBe("testing.png");
});

test.only("Should parse posix plugin paths", async () => {
  PathMock.relative = PathActual.posix.relative;
  PathMock.sep = PathActual.posix.sep;

  const projectRoot = "/home/test/projectname";
  const filename =
    "/home/test/projectname/plugins/myplugin/backgrounds/testing.png";
  const assetFolder = "backgrounds";

  const { relativePath, plugin, file } = parseAssetPath(
    filename,
    projectRoot,
    assetFolder
  );

  expect(plugin).toBe("myplugin");
  expect(relativePath).toBe("plugins/myplugin/backgrounds/testing.png");
  expect(file).toBe("testing.png");
});

test.only("Should parse win32 plugin paths", async () => {
  PathMock.relative = PathActual.win32.relative;
  PathMock.sep = PathActual.win32.sep;

  const projectRoot = "C:\\home\\test\\projectname";
  const filename =
    "C:\\home\\test\\projectname\\plugins\\myplugin\\backgrounds\\testing.png";
  const assetFolder = "backgrounds";

  const { relativePath, plugin, file } = parseAssetPath(
    filename,
    projectRoot,
    assetFolder
  );

  expect(plugin).toBe("myplugin");
  expect(relativePath).toBe("plugins\\myplugin\\backgrounds\\testing.png");
  expect(file).toBe("testing.png");
});

test.only("Should parse posix paths of a plugin with an assets folder", async () => {
  PathMock.relative = PathActual.posix.relative;
  PathMock.sep = PathActual.posix.sep;

  const projectRoot = "/home/test/projectname";
  const filename =
    "/home/test/projectname/plugins/myplugin/assets/backgrounds/sub/testing.png";

  const { relativePath, plugin, file } = parseAssetPath(
    filename,
    projectRoot,
    "backgrounds"
  );

  // "plugin" is the path up to the asset folder, so the file can be rebuilt
  expect(plugin).toBe("myplugin/assets");
  expect(relativePath).toBe(
    "plugins/myplugin/assets/backgrounds/sub/testing.png"
  );
  expect(file).toBe("sub/testing.png");
});

test.only("Should parse win32 paths of a plugin with an assets folder", async () => {
  PathMock.relative = PathActual.win32.relative;
  PathMock.sep = PathActual.win32.sep;

  const projectRoot = "C:\\home\\test\\projectname";
  const filename =
    "C:\\home\\test\\projectname\\plugins\\myplugin\\assets\\sprites\\testing.png";

  const { plugin, file } = parseAssetPath(filename, projectRoot, "sprites");

  expect(plugin).toBe("myplugin/assets");
  expect(file).toBe("testing.png");
});

test.only("A plugin folder named like the asset folder is not mistaken for it", async () => {
  PathMock.relative = PathActual.posix.relative;
  PathMock.sep = PathActual.posix.sep;

  const projectRoot = "/home/test/projectname";
  const filename =
    "/home/test/projectname/plugins/music-pack/music/song.it";

  const { plugin, file } = parseAssetPath(filename, projectRoot, "music");

  expect(plugin).toBe("music-pack");
  expect(file).toBe("song.it");
});

test.only("assetFilename rebuilds the path of a plugin asset in both layouts", () => {
  const { assetFilename } = require("../../../src/lib/helpers/gbstudio");
  PathMock.join = PathActual.posix.join;
  expect(
    assetFilename("/p", "backgrounds", { plugin: "a", filename: "x.png" })
  ).toBe("/p/plugins/a/backgrounds/x.png");
  expect(
    assetFilename("/p", "backgrounds", {
      plugin: "a/assets",
      filename: "x.png"
    })
  ).toBe("/p/plugins/a/assets/backgrounds/x.png");
});
