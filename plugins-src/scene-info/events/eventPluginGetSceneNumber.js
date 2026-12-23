const id = "EVENT_PLUGIN_GET_SCENE_NUMBER";
// shown in the editor (a plugin has no translation file for its own events)
const name = "Get Scene Number";
const groups = ["EVENT_GROUP_VARIABLES"];

const fields = [
  {
    key: "variable",
    label: "Scene number",
    type: "variable",
    defaultValue: "LAST_VARIABLE",
  },
];

const compile = (input, helpers) => {
  const { _callNative, getVariableIndex, variables } = helpers;
  const index = getVariableIndex(input.variable, variables);
  _callNative("plugin_get_scene_number", index >> 8, index & 255);
};

module.exports = {
  id,
  name,
  groups,
  fields,
  compile,
};
