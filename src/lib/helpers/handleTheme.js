import settings from "electron-settings";
import { ipcRenderer } from "electron";
import { findThemePlugin } from "../plugins/themePlugins";
import darkTheme from "!!raw-loader!../../styles/theme-dark.css";
import lightTheme from "!!raw-loader!../../styles/theme.css";

const { nativeTheme } = require("electron").remote;

const updateMyAppTheme = () => {
  const settingsTheme = settings.get("theme");
  const pluginTheme = findThemePlugin(
    require("electron").remote.app.getPath("userData"),
    settingsTheme
  );
  const theme = pluginTheme
    ? pluginTheme.type
    : settingsTheme === "dark"
      ? "dark"
      : settingsTheme === "light"
      ? "light"
      : "system";

  const darkMode =
    theme === "dark" || (theme === "system" && nativeTheme.shouldUseDarkColors);

  const themeStyle = document.getElementById("theme");
  themeStyle.innerHTML =
    (darkMode ? darkTheme : lightTheme) + (pluginTheme ? pluginTheme.css : "");

  if(nativeTheme.themeSource !== theme) {
    nativeTheme.themeSource = theme;
  }
}

nativeTheme.on("updated", () => {
  updateMyAppTheme();
});

ipcRenderer.on("update-theme", () => {
  updateMyAppTheme();
});

updateMyAppTheme();
