const id = "EVENT_PLUGIN_GET_SCENE_SIZE";
// shown in the editor (a plugin has no translation file for its own events)
const name = "Get Scene Size";
const groups = ["EVENT_GROUP_VARIABLES"];

const fields = [
  {
    key: "width",
    label: "Width (tiles)",
    type: "variable",
    defaultValue: "LAST_VARIABLE",
  },
  {
    key: "height",
    label: "Height (tiles)",
    type: "variable",
    defaultValue: "LAST_VARIABLE",
  },
];

const compile = (input, helpers) => {
  const { _callNative, getVariableIndex, variables } = helpers;
  const width = getVariableIndex(input.width, variables);
  const height = getVariableIndex(input.height, variables);
  _callNative("plugin_get_scene_size", width >> 8, width & 255, height >> 8, height & 255);
};

module.exports = {
  id,
  name,
  groups,
  fields,
  compile,
};
