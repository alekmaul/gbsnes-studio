import React, { FC, useEffect, useState } from "react";
import { ipcRenderer, remote } from "electron";
import { ThemeProvider } from "styled-components";
import lightTheme from "./lightTheme";
import darkTheme from "./darkTheme";
import lightThemeWin from "./lightThemeWin";
import darkThemeWin from "./darkThemeWin";
import neonTheme from "./neonTheme";
import settings from "electron-settings";
import merge from "lodash/merge";
import cloneDeep from "lodash/cloneDeep";
import { findThemePlugin } from "../../../lib/plugins/themePlugins";
import { ThemeInterface } from "./ThemeInterface";

const { nativeTheme } = remote;

const themeIds = ["dark", "light", "neon"] as const;
type ThemeId = typeof themeIds[number];

const themes: Record<ThemeId, ThemeInterface> = {
  light: lightTheme,
  dark: darkTheme,
  neon: neonTheme,
};

const windowsThemes: Record<ThemeId, ThemeInterface> = {
  light: lightThemeWin,
  dark: darkThemeWin,
  neon: neonTheme,
};

const toThemeId = (value: any, systemShouldUseDarkColors: boolean): ThemeId => {
  if (themeIds.indexOf(value) > -1) {
    return value;
  }
  if (systemShouldUseDarkColors) {
    return "dark";
  }
  return "light";
};

const Provider: FC = ({ children }) => {
  const [theme, setTheme] = useState<ThemeInterface>(lightTheme);
  useEffect(() => {
    const updateAppTheme = () => {
      const wanted = settings.get?.("theme");
      const userData = remote?.app?.getPath("userData");
      const pluginTheme = userData ? findThemePlugin(userData, wanted) : undefined;
      if (pluginTheme) {
        // a theme plugin: the colours it gives over the standard dark/light theme
        const base = (process.platform === "darwin" ? themes : windowsThemes)[
          pluginTheme.type
        ];
        setTheme(merge(cloneDeep(base), pluginTheme.colors));
        return;
      }
      const themeId = toThemeId(wanted, nativeTheme?.shouldUseDarkColors);
      if (process.platform === "darwin") {
        setTheme(themes[themeId]);
      } else {
        setTheme(windowsThemes[themeId]);
      }
    };

    nativeTheme?.on("updated", () => {
      updateAppTheme();
    });

    ipcRenderer?.on("update-theme", () => {
      updateAppTheme();
    });

    updateAppTheme();
  }, []);
  return <ThemeProvider theme={theme}>{children}</ThemeProvider>;
};

export default Provider;
