const l10n = require("../helpers/l10n").default;

const id = "EVENT_IF_ACTOR_DISTANCE_FROM_ACTOR";
const groups = ["EVENT_GROUP_CONTROL_FLOW", "EVENT_GROUP_ACTOR"];

const fields = [
  {
    key: "actorId",
    type: "actor",
    defaultValue: "player",
    width: "50%",
  },
  {
    type: "group",
    fields: [
      {
        key: "operator",
        label: l10n("FIELD_COMPARISON"),
        type: "operator",
        width: "50%",
        defaultValue: "<=",
      },
      {
        key: "distance",
        label: l10n("FIELD_DISTANCE"),
        type: "union",
        types: ["number", "variable"],
        defaultType: "number",
        min: 0,
        max: 181,
        width: "50%",
        unitsDefault: "tiles",
        defaultValue: {
          number: 0,
          variable: "LAST_VARIABLE",
        },
      },
    ],
  },
  {
    key: "otherActorId",
    label: l10n("FIELD_FROM"),
    type: "actor",
    defaultValue: "$self$",
    width: "50%",
  },
  {
    key: "true",
    type: "events",
  },
  {
    key: "__collapseElse",
    label: l10n("FIELD_ELSE"),
    type: "collapsable",
    defaultValue: true,
    conditions: [
      {
        key: "__disableElse",
        ne: true,
      },
    ],
  },
  {
    key: "false",
    conditions: [
      {
        key: "__collapseElse",
        ne: true,
      },
      {
        key: "__disableElse",
        ne: true,
      },
    ],
    type: "events",
  },
];

const compile = (input, helpers) => {
  const {
    actorSetActive,
    ifActorDistanceFromActor,
    variableFromUnion,
    temporaryEntityVariable,
  } = helpers;

  const truePath = input.true;
  const falsePath = input.__disableElse ? [] : input.false;

  actorSetActive(input.actorId);
  if (input.distance.type === "number") {
    ifActorDistanceFromActor(
      input.operator,
      input.otherActorId,
      { type: "number", value: input.distance.value },
      truePath,
      falsePath
    );
  } else {
    // A variable, or anything else the picker may give: through a variable
    const distanceVar = variableFromUnion(
      input.distance,
      temporaryEntityVariable(0)
    );
    ifActorDistanceFromActor(
      input.operator,
      input.otherActorId,
      { type: "variable", value: distanceVar },
      truePath,
      falsePath
    );
  }
};

module.exports = {
  id,
  groups,
  fields,
  compile,
};
