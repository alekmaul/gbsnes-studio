import openAboutWindow from "about-window";
import settings from "electron-settings";
import { app, Menu, shell } from "electron";
import { assetsRoot } from "./consts";

const isDevMode = process.execPath.match(/[\\/]electron/);

let menu;

const buildMenu = async (plugins = []) => {
  // L10N requires app ready to get locale
  // eslint-disable-next-line global-require
  const l10nHelpers = require("./lib/helpers/l10n");
  const l10n = l10nHelpers.default;
  const locales = l10nHelpers.locales;
  // theme plugins, installed once for the user
  // eslint-disable-next-line global-require
  const { listThemePlugins } = require("./lib/plugins/themePlugins");
  const themePlugins = listThemePlugins(
    // eslint-disable-next-line global-require
    require("electron").app.getPath("userData")
  );

  const template = [
    {
      label: l10n("MENU_FILE"),
      submenu: [
        {
          label: l10n("MENU_NEW_PROJECT"),
          accelerator: "CommandOrControl+N",
          click: () => {
            notifyListeners("new");
          }
        },
        {
          label: l10n("MENU_OPEN"),
          accelerator: "CommandOrControl+O",
          click: () => {
            notifyListeners("open");
          }
        },
        {
          label: l10n("MENU_SWITCH_PROJECT"),
          accelerator: "CommandOrControl+P",
          click: () => {
            notifyListeners("project");
          }
        },
        {
          label: l10n("MENU_SAVE"),
          accelerator: "CommandOrControl+S",
          click: () => {
            notifyListeners("save");
          }
        },
        {
          label: l10n("MENU_SAVE_AS"),
          accelerator: "CommandOrControl+Alt+S",
          click: () => {
            notifyListeners("saveAs");
          }
        },

        { type: "separator" },
        {
          label: l10n("MENU_RELOAD_ASSETS"),
          accelerator: "CommandOrControl+Shift+R",
          click: () => {
            notifyListeners("reloadAssets");
          }
        },
        { type: "separator" },
        { role: "close" }
      ]
    },
    {
      label: l10n("MENU_EDIT"),
      submenu: [
        {
          label: l10n("MENU_UNDO"),
          accelerator: "CommandOrControl+Z",
          click: () => {
            notifyListeners("undo");
          }
        },
        {
          label: l10n("MENU_REDO"),
          accelerator: "CommandOrControl+Shift+Z",
          click: () => {
            notifyListeners("redo");
          }
        },
        { type: "separator" },
        { role: "cut" },
        { role: "copy" },
        { role: "paste" },
        {
          label: l10n("MENU_PASTE_IN_PLACE"),
          accelerator: "Shift+CommandOrControl+V",
          click: () => {
            notifyListeners("pasteInPlace");
          }
        },
        { role: "delete" },
        { role: "selectall" },
      ]
    },
    {
      label: l10n("MENU_GAME"),
      submenu: [
        {
          label: l10n("MENU_RUN"),
          accelerator: "CommandOrControl+B",
          click: () => {
            notifyListeners("run");
          }
        },
        {
          label: l10n("MENU_EXPORT_AS"),
          submenu: [
            {
              label: l10n("MENU_EXPORT_ROM"),
              accelerator: "CommandOrControl+Shift+B",
              click() {
                notifyListeners("build", "rom");
              }
            },
            {
              label: l10n("MENU_EXPORT_WEB"),
              accelerator: "CommandOrControl+Shift+N",
              click() {
                notifyListeners("build", "web");
              },
            },
          ],
        },
        { type: "separator" },
        {
          label: l10n("MENU_ADVANCED"),
          submenu: [
            {
              label: l10n("MENU_EJECT_ENGINE"),
              click() {
                notifyListeners("ejectEngine");
              },
            },
            { type: "separator" },
            {
              label: l10n("MENU_EJECT_PROJECT_BUILD"),
              click() {
                notifyListeners("ejectProject");
              },
            },
            {
              label: l10n("MENU_EJECT_PROJECT_DATA"),
              click() {
                notifyListeners("exportProjectData");
              },
            },
          ],
        },
      ],
    },
    {
      label: l10n("MENU_VIEW"),
      submenu: [
        {
          label: l10n("MENU_GAME_WORLD"),
          accelerator: "CommandOrControl+1",
          click: () => {
            notifyListeners("section", "world");
          }
        },
        {
          label: l10n("MENU_SPRITES"),
          accelerator: "CommandOrControl+2",
          click: () => {
            notifyListeners("section", "sprites");
          }
        },
        {
          label: l10n("MENU_BACKGROUNDS"),
          accelerator: "CommandOrControl+3",
          click: () => {
            notifyListeners("section", "backgrounds");
          }
        },
        {
          label: l10n("MENU_UI_ELEMENTS"),
          accelerator: "CommandOrControl+4",
          click: () => {
            notifyListeners("section", "ui");
          }
        },
        {
          label: l10n("MENU_MUSIC"),
          accelerator: "CommandOrControl+5",
          click: () => {
            notifyListeners("section", "music");
          }
        },
        {
          label: l10n("MENU_DIALOGUE_REVIEW"),
          accelerator: "CommandOrControl+6",
          click: () => {
            notifyListeners("section", "dialogue");
          }
        },
        {
          label: l10n("MENU_BUILD_AND_RUN"),
          accelerator: "CommandOrControl+7",
          click: () => {
            notifyListeners("section", "build");
          }
        },
        {
          label: l10n("MENU_SETTINGS"),
          accelerator: "CommandOrControl+8",
          click: () => {
            notifyListeners("section", "settings");
          }
        },

        { type: "separator" },
        {
          label: l10n("MENU_THEME"),
          submenu: [
            {
              id: "themeDefault",
              label: l10n("MENU_THEME_DEFAULT"),
              type: "checkbox",
              checked: settings.get("theme") === undefined,
              click() {
                notifyListeners("updateSetting", "theme", undefined);
              }
            },
            { type: "separator" },
            {
              id: "themeLight",
              label: l10n("MENU_THEME_LIGHT"),
              type: "checkbox",
              checked: settings.get("theme") === "light",
              click() {
                notifyListeners("updateSetting", "theme", "light");
              }
            },
            {
              id: "themeDark",
              label: l10n("MENU_THEME_DARK"),
              type: "checkbox",
              checked: settings.get("theme") === "dark",
              click() {
                notifyListeners("updateSetting", "theme", "dark");
              }
            }
          ].concat(
            themePlugins.length > 0 ? [{ type: "separator" }] : [],
            themePlugins.map(t => ({
              id: `theme-${t.id}`,
              label: t.name,
              type: "checkbox",
              checked: settings.get("theme") === t.id,
              click() {
                notifyListeners("updateSetting", "theme", t.id);
              }
            }))
          )
        },
        {
          label: l10n("MENU_LANGUAGE"),
          submenu: [].concat(
            [
              {
                id: "localeDefault",
                label: l10n("MENU_LANGUAGE_DEFAULT"),
                type: "checkbox",
                checked: settings.get("locale") === undefined,
                click() {
                  notifyListeners("updateSetting", "locale", undefined);
                }
              },
              { type: "separator" }
            ],
            locales.map(locale => {
              return {
                id: `locale-${locale}`,
                label: l10nHelpers.localeLabel(locale),
                type: "checkbox",
                checked: settings.get("locale") === locale,
                click() {
                  notifyListeners("updateSetting", "locale", locale);
                }
              };
            })
          )
        },
        { type: "separator" },
        {
          id: "showCollisions",
          label: l10n("MENU_SHOW_COLLISIONS"),
          type: "checkbox",
          checked: true,
          click: item => {
            notifyListeners("updateSetting", "showCollisions", item.checked);
          }
        },
        {
          label: l10n("MENU_SHOW_CONNECTIONS"),
          submenu: [
            {
              id: "showConnectionsAll",
              label: l10n("MENU_SHOW_CONNECTIONS_ALL"),
              type: "checkbox",
              checked: settings.get("showConnections") === "all",
              click() {
                notifyListeners("updateSetting", "showConnections", "all");
              }
            },
            {
              id: "showConnectionsSelected",
              label: l10n("MENU_SHOW_CONNECTIONS_SELECTED"),
              type: "checkbox",
              checked: settings.get("showConnections") === "selected" || settings.get("showConnections") === true,
              click() {
                notifyListeners("updateSetting", "showConnections", "selected");
              }
            },
            { type: "separator" },
            {
              id: "showConnectionsNone",
              label: l10n("MENU_SHOW_CONNECTIONS_NONE"),
              type: "checkbox",
              checked: settings.get("showConnections") === false,
              click() {
                notifyListeners("updateSetting", "showConnections", false);
              }
            }
          ]
        },
        {
          id: "showNavigator",
          label: l10n("MENU_SHOW_NAVIGATOR"),
          checked: settings.get("showNavigator") !== false,
          type: "checkbox",
          click: item => {
            notifyListeners("updateSetting", "showNavigator", item.checked);
          }
        },
        { type: "separator" },
        {
          label: l10n("MENU_ZOOM_RESET"),
          accelerator: "CommandOrControl+0",
          click: () => {
            notifyListeners("zoom", "reset");
          }
        },
        {
          label: l10n("MENU_ZOOM_IN"),
          accelerator: "CommandOrControl+=",
          click: () => {
            notifyListeners("zoom", "in");
          }
        },
        {
          label: l10n("MENU_ZOOM_OUT"),
          accelerator: "CommandOrControl+-",
          click: () => {
            notifyListeners("zoom", "out");
          }
        }
      ]
    },
    {
      role: "window",
      submenu: [{ role: "minimize" }]
    },
    {
      role: "help",
      submenu: [
        {
          // A real GB2SNES Studio docs site now exists (docs/, published via
          // the BuildDocs workflow) - no longer sends users to the original
          // gbstudio.dev site, so the "(GB Studio)" suffix is gone too
          // (ported from main's identical fix).
          label: l10n("MENU_DOCUMENTATION"),
          click() {
            shell.openExternal("https://alekmaul.github.io/gbsnes-studio/");
          }
        },
        {
          // Same itch.io page as main/GBSNES Studio (user-confirmed it
          // exists for this branch too).
          label: l10n("MENU_LEARN_MORE"),
          click() {
            shell.openExternal("https://portabledev.itch.io/gbsnes-studio");
          }
        }
      ]
    }
  ];

  const pluginsSubmenu = [
    {
      label: l10n("MENU_PLUGIN_MANAGER"),
      accelerator: "CommandOrControl+9",
      click: () => {
        notifyListeners("section", "plugins");
      }
    }
  ];
  if (plugins && plugins.length > 0) {
    pluginsSubmenu.push({ type: "separator" }, ...plugins);
  }
  template.splice(3, 0, {
    id: "plugins",
    label: l10n("MENU_PLUGINS"),
    submenu: pluginsSubmenu
  });

  if (isDevMode) {
    template[template.length - 3].submenu.push({ type: "separator" });
    template[template.length - 3].submenu.push({
      label: "Debug",
      submenu: [
        { role: "reload" },
        { role: "forcereload" },
        { role: "toggledevtools" }
      ]
    });
  }

  if (process.platform === "darwin") {
    template.unshift({
      label: app.name,
      submenu: [
        {
          label: l10n("MENU_ABOUT"),
          click() {
            openAbout();
          }
        },
        {
          label: l10n("MENU_CHECK_FOR_UPDATES"),
          click: () => {
            notifyListeners("checkUpdates");
          }
        },        
        { type: "separator" },
        {
          label: l10n("MENU_PREFERENCES"),
          accelerator: "CommandOrControl+,",
          click: () => {
            notifyListeners("preferences");
          }
        },
        { type: "separator" },
        { role: "services" },
        { type: "separator" },
        { role: "hide" },
        { role: "hideothers" },
        { role: "unhide" },
        { type: "separator" },
        { role: "quit" }
      ]
    });

    // Edit menu
    template[2].submenu.push(
      { type: "separator" },
      {
        label: l10n("MENU_SPEECH"),
        submenu: [{ role: "startspeaking" }, { role: "stopspeaking" }]
      }
    );

    // Window menu
    template[template.length - 2].submenu = [
      { role: "minimize" },
      { role: "zoom" },
      { type: "separator" },
      { role: "front" }
    ];
  } else {
    // About menu item for Windows / Linux
    template[template.length - 1].submenu.push(
      { type: "separator" },
      {
        label: l10n("MENU_ABOUT"),
        click() {
          openAbout();
        }
      },
      {
        label: l10n("MENU_CHECK_FOR_UPDATES"),
        click: () => {
          notifyListeners("checkUpdates");
        }
      }
    );

    // Edit Preferences for Windows / Linux
    template[1].submenu.push(
      { type: "separator" },
      {
        label: l10n("MENU_PREFERENCES"),
        accelerator: "CommandOrControl+,",
        click: () => {
          notifyListeners("preferences");
        }
      }
    );
  }

  menu = Menu.buildFromTemplate(template);
  Menu.setApplicationMenu(menu);
};

