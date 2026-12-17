import { createAction } from "@reduxjs/toolkit";

export type BuildType = "web" | "rom";

const buildGame = createAction(
  "buildGame/build",
  (
    {
      buildType = "web",
      exportBuild = false,
      ejectBuild = false,
      startSceneId,
      startX,
      startY,
    }: {
      buildType?: BuildType;
      exportBuild?: boolean;
      ejectBuild?: boolean;
      /** Run From Here: start in this scene... */
      startSceneId?: string;
      /** ...with the player on this tile */
      startX?: number;
      startY?: number;
    } = {
      buildType: "web",
      exportBuild: false,
      ejectBuild: false,
    }
  ) => {
    return {
      payload: {
        buildType,
        exportBuild,
        ejectBuild,
        startSceneId,
        startX,
        startY,
      },
    };
  }
);

const deleteBuildCache = createAction("buildGame/deleteCache");
const ejectEngine = createAction("buildGame/ejectEngine");
const exportProjectData = createAction("buildGame/exportProjectData");

export default {
  buildGame,
  deleteBuildCache,
  ejectEngine,
  exportProjectData,
};
