const id = "EVENT_PLUGIN_SET_COLLISION_GROUP";
// shown in the editor (a plugin has no translation file for its own events)
const name = "Set Actor Collision Group";
const groups = ["EVENT_GROUP_ACTOR"];

const fields = [
  {
    key: "actorId",
    type: "actor",
    defaultValue: "$self$",
  },
  {
    key: "group",
    label: "Collision group",
    type: "select",
    options: [
      ["", "None"],
      ["player", "Player"],
      ["1", "Group 1"],
      ["2", "Group 2"],
      ["3", "Group 3"],
    ],
    defaultValue: "1",
  },
];

const MASKS = { player: 1, 1: 2, 2: 4, 3: 8 };

const compile = (input, helpers) => {
  const { actorSetActive, _callNative } = helpers;
  actorSetActive(input.actorId);
  _callNative("plugin_set_collision_group", MASKS[input.group] || 0);
};

module.exports = {
  id,
  name,
  groups,
  fields,
  compile,
};
