import migrateProject, {
  migrateFrom200r1To200r2Event,
  migrateFrom200r7To200r8Event,
} from "../../src/lib/project/migrateProject";

test("should migrate player set sprite with persist=true to match old default", () => {
  const oldEvent = {
    id: "abc",
    command: "EVENT_PLAYER_SET_SPRITE",
    args: {
      spriteSheetId: "def",
    },
  };
  expect(migrateFrom200r1To200r2Event(oldEvent)).toEqual({
    id: "abc",
    command: "EVENT_PLAYER_SET_SPRITE",
    args: {
      spriteSheetId: "def",
      persist: true,
    },
  });
});

test("should migrate EVENT_PLAYER_SET_SPRITE events from 2.0.0 r1 to 2.0.0 r2", () => {
  const oldProject = {
    _version: "2.0.0",
    settings: {},
    scenes: [
      {
        actors: [],
        triggers: [],
        collisions: [],
        script: [
          {
            id: "abc",
            command: "EVENT_PLAYER_SET_SPRITE",
            args: {
              spriteSheetId: "def",
            },
          },
        ],
        playerHit1Script: [],
        playerHit2Script: [],
        playerHit3Script: [],
      },
    ],
    backgrounds: [],
    customEvents: [],
  };
  const newProject = JSON.parse(JSON.stringify(migrateProject(oldProject)));
  expect(newProject).toEqual({
    _version: "2.0.0",
    _release: "8",
    settings: {
      startMoveSpeed: 1,
      startAnimSpeed: 3,      
    },
    scenes: [
      {
        symbol: "scene_1",
        actors: [],
        triggers: [],
        collisions: [],
        script: [
          {
            id: "abc",
            command: "EVENT_PLAYER_SET_SPRITE",
            args: {
              spriteSheetId: "def",
              persist: true,
            },
          },
        ],
        playerHit1Script: [],
        playerHit2Script: [],
        playerHit3Script: [],
      },
    ],
    backgrounds: [],
    customEvents: [],
    variables: [],
    engineFieldValues: [{
      id: "fade_style",
      value: 0
    }],
  });
});

test("should not migrate EVENT_PLAYER_SET_SPRITE events if already on 2.0.0 r2+", () => {
  const oldProject = {
    _version: "2.0.0",
    _release: "3",
    settings: {},
    scenes: [
      {
        actors: [],
        triggers: [],
        collisions: [],
        script: [
          {
            id: "abc",
            command: "EVENT_PLAYER_SET_SPRITE",
            args: {
              spriteSheetId: "def",
              persist: false,
            },
          },
        ],
        playerHit1Script: [],
        playerHit2Script: [],
        playerHit3Script: [],
      },
    ],
    backgrounds: [],
    customEvents: [],
  };
  const newProject = JSON.parse(JSON.stringify(migrateProject(oldProject)));
  // toMatchObject, not toEqual: scenes now also gain a `symbol` field (r7)
  expect(newProject.scenes).toMatchObject(oldProject.scenes);
});

test("should migrate EVENT_SET_INPUT_SCRIPT events from 2.0.0 r2 to 2.0.0 r4", () => {
  const oldProject = {
    _version: "2.0.0",
    settings: {},
    scenes: [
      {
        actors: [],
        triggers: [],
        collisions: [],
        script: [
          {
            id: "abc",
            command: "EVENT_SET_INPUT_SCRIPT",
            args: {
              input: "a",
            },
          },
        ],
        playerHit1Script: [],
        playerHit2Script: [],
        playerHit3Script: [],
      },
    ],
    backgrounds: [],
    customEvents: [],
  };
  const newProject = JSON.parse(JSON.stringify(migrateProject(oldProject)));
  expect(newProject).toEqual({
    _version: "2.0.0",
    _release: "8",
    settings: {
      startMoveSpeed: 1,
      startAnimSpeed: 3,      
    },    
    scenes: [
      {
        symbol: "scene_1",
        actors: [],
        triggers: [],
        collisions: [],
        script: [
          {
            id: "abc",
            command: "EVENT_SET_INPUT_SCRIPT",
            args: {
              input: ["a"]
            },
          },
        ],
        playerHit1Script: [],
        playerHit2Script: [],
        playerHit3Script: [],
      },
    ],
    backgrounds: [],
    customEvents: [],
    variables: [],
    engineFieldValues: [{
      id: "fade_style",
      value: 0
    }],
  });
});

