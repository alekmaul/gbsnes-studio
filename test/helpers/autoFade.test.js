import autoFadePosition from "../../src/lib/helpers/autoFade";

const ev = (command, args = {}, children = undefined) => ({
  command,
  args,
  ...(children && { children }),
});

const setValue = ev("EVENT_SET_VALUE");
const text = ev("EVENT_TEXT");
const fadeIn = ev("EVENT_FADE_IN");
const end = ev("EVENT_END");

test("goes before the first event which needs the screen", () => {
  expect(autoFadePosition([setValue, text, ev("EVENT_WAIT"), end])).toBe(1);
});

test("goes at the end when nothing needs the screen", () => {
  expect(autoFadePosition([setValue, end])).toBe(2);
  expect(autoFadePosition([])).toBe(0);
});

test("a script which fades in itself gets none", () => {
  expect(autoFadePosition([setValue, fadeIn, text])).toBe(null);
});

test("a Fade In after such an event doesn't count", () => {
  expect(autoFadePosition([text, fadeIn])).toBe(0);
});

test("goes before the block which holds such an event", () => {
  const condition = ev("EVENT_IF_TRUE", {}, { true: [end], false: [text, end] });
  expect(autoFadePosition([setValue, condition, end])).toBe(1);
});

test("a Fade In found first inside a block means the script handles it", () => {
  const group = ev("EVENT_GROUP", {}, { true: [fadeIn, end] });
  expect(autoFadePosition([group, text])).toBe(null);
});

test("scripts attached to buttons and timers don't count", () => {
  const input = ev("EVENT_SET_INPUT_SCRIPT", {}, { true: [text, end] });
  const timer = ev("EVENT_SET_TIMER_SCRIPT", {}, { script: [text, end] });
  expect(autoFadePosition([input, timer, ev("EVENT_WAIT")])).toBe(2);
});

test("commented events don't count", () => {
  const commented = ev("EVENT_TEXT", { __comment: true });
  expect(autoFadePosition([commented, setValue, text])).toBe(2);
});
