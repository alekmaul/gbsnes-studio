const l10n = require("../helpers/l10n").default;

const id = "EVENT_SET_TIMER_SCRIPT";
const groups = ["EVENT_GROUP_TIMER"];

const fields = [
  {
    label: l10n("FIELD_SET_TIMER")
  },
  {
    key: "timer",
    type: "select",
    label: l10n("FIELD_TIMER"),
    options: [
      [0, "FIELD_TIMER_1"],
      [1, "FIELD_TIMER_2"],
      [2, "FIELD_TIMER_3"],
      [3, "FIELD_TIMER_4"]
    ],
    defaultValue: 0
  },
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
        key: "duration",
        type: "number",
        label: l10n("FIELD_TIMER_DURATION"),
        width: "50%",
        min: 0.25,
        max: 60,
        step: 0.25,
        defaultValue: 10.0,
        conditions: [{ key: "units", ne: "frames" }]
      },
      {
        // The timer counts in steps of 16 frames: the value is rounded to them
        key: "frames",
        type: "number",
        label: l10n("FIELD_TIMER_DURATION"),
        width: "50%",
        min: 16,
        max: 3600,
        step: 16,
        defaultValue: 160,
        conditions: [{ key: "units", eq: "frames" }]
      }
    ]
  },
  {
    key: "__scriptTabs",
    type: "tabs",
    defaultValue: "end",
    values: {
      end: l10n("FIELD_ON_TIMER_END"),
    }
  },
  {
    key: "script",
    type: "events",
    conditions: [
      {
        key: "__scriptTabs",
        in: [undefined, "end"]
      }
    ]
  }
];

const compile = (input, helpers) => {
  const { timerScriptSet } = helpers;
  let duration = (typeof input.duration === "number") ? input.duration : 10.0;
  if (input.units === "frames") {
    const frames = typeof input.frames === "number" ? input.frames : 160;
    duration = frames / 60;
  }
  timerScriptSet(duration, input.script, input.timer || 0);
};

module.exports = {
  allowChildrenBeforeInitFade: true,
  id,
  groups,
  fields,
  compile
};
