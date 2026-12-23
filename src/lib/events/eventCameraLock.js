const l10n = require("../helpers/l10n").default;

const id = "EVENT_CAMERA_LOCK";
const groups = ["EVENT_GROUP_CAMERA"];

const fields = [
  {
    key: "speed",
    type: "cameraSpeed",
    width: "50%",
    defaultValue: "0"
  },
  {
    key: "axis",
    label: l10n("FIELD_LOCK_AXIS"),
    width: "50%",
    type: "togglebuttons",
    options: [
      ["x", "H", l10n("FIELD_HORIZONTAL")],
      ["y", "V", l10n("FIELD_VERTICAL")]
    ],
    allowMultiple: true,
    allowNone: false,
    defaultValue: ["x", "y"]
  }
];

const compile = (input, helpers) => {
  const { cameraLock } = helpers;
  cameraLock(input.speed, input.axis);
};

module.exports = {
  waitUntilAfterInitFade: true,
  id,
  groups,
  fields,
  compile
};
