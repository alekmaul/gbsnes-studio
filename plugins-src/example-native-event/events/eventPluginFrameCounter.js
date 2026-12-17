const id = "EVENT_PLUGIN_FRAME_COUNTER";
const groups = ["EVENT_GROUP_VARIABLES"];

const fields = [
  {
    key: "variable",
    type: "variable",
    defaultValue: "LAST_VARIABLE",
  },
];

const compile = (input, helpers) => {
  const { _callNative, getVariableIndex, variables } = helpers;
  const index = getVariableIndex(input.variable, variables);
  // the function in engine/src/plugin_frame_counter.c reads these 2 bytes
  _callNative("plugin_frame_counter", index >> 8, index & 255);
};

module.exports = {
  id,
  groups,
  fields,
  compile,
};
