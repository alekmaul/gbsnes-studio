const id = "EVENT_CAMERA_LOCK";
const groups = ["EVENT_GROUP_CAMERA"];

const fields = [
  {
    key: "speed",
    type: "cameraSpeed",
    defaultValue: "0"
  }
];

const compile = (input, helpers) => {
  const { cameraLock } = helpers;
  cameraLock(input.speed);
};

module.exports = {
  waitUntilAfterInitFade: true,
  id,
  groups,
  fields,
  compile
};
