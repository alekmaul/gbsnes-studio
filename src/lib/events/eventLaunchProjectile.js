const l10n = require("../helpers/l10n").default;

const id = "EVENT_LAUNCH_PROJECTILE";
const groups = ["EVENT_GROUP_ACTOR"];

// As GB Studio 3.2.1's Launch Projectile: a sprite sheet and one of its
// animation states, a source actor with an offset, a direction (fixed, the
// direction of an actor, an angle or a variable holding one), a speed, a
// life time, and how the shot behaves when it hits.
const fields = [
  {
    type: "group",
    fields: [
      {
        key: "spriteSheetId",
        type: "sprite",
        label: l10n("FIELD_SPRITE_SHEET"),
        defaultValue: "LAST_SPRITE",
      },
      {
        key: "spriteStateId",
        type: "animationstate",
        label: l10n("FIELD_ANIMATION_STATE"),
        defaultValue: "",
      },
    ],
  },
  {
    key: "actorId",
    type: "actor",
    label: l10n("FIELD_SOURCE"),
    defaultValue: "$self$",
  },
  {
    type: "group",
    fields: [
      {
        key: "x",
        label: l10n("FIELD_OFFSET_X"),
        type: "number",
        min: -128,
        max: 127,
        width: "50%",
        defaultValue: 0,
      },
      {
        key: "y",
        label: l10n("FIELD_OFFSET_Y"),
        type: "number",
        min: -128,
        max: 127,
        width: "50%",
        defaultValue: 0,
      },
    ],
  },
  {
    type: "group",
    width: "50%",
    fields: [
      {
        key: "otherActorId",
        label: l10n("FIELD_DIRECTION"),
        type: "actor",
        defaultValue: "$self$",
        conditions: [{ key: "directionType", eq: "actor" }],
      },
      {
        key: "direction",
        label: l10n("FIELD_DIRECTION"),
        type: "direction",
        defaultValue: "right",
        conditions: [{ key: "directionType", eq: "direction" }],
      },
      {
        key: "angle",
        label: l10n("FIELD_ANGLE"),
        type: "number",
        defaultValue: 0,
        conditions: [{ key: "directionType", eq: "angle" }],
      },
      {
        key: "angleVariable",
        label: l10n("FIELD_ANGLE"),
        type: "variable",
        defaultValue: "LAST_VARIABLE",
        conditions: [{ key: "directionType", eq: "anglevar" }],
      },
      {
        key: "directionVariable",
        label: l10n("FIELD_DIRECTION"),
        type: "variable",
        defaultValue: "LAST_VARIABLE",
        conditions: [{ key: "directionType", eq: "dirvar" }],
      },
      {
        key: "directionType",
        type: "selectbutton",
        options: [
          ["direction", l10n("FIELD_FIXED_DIRECTION")],
          ["actor", l10n("FIELD_ACTOR_DIRECTION")],
          ["angle", l10n("FIELD_ANGLE")],
          ["anglevar", l10n("FIELD_ANGLE_VARIABLE")],
          ["dirvar", l10n("FIELD_DIRECTION_VARIABLE")],
        ],
        inline: true,
        defaultValue: "direction",
      },
    ],
  },
  {
    key: "initialOffset",
    label: l10n("FIELD_DIRECTION_OFFSET"),
    type: "number",
    min: 0,
    max: 255,
    width: "50%",
    defaultValue: 0,
  },
  {
    type: "group",
    fields: [
      {
        key: "speed",
        label: l10n("FIELD_SPEED"),
        type: "moveSpeed",
        defaultValue: 2,
        width: "50%",
      },
      {
        key: "animSpeed",
        label: l10n("FIELD_ANIMATION_SPEED"),
        type: "animSpeed",
        defaultValue: 15,
        width: "50%",
      },
    ],
  },
  {
    key: "lifeTime",
    label: l10n("FIELD_LIFE_TIME"),
    type: "number",
    min: 0,
    max: 4,
    step: 0.1,
    width: "50%",
    defaultValue: 1,
  },
  {
    type: "group",
    fields: [
      {
        key: "loopAnim",
        label: l10n("FIELD_LOOP_ANIMATION"),
        type: "checkbox",
        alignCheckbox: true,
        defaultValue: true,
      },
      {
        key: "destroyOnHit",
        label: l10n("FIELD_DESTROY_ON_HIT"),
        type: "checkbox",
        alignCheckbox: true,
        defaultValue: true,
      },
    ],
  },
  {
    type: "group",
    fields: [
      {
        key: "collisionGroup",
        label: l10n("FIELD_COLLISION_GROUP"),
        type: "collisionMask",
        width: "50%",
        includePlayer: false,
        defaultValue: "3",
      },
      {
        key: "collisionMask",
        label: l10n("FIELD_COLLIDE_WITH"),
        type: "collisionMask",
        width: "50%",
        includePlayer: true,
        defaultValue: ["1"],
      },
    ],
  },
];

const compile = (input, helpers) => {
  const { launchProjectile, actorSetActive } = helpers;
  actorSetActive(input.actorId);
  launchProjectile(input);
};

module.exports = {
  waitUntilAfterInitFade: true,
  id,
  groups,
  fields,
  compile,
};