app.on("ready", () => buildMenu([]));

const listeners = {
  new: [],
  open: [],
  project: [],
  save: [],
  saveAs: [],
  checkUpdates: [],
  undo: [],
  redo: [],
  section: [],
  zoom: [],
  reloadAssets: [],
  updateSetting: [],
  run: [],
  build: [],
  ejectEngine: [],
  ejectProject: [],
  exportProjectData: [],
  pasteInPlace: [],
  preferences: []
};

const notifyListeners = (event, ...data) => {
  for (const fn of listeners[event]) {
    fn(...data);
  }
};

const on = (event, fn) => {
  listeners[event].push(fn);
};

const off = (event, fn) => {
  listeners[event] = listeners[event].filter(f => f !== fn);
};

const openAbout = () => {
  return openAboutWindow({
    icon_path: `${assetsRoot}/app/icon/app_icon.png`,
    bug_link_text: `Report bug (git: ${COMMITHASH})`,
    // user-found: with no override, about-window falls back to
    // package.json's own "homepage" field (still gbstudio.dev, the
    // upstream GB Studio site - left as-is on purpose, see CLAUDE.md) for
    // the logo/version click - same itch.io page as MENU_LEARN_MORE above
    // and the update/migrate-warning Download buttons, not the docs site.
    homepage: "https://portabledev.itch.io/gbsnes-studio",
    product_name: "GB2SNES Studio"
  });
};

export default {
  on,
  off,
  ref: () => menu,
  buildMenu: plugins => {
    buildMenu(plugins);
  }
};