test("should not migrate 2.0.0 r2 EVENT_SET_INPUT_SCRIPT events if they already were arrays (not sure if possible)", () => {
  const oldProject = {
    _version: "2.0.0",
    settings: {},    
    scenes: [
      {
        actors: [],
        triggers: [],
        collisions: [],
        script: [
          {
            id: "abc",
            command: "EVENT_SET_INPUT_SCRIPT",
            args: {
              input: ["a", "b"],
            },
          },
        ],
        playerHit1Script: [],
        playerHit2Script: [],
        playerHit3Script: [],
      },
    ],
    backgrounds: [],
    customEvents: [],
  };
  const newProject = JSON.parse(JSON.stringify(migrateProject(oldProject)));
  expect(newProject).toEqual({
    _version: "2.0.0",
    _release: "8",
    settings: {
      startMoveSpeed: 1,
      startAnimSpeed: 3,      
    },    
    scenes: [
      {
        symbol: "scene_1",
        actors: [],
        triggers: [],
        collisions: [],
        script: [
          {
            id: "abc",
            command: "EVENT_SET_INPUT_SCRIPT",
            args: {
              input: ["a", "b"]
            },
          },
        ],
        playerHit1Script: [],
        playerHit2Script: [],
        playerHit3Script: [],
      },
    ],
    engineFieldValues: [{
      id: "fade_style",
      value: 0
    }],
    backgrounds: [],
    customEvents: [],
    variables: [],
  });
});

test("should migrate 2.0.0 r4 EVENT_ACTOR_SET_ANIMATION_SPEED events to store as number|null", () => {
  const oldProject = {
    _version: "2.0.0",
    _release: "4",
    settings: {},
    scenes: [
      {
        actors: [],
        triggers: [],
        collisions: [],
        script: [
          {
            id: "abc",
            command: "EVENT_ACTOR_SET_ANIMATION_SPEED",
            args: {
              speed: "5",
            },
          },
          {
            id: "def",
            command: "EVENT_ACTOR_SET_ANIMATION_SPEED",
            args: {},
          },
          {
            id: "xyz",
            command: "EVENT_ACTOR_SET_ANIMATION_SPEED",
            args: {
              speed: "",
            },
          },
          {
            id: "qwe",
            command: "EVENT_ACTOR_SET_ANIMATION_SPEED",
            args: {
              speed: 2,
            },
          },
        ],
        playerHit1Script: [],
        playerHit2Script: [],
        playerHit3Script: [],
      },
    ],
    backgrounds: [],
    customEvents: [],
  };
  const newProject = JSON.parse(JSON.stringify(migrateProject(oldProject)));
  expect(newProject).toEqual({
    _version: "2.0.0",
    _release: "8",
    settings: {
      startAnimSpeed: 3,
      startMoveSpeed: 1,
    },
    scenes: [
      {
        symbol: "scene_1",
        actors: [],
        triggers: [],
        collisions: [],
        script: [
          {
            id: "abc",
            command: "EVENT_ACTOR_SET_ANIMATION_SPEED",
            args: {
              speed: 5,
            },
          },
          {
            id: "def",
            command: "EVENT_ACTOR_SET_ANIMATION_SPEED",
            args: {
              speed: 3,
            },
          },
          {
            id: "xyz",
            command: "EVENT_ACTOR_SET_ANIMATION_SPEED",
            args: {
              speed: null,
            },
          },
          {
            id: "qwe",
            command: "EVENT_ACTOR_SET_ANIMATION_SPEED",
            args: {
              speed: 2,
            },
          },
        ],
        playerHit1Script: [],
        playerHit2Script: [],
        playerHit3Script: [],
      },
    ],
    backgrounds: [],
    customEvents: [],
    variables: [],
  });
});

