const l10n = require("../helpers/l10n").default;

const id = "EVENT_CAMERA_SHAKE";
const groups = ["EVENT_GROUP_CAMERA"];

const fields = [
  {
    type: "group",
    fields: [
      {
        key: "units",
        type: "select",
        label: l10n("FIELD_UNITS"),
        width: "50%",
        options: [
          ["time", l10n("FIELD_SECONDS")],
          ["frames", l10n("FIELD_FRAMES")]
        ],
        defaultValue: "time"
      },
      {
        key: "time",
        type: "number",
        label: l10n("FIELD_DURATION_VALUE"),
        width: "50%",
        min: 0,
        max: 60,
        step: 0.1,
        defaultValue: 0.5,
        conditions: [{ key: "units", ne: "frames" }]
      },
      {
        key: "frames",
        type: "number",
        label: l10n("FIELD_DURATION_VALUE"),
        width: "50%",
        min: 0,
        max: 3600,
        step: 1,
        defaultValue: 30,
        conditions: [{ key: "units", eq: "frames" }]
      }
    ]
  },
  {
    key: "shakeDirection",
    label: l10n("FIELD_DIRECTION"),
    width: "50%",
    type: "select",
    options: [
      ["horizontal", "↔ " + l10n("FIELD_HORIZONTAL")],
      ["vertical", "↕ " + l10n("FIELD_VERTICAL")],
      ["diagonal", "⤡ " + l10n("FIELD_DIAGONAL")]
    ],
    defaultValue: "horizontal"
  }
];

const compile = (input, helpers) => {
  const { cameraShake } = helpers;
  let seconds = typeof input.time === "number" ? input.time : 0.5;
  const shakeDirection = input.shakeDirection;
  let shouldShakeX = true;
  let shouldShakeY = false;
  switch (shakeDirection) {
  	case "horizontal":
  		shouldShakeX = true;
  		shouldShakeY = false;
  		break;
  	case "vertical":
  		shouldShakeX = false;
  		shouldShakeY = true;
  		break;
  	case "diagonal":
  		shouldShakeX = true;
  		shouldShakeY = true;
  		break;
  	default:
  		shouldShakeX = true;
  		shouldShakeY = false;
  }
  if (input.units === "frames") {
    let frames = typeof input.frames === "number" ? input.frames : 30;
    while (frames > 0) {
      const chunk = Math.min(frames, 60);
      cameraShake(shouldShakeX, shouldShakeY, chunk);
      frames -= chunk;
    }
    return;
  }
  // Convert seconds into frames (60fps)
  while (seconds > 0) {
    const time = Math.min(seconds, 1);
    cameraShake(shouldShakeX, shouldShakeY, Math.ceil(60 * time));
    seconds -= time;
  }
};

module.exports = {
  waitUntilAfterInitFade: true,
  id,
  groups,
  fields,
  compile
};
