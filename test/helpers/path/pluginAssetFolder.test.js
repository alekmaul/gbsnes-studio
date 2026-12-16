import Path from "path";
import pluginAssetFolder from "../../../src/lib/helpers/path/pluginAssetFolder";

const root = Path.join("/p", "plugins");
const f = (...parts) => Path.join(root, ...parts);

test("finds the asset folder directly under the plugin", () => {
  expect(pluginAssetFolder(root, f("a", "backgrounds", "x.png"))).toBe("backgrounds");
  expect(pluginAssetFolder(root, f("a", "sounds", "s.wav"))).toBe("sounds");
  expect(pluginAssetFolder(root, f("a", "music", "m.it"))).toBe("music");
});

test("finds it under an assets folder, and with sub folders", () => {
  expect(pluginAssetFolder(root, f("a", "assets", "sprites", "x.png"))).toBe("sprites");
  expect(pluginAssetFolder(root, f("a", "assets", "fonts", "sub", "x.png"))).toBe("fonts");
});

test("is not fooled by a plugin named like an asset folder", () => {
  // the plugin's own folder is parts[0], never the asset folder
  expect(pluginAssetFolder(root, f("music", "plugin.json"))).toBeUndefined();
  expect(pluginAssetFolder(root, f("music", "music", "m.mod"))).toBe("music");
});

test("anything else is not an asset", () => {
  expect(pluginAssetFolder(root, f("a", "events", "eventX.js"))).toBeUndefined();
  expect(pluginAssetFolder(root, f("a", "plugin.json"))).toBeUndefined();
});