test("should migrate 2.0.0 r4 EVENT_ACTOR_SET_MOVEMENT_SPEED events to store as number", () => {
  const oldProject = {
    _version: "2.0.0",
    _release: "4",
    settings: {},
    scenes: [
      {
        actors: [],
        triggers: [],
        collisions: [],
        script: [
          {
            id: "abc",
            command: "EVENT_ACTOR_SET_MOVEMENT_SPEED",
            args: {
              speed: "5",
            },
          },
          {
            id: "def",
            command: "EVENT_ACTOR_SET_MOVEMENT_SPEED",
            args: {},
          },
          {
            id: "xyz",
            command: "EVENT_ACTOR_SET_MOVEMENT_SPEED",
            args: {
              speed: "",
            },
          },
          {
            id: "qwe",
            command: "EVENT_ACTOR_SET_MOVEMENT_SPEED",
            args: {
              speed: 2,
            },
          },
        ],
        playerHit1Script: [],
        playerHit2Script: [],
        playerHit3Script: [],
      },
    ],
    backgrounds: [],
    customEvents: [],
  };
  const newProject = JSON.parse(JSON.stringify(migrateProject(oldProject)));
  expect(newProject).toEqual({
    _version: "2.0.0",
    _release: "8",
    settings: {
      startAnimSpeed: 3,
      startMoveSpeed: 1,
    },
    scenes: [
      {
        symbol: "scene_1",
        actors: [],
        triggers: [],
        collisions: [],
        script: [
          {
            id: "abc",
            command: "EVENT_ACTOR_SET_MOVEMENT_SPEED",
            args: {
              speed: 5,
            },
          },
          {
            id: "def",
            command: "EVENT_ACTOR_SET_MOVEMENT_SPEED",
            args: {
              speed: 1,
            },
          },
          {
            id: "xyz",
            command: "EVENT_ACTOR_SET_MOVEMENT_SPEED",
            args: {
              speed: 1,
            },
          },
          {
            id: "qwe",
            command: "EVENT_ACTOR_SET_MOVEMENT_SPEED",
            args: {
              speed: 2,
            },
          },
        ],
        playerHit1Script: [],
        playerHit2Script: [],
        playerHit3Script: [],
      },
    ],
    backgrounds: [],
    customEvents: [],
    variables: [],
  });
});

test("should migrate 2.0.0 r4 EVENT_LAUNCH_PROJECTILE events to store as number", () => {
  const oldProject = {
    _version: "2.0.0",
    _release: "4",
    settings: {},
    scenes: [
      {
        actors: [],
        triggers: [],
        collisions: [],
        script: [
          {
            id: "abc",
            command: "EVENT_LAUNCH_PROJECTILE",
            args: {
              speed: "5",
            },
          },
          {
            id: "def",
            command: "EVENT_LAUNCH_PROJECTILE",
            args: {},
          },
          {
            id: "xyz",
            command: "EVENT_LAUNCH_PROJECTILE",
            args: {
              speed: "",
            },
          },
          {
            id: "qwe",
            command: "EVENT_LAUNCH_PROJECTILE",
            args: {
              speed: 2,
            },
          },
        ],
        playerHit1Script: [],
        playerHit2Script: [],
        playerHit3Script: [],
      },
    ],
    backgrounds: [],
    customEvents: [],
  };
  const newProject = JSON.parse(JSON.stringify(migrateProject(oldProject)));
  expect(newProject).toEqual({
    _version: "2.0.0",
    _release: "8",
    settings: {
      startAnimSpeed: 3,
      startMoveSpeed: 1,
    },
    scenes: [
      {
        symbol: "scene_1",
        actors: [],
        triggers: [],
        collisions: [],
        script: [
          {
            id: "abc",
            command: "EVENT_LAUNCH_PROJECTILE",
            args: {
              speed: 5,
              animSpeed: 15,
              destroyOnHit: true,
              direction: "right",
              directionType: "direction",
              lifeTime: 3,
              loopAnim: true,
            },
          },
          {
            id: "def",
            command: "EVENT_LAUNCH_PROJECTILE",
            args: {
              speed: 2,
              animSpeed: 15,
              destroyOnHit: true,
              direction: "right",
              directionType: "direction",
              lifeTime: 3,
              loopAnim: true,
            },
          },
          {
            id: "xyz",
            command: "EVENT_LAUNCH_PROJECTILE",
            args: {
              speed: 2,
              animSpeed: 15,
              destroyOnHit: true,
              direction: "right",
              directionType: "direction",
              lifeTime: 3,
              loopAnim: true,
            },
          },
          {
            id: "qwe",
            command: "EVENT_LAUNCH_PROJECTILE",
            args: {
              speed: 2,
              animSpeed: 15,
              destroyOnHit: true,
              direction: "right",
              directionType: "direction",
              lifeTime: 3,
              loopAnim: true,
            },
          },
        ],
        playerHit1Script: [],
        playerHit2Script: [],
        playerHit3Script: [],
      },
    ],
    backgrounds: [],
    customEvents: [],
    variables: [],
  });
});

test("Should migrate actors to use number|null for animSpeed and number for moveSpeed", () => {
  const oldProject = {
    _version: "2.0.0",
    _release: "4",
    settings: {},
    scenes: [
      {
        actors: [
          {
            animSpeed: "3",
            moveSpeed: "1",
          },
          {
            animSpeed: undefined,
            moveSpeed: undefined,
          },
          {
            animSpeed: "",
            moveSpeed: "5",
          },
          {
            animSpeed: "1",
            moveSpeed: "2",
          },
        ],
        triggers: [],
        collisions: [],
        script: [],
      },
    ],
    backgrounds: [],
    customEvents: [],
  };

  const newProject = JSON.parse(JSON.stringify(migrateProject(oldProject)));

  expect(newProject).toMatchObject({
    _version: "2.0.0",
    _release: "8",
    settings: {},
    scenes: [
      {
        actors: [
          {
            animSpeed: 3,
            moveSpeed: 1,
          },
          {
            animSpeed: 3,
            moveSpeed: 1,
          },
          {
            animSpeed: null,
            moveSpeed: 5,
          },
          {
            animSpeed: 1,
            moveSpeed: 2,
          },
        ],
        triggers: [],
        collisions: [],
        script: [],
      },
    ],
  });
});

