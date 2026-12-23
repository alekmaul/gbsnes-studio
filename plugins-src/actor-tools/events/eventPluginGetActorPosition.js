const id = "EVENT_PLUGIN_GET_ACTOR_POSITION";
// shown in the editor (a plugin has no translation file for its own events)
const name = "Get Actor Position (pixels)";
const groups = ["EVENT_GROUP_ACTOR"];

const fields = [
  {
    key: "actorId",
    type: "actor",
    defaultValue: "$self$",
  },
  {
    key: "x",
    label: "X (pixels)",
    type: "variable",
    defaultValue: "LAST_VARIABLE",
  },
  {
    key: "y",
    label: "Y (pixels)",
    type: "variable",
    defaultValue: "LAST_VARIABLE",
  },
];

const compile = (input, helpers) => {
  const { actorSetActive, _callNative, getVariableIndex, variables } = helpers;
  const x = getVariableIndex(input.x, variables);
  const y = getVariableIndex(input.y, variables);
  actorSetActive(input.actorId);
  _callNative("plugin_get_actor_position", x >> 8, x & 255, y >> 8, y & 255);
};

module.exports = {
  id,
  name,
  groups,
  fields,
  compile,
};
