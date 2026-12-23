const l10n = require("../helpers/l10n").default;

const id = "EVENT_WAIT";
const groups = ["EVENT_GROUP_TIMER"];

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
  }
];

const compile = (input, helpers) => {
  const { wait } = helpers;
  if (input.units === "frames") {
    // Exact number of frames, the wait opcode takes at most 255 at a time
    let frames = typeof input.frames === "number" ? input.frames : 30;
    while (frames > 0) {
      const chunk = Math.min(frames, 60);
      wait(chunk);
      frames -= chunk;
    }
    return;
  }
  let seconds = typeof input.time === "number" ? input.time : 0.5;
  // Convert seconds into frames (60fps)
  while (seconds > 0) {
    const time = Math.min(seconds, 1);
    wait(Math.ceil(60 * time));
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