test("Should migrate player to use number|null for animSpeed and number for moveSpeed", () => {
  const oldProject1 = {
    _version: "2.0.0",
    _release: "4",
    settings: {
      startMoveSpeed: "3",
      startAnimSpeed: "1",
    },
    scenes: [],
    backgrounds: [],
    customEvents: [],
  };

  const oldProject2 = {
    _version: "2.0.0",
    _release: "4",
    settings: {
      startMoveSpeed: undefined,
      startAnimSpeed: undefined,
    },
    scenes: [],
    backgrounds: [],
    customEvents: [],
  };

  const oldProject3 = {
    _version: "2.0.0",
    _release: "4",
    settings: {
      startMoveSpeed: "",
      startAnimSpeed: "",
    },
    scenes: [],
    backgrounds: [],
    customEvents: [],
  };

  const newProject1 = JSON.parse(JSON.stringify(migrateProject(oldProject1)));
  const newProject2 = JSON.parse(JSON.stringify(migrateProject(oldProject2)));
  const newProject3 = JSON.parse(JSON.stringify(migrateProject(oldProject3)));

  expect(newProject1).toMatchObject({
    _version: "2.0.0",
    _release: "8",
    settings: {
      startMoveSpeed: 3,
      startAnimSpeed: 1,
    },
    scenes: [],
  });

  expect(newProject2).toMatchObject({
    _version: "2.0.0",
    _release: "8",
    settings: {
      startMoveSpeed: 1,
      startAnimSpeed: 3,
    },
    scenes: [],
  });

  expect(newProject3).toMatchObject({
    _version: "2.0.0",
    _release: "8",
    settings: {
      startMoveSpeed: 1,
      startAnimSpeed: null,
    },
    scenes: [],
  });
});

test("Should migrate actors to use string for collisionGroup", () => {
  const oldProject = {
    _version: "2.0.0",
    _release: "5",
    settings: {},
    scenes: [
      {
        actors: [
          {
            collisionGroup: [],
          },
          {
            collisionGroup: ["2"],
          },   
          {
            collisionGroup: ["1", "2"],
          },                    
          {
            collisionGroup: undefined,
          },
          {
            collisionGroup: "",

          },
          {
            collisionGroup: "3",
          },
        ],
        triggers: [],
        collisions: [],
        script: [],
      },
    ],
    backgrounds: [],
    customEvents: [],
  };

  const newProject = JSON.parse(JSON.stringify(migrateProject(oldProject)));

  expect(newProject).toMatchObject({
    _version: "2.0.0",
    _release: "8",
    settings: {},
    scenes: [
      {
        actors: [
          {
            collisionGroup: "",
          },
          {
            collisionGroup: "2",
          },   
          {
            collisionGroup: "1",
          },                    
          {
            collisionGroup: "",
          },
          {
            collisionGroup: "",
          },
          {
            collisionGroup: "3",
          },
        ],
        triggers: [],
        collisions: [],
        script: [],
      },
    ],
  });
});

test("should migrate 2.0.0 r7 EVENT_LAUNCH_PROJECTILE direction unions to GB Studio 3.2.1's fields", () => {
  const event = (direction) => ({
    id: "a",
    command: "EVENT_LAUNCH_PROJECTILE",
    args: { speed: 2, direction },
  });
  const migrate = (direction) =>
    migrateFrom200r7To200r8Event(event(direction)).args;
  expect(migrate({ type: "direction", value: "left" })).toMatchObject({
    directionType: "direction",
    direction: "left",
    lifeTime: 3,
  });
  expect(migrate({ type: "variable", value: "5" })).toMatchObject({
    directionType: "dirvar",
    directionVariable: "5",
  });
  expect(migrate({ type: "property", value: "player:direction" })).toMatchObject({
    directionType: "actor",
    otherActorId: "player",
  });
  // already migrated: untouched
  const done = { id: "b", command: "EVENT_LAUNCH_PROJECTILE", args: { directionType: "angle", angle: 3 } };
  expect(migrateFrom200r7To200r8Event(done)).toBe(done);
});
