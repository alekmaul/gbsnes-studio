const id = "EVENT_PLUGIN_GET_ACTOR_COUNT";
// shown in the editor (a plugin has no translation file for its own events)
const name = "Get Actor Count";
const groups = ["EVENT_GROUP_VARIABLES"];

const fields = [
  {
    key: "count",
    label: "Actor count",
    type: "variable",
    defaultValue: "LAST_VARIABLE",
  },
];

const compile = (input, helpers) => {
  const { _callNative, getVariableIndex, variables } = helpers;
  const count = getVariableIndex(input.count, variables);
  _callNative("plugin_get_actor_count", count >> 8, count & 255);
};

module.exports = {
  id,
  name,
  groups,
  fields,
  compile,
};
