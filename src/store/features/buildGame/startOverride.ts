/**
 * "Run From Here": the game starts in the chosen scene, with the player on the
 * chosen tile, without changing the project's own start settings.
 */
export interface StartOverride {
  startSceneId?: string;
  startX?: number;
  startY?: number;
}

export const withStartOverride = <
  P extends { settings: Record<string, any> }
>(
  project: P,
  { startSceneId, startX, startY }: StartOverride
): P => {
  if (startSceneId === undefined) {
    return project;
  }
  return {
    ...project,
    settings: {
      ...project.settings,
      startSceneId,
      ...(startX !== undefined ? { startX } : {}),
      ...(startY !== undefined ? { startY } : {}),
    },
  };
};
