const id = "EVENT_PLUGIN_GET_CAMERA_POSITION";
// shown in the editor (a plugin has no translation file for its own events)
const name = "Get Camera Position";
const groups = ["EVENT_GROUP_VARIABLES"];

const fields = [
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
  const { _callNative, getVariableIndex, variables } = helpers;
  const x = getVariableIndex(input.x, variables);
  const y = getVariableIndex(input.y, variables);
  _callNative("plugin_get_camera_position", x >> 8, x & 255, y >> 8, y & 255);
};

module.exports = {
  id,
  name,
  groups,
  fields,
  compile,
};
