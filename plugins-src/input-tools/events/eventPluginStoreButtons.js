const id = "EVENT_PLUGIN_STORE_BUTTONS";
// shown in the editor (a plugin has no translation file for its own events)
const name = "Store Buttons In Variable";
const groups = ["EVENT_GROUP_INPUT"];

const fields = [
  {
    key: "variable",
    label: "Variable",
    type: "variable",
    defaultValue: "LAST_VARIABLE",
  },
];

const compile = (input, helpers) => {
  const { _callNative, getVariableIndex, variables } = helpers;
  const index = getVariableIndex(input.variable, variables);
  _callNative("plugin_store_buttons", index >> 8, index & 255);
};

module.exports = {
  id,
  name,
  groups,
  fields,
  compile,
};
