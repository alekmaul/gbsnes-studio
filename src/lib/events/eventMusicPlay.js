const l10n = require("../helpers/l10n").default;

const id = "EVENT_MUSIC_PLAY";
const groups = ["EVENT_GROUP_MUSIC"];

const fields = [
  {
    key: "musicId",
    type: "music",
    defaultValue: "LAST_MUSIC"
  },
  {
    key: "loop",
    label: l10n("FIELD_LOOP"),
    type: "checkbox",
    defaultValue: true
  }
];

const compile = (input, helpers) => {
  const { musicPlay } = helpers;
  // The box is ticked by default, also for an event saved without it
  musicPlay(input.musicId, input.loop !== false);
};

module.exports = {
  id,
  groups,
  fields,
  compile
};
