/**
 * What the Plugins page does, without any UI: list the repository against the
 * installed plugins, install/update from the repository, remove.
 */
import { listInstalledPlugins } from "./pluginManifest";
import { rootForPluginType } from "./globalPlugins";
import {
  RepositoryPlugin,
  PluginRepository,
  repositoryFileUrl,
} from "./pluginRepository";
import {
  installPluginFromZip,
  removeInstalledPlugin,
  isUpdateAvailable,
} from "./pluginInstaller";
import { downloadBuffer, fetchRepository } from "./pluginDownload";

export type PluginStatus = "available" | "installed" | "update";

export interface PluginRow {
  plugin: RepositoryPlugin;
  status: PluginStatus;
  installedVersion?: string;
  compatible: boolean;
}

export const rowsFor = (
  repository: PluginRepository,
  projectRoot: string,
  appVersion: string,
  globalRoot: string = projectRoot
): PluginRow[] => {
  const installedProject = listInstalledPlugins(projectRoot, appVersion).plugins;
  const installedGlobal =
    globalRoot === projectRoot
      ? installedProject
      : listInstalledPlugins(globalRoot, appVersion).plugins;
  return repository.plugins.map((plugin) => {
    const installed =
      rootForPluginType(plugin.type, projectRoot, globalRoot) === projectRoot
        ? installedProject
        : installedGlobal;
    const found = installed.find((i) => i.manifest.id === plugin.id);
    const compatible = listCompatible(plugin, appVersion);
    if (!found) {
      return { plugin, status: "available", compatible };
    }
    const installedVersion = found.manifest.version;
    return {
      plugin,
      installedVersion,
      compatible,
      status: isUpdateAvailable(installedVersion, plugin.version)
        ? "update"
        : "installed",
    };
  });
};

// eslint-disable-next-line @typescript-eslint/no-var-requires
const semver = require("semver");
const listCompatible = (plugin: RepositoryPlugin, appVersion: string): boolean =>
  !!semver.satisfies(appVersion, plugin.gbsVersion, { includePrerelease: true });

export const loadRepository = (url: string) => fetchRepository(url);

export const installFromRepository = async (
  repositoryUrl: string,
  projectRoot: string,
  plugin: RepositoryPlugin,
  appVersion: string,
  allowIncompatible = false
) => {
  const zip = await downloadBuffer(repositoryFileUrl(repositoryUrl, plugin.filename));
  return installPluginFromZip({
    projectRoot,
    plugin,
    zip,
    appVersion,
    allowIncompatible,
  });
};

export const removePlugin = removeInstalledPlugin;
