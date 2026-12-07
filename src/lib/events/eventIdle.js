const l10n = require("../helpers/l10n").default;

const id = "EVENT_IDLE";
const groups = ["EVENT_GROUP_TIMER"];

const fields = [
  {
    label: l10n("FIELD_IDLE_LABEL"),
  },
];

// GB Studio's Idle pauses the script for a single frame: the same as the
// opcode a repeating On Update script ends with
const compile = (input, helpers) => {
  const { nextFrameAwait } = helpers;
  nextFrameAwait();
};

module.exports = {
  id,
  groups,
  fields,
  compile,
};
