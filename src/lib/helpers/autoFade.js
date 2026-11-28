// The automatic fade in of a scene, as GB Studio 3.2.1 does it
// (calculateAutoFadeEventIdDenormalised, eventHelpers.ts): it goes before the
// first event of the On Init script which needs the screen to be seen.

// Index in `script` of the event the fade goes before, script.length when no
// event needs it, or null when the script fades in itself.
const autoFadePosition = (script = []) => {
  // eslint-disable-next-line global-require
  const events = require("../events").default;
  const isComment = (event) => event.args && event.args.__comment;

  // The command of the first event, children included, which waits for the fade
  const firstWaiting = (event) => {
    const handler = events[event.command];
    if (isComment(event) || (handler && handler.allowChildrenBeforeInitFade)) {
      return null;
    }
    if (handler && handler.waitUntilAfterInitFade) {
      return event.command;
    }
    const children = Object.values(event.children || {});
    for (let i = 0; i < children.length; i++) {
      for (let j = 0; j < (children[i] || []).length; j++) {
        const command = firstWaiting(children[i][j]);
        if (command) {
          return command;
        }
      }
    }
    return null;
  };

  for (let i = 0; i < script.length; i++) {
    if (!isComment(script[i])) {
      const command = firstWaiting(script[i]);
      if (command === "EVENT_FADE_IN") {
        return null;
      }
      if (command) {
        return i;
      }
    }
  }
  return script.length;
};

export default autoFadePosition;
