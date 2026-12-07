const id = "EVENT_ACTOR_MOVE_CANCEL";
const groups = ["EVENT_GROUP_ACTOR"];

const fields = [
  {
    key: "actorId",
    type: "actor",
    defaultValue: "$self$",
  },
];

const compile = (input, helpers) => {
  const { actorSetActive, actorMoveCancel } = helpers;
  actorSetActive(input.actorId);
  actorMoveCancel();
};

module.exports = {
  id,
  groups,
  fields,
  compile,
};
