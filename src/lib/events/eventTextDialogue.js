const trimlines = require("../helpers/trimlines").default;
const l10n = require("../helpers/l10n").default;
const target = require("../compiler/targets").default;

const id = "EVENT_TEXT";
const groups = ["EVENT_GROUP_DIALOGUE"];

// Editor pre-wrap width - mirrors the real engine's own runtime word-wrap
// (ui.c's TXT_COLS), see targets/snes.js.
const wrapLimits = (hasAvatar) => {
  return {
    maxPerLine: hasAvatar ? target.maxTextLineCharsWithAvatar : target.maxTextLineChars,
    maxTotal: hasAvatar ? target.maxTextTotalCharsWithAvatar : target.maxTextTotalChars
  };
};

const fields = [
  {
    key: "text",
    type: "textarea",
    placeholder: l10n("FIELD_TEXT_PLACEHOLDER"),
    updateFn: (string, field, args) => {
      const { maxPerLine, maxTotal } = wrapLimits(!!args.avatarId);
      return trimlines(string, maxPerLine, 4, maxTotal);
    },
    multiple: true,
    defaultValue: ""
  },
  {
    key: "avatarId",
    type: "sprite",
    toggleLabel: l10n("FIELD_ADD_TEXT_AVATAR"),
    label: l10n("FIELD_TEXT_AVATAR"),
    defaultValue: "",
    optional: true,
    filter: sprite => sprite.width === 16 && sprite.height === 16,
    postUpdate: (args, prevArgs) => {
      const { maxPerLine, maxTotal } = wrapLimits(!!args.avatarId);
      return {
        ...args,
        text: Array.isArray(args.text)
          ? args.text.map(string => trimlines(string, maxPerLine, 4, maxTotal))
          : trimlines(args.text, maxPerLine, 4, maxTotal)
      };
    }
  }
];

const compile = (input, helpers) => {
  const {
    textDialogue,
    textSetOpenInstant,
    textSetCloseInstant,
    textRestoreOpenSpeed,
    textRestoreCloseSpeed
  } = helpers;
  if (Array.isArray(input.text)) {
    // Handle multiple blocks of text
    for (let j = 0; j < input.text.length; j++) {
      const rowText = input.text[j];

      // Before first box, make close instant
      if (j === 0) {
        textSetCloseInstant();
      }
      // Before last box, restore close speed
      if (j === input.text.length - 1) {
        textRestoreCloseSpeed();
      }

      textDialogue(rowText || " ", input.avatarId);

      // After first box, make open instant
      if (j === 0) {
        textSetOpenInstant();
      }
      // After last box, restore open speed
      if (j === input.text.length - 1) {
        textRestoreOpenSpeed();
      }
    }
  } else {
    textDialogue(input.text || " ", input.avatarId);
  }
};

module.exports = {
  waitUntilAfterInitFade: true,
  id,
  groups,
  fields,
  compile
};
