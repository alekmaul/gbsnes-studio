const id = "EVENT_FADE_OUT";
const groups = ["EVENT_GROUP_SCREEN", "EVENT_GROUP_CAMERA"];

const fields = [
  {
    key: "speed",
    type: "fadeSpeed",
    defaultValue: "2"
  }
];

const compile = (input, helpers) => {
  const { fadeOut } = helpers;
  fadeOut(input.speed);
};

module.exports = {
  waitUntilAfterInitFade: true,
  id,
  groups,
  fields,
  compile
};
