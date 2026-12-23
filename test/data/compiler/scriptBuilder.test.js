import ScriptBuilder from "../../../src/lib/compiler/scriptBuilder";
import {
  commandIndex as cmd,
  ACTOR_SET_ACTIVE,
  ACTOR_MOVE_TO,
  LAUNCH_PROJECTILE,
  ACTOR_SET_DIRECTION,
  ACTOR_SET_FRAME,
  ACTOR_PUSH,
  TEXT,
  TEXT_MULTI,
  SET_TRUE,
  SET_FALSE,
  SWITCH_SCENE,
  WAIT,
  END,
  SET_VALUE,
  LOAD_VECTORS,
  COPY_VALUE,
  SET_RANDOM_VALUE,
  MATH_ADD_VALUE,
  MATH_SUB_VALUE,
  MATH_MUL_VALUE,
  MATH_DIV_VALUE,
  MATH_MOD_VALUE,
  MUSIC_PLAY,
  MUSIC_STOP,
  CAMERA_MOVE_TO,
  CAMERA_LOCK,
  CAMERA_SHAKE,
  INC_VALUE,
  DEC_VALUE,
  CHOICE,
  TEXT_SET_ANIM_SPEED,
  ACTOR_SET_POSITION,
  ACTOR_SET_POSITION_RELATIVE,
  ACTOR_MOVE_RELATIVE,
  OVERLAY_SHOW,
  OVERLAY_HIDE,
  OVERLAY_MOVE_TO,
  LOAD_DATA,
  SAVE_DATA,
  CLEAR_DATA,
  FADE_IN,
  FADE_OUT,
  MOSAIC_SET,
  ACTOR_MOVE_TO_VALUE,
  ACTOR_SET_POSITION_TO_VALUE,
  ACTOR_GET_POSITION,
  ACTOR_EMOTE,
  ACTOR_INVOKE,
  ACTOR_HIDE,
  ACTOR_SHOW,
  HIDE_SPRITES,
  SHOW_SPRITES,
  RESET_VARIABLES,
  PLAYER_SET_SPRITE,
  SCENE_PUSH_STATE,
  SCENE_POP_STATE,
  SCENE_POP_ALL_STATE,
  SCENE_STATE_RESET,
  ACTOR_SET_MOVE_SPEED,
  ACTOR_SET_ANIM_SPEED,
  NEXT_FRAME,
  IF_TRUE,
  JUMP,
  IF_VALUE_COMPARE,
  IF_INPUT,
  IF_VALUE,
  IF_ACTOR_AT_POSITION,
  IF_ACTOR_DIRECTION,
  IF_SAVED_DATA,
  AWAIT_INPUT,
  REMOVE_INPUT_SCRIPT,
  SET_INPUT_SCRIPT,
  VARIABLE_ADD_FLAGS,
  VARIABLE_CLEAR_FLAGS,
  SOUND_START_TONE,
  SOUND_STOP_TONE,
  SOUND_PLAY_BEEP,
  SOUND_PLAY_CRASH,
  SOUND_PLAY_CUSTOM,
  ACTOR_SET_STATE,
  IF_ACTOR_DISTANCE_FROM_ACTOR,
  ACTOR_MOVE_CANCEL,
  SET_TIMER_SCRIPT,
  TIMER_RESTART,
  TIMER_DISABLE,
  TEXT_WITH_AVATAR,
  MENU,
  ACTOR_SET_SPRITE,
  ACTOR_SET_ANIMATE,
  IF_ACTOR_RELATIVE_TO_ACTOR,
  ENGINE_FIELD_UPDATE,
  ENGINE_FIELD_UPDATE_WORD,
  ENGINE_FIELD_UPDATE_VAR,
  ENGINE_FIELD_UPDATE_VAR_WORD,
  ENGINE_FIELD_STORE,
  ENGINE_FIELD_STORE_WORD
} from "../../../src/lib/events/scriptCommands";
import {
  dirDec,
  operatorDec,
  inputDec
} from "../../../src/lib/compiler/helpers";
import { hi, lo } from "../../../src/lib/helpers/8bit";

test("Should be able to set active actor to player", () => {
  const output = [];
  const sb = new ScriptBuilder(output, {
    scene: {
      actors: []
    }
  });
  sb.actorSetActive("player");
  expect(output).toEqual([cmd(ACTOR_SET_ACTIVE), 0]);
});

test("Should be able to move active actor to position", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.actorMoveTo(5, 6, false, "horizontal");
  expect(output).toEqual([cmd(ACTOR_MOVE_TO), 5, 6, 0, 0]);
});

test("Should default move active actor to position to origin", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.actorMoveTo();
  expect(output).toEqual([cmd(ACTOR_MOVE_TO), 0, 0, 0, 0]);
});

test("Should be able to move active actor relatively", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.actorMoveRelative(5, 6, false, "horizontal");
  expect(output).toEqual([cmd(ACTOR_MOVE_RELATIVE), 5, 0, 6, 0, 0, 0]);
});

// useCollisions=true's wire-format byte was always compiled correctly -
// the user-found bug this guards against was purely engine-side
// (script_cmds.c's BEGIN_MOVE macro unconditionally set ACTOR_NOCLIP,
// ignoring this exact byte - see CLAUDE.md). Existing coverage above only
// exercised useCollisions=false; this closes that gap.
test("Should set the useCollisions byte when moving relatively with collisions enabled", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.actorMoveRelative(5, 6, true, "horizontal");
  expect(output).toEqual([cmd(ACTOR_MOVE_RELATIVE), 5, 0, 6, 0, 1, 0]);
});

test("Should set the useCollisions byte when moving to a position with collisions enabled", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.actorMoveTo(5, 6, true, "horizontal");
  expect(output).toEqual([cmd(ACTOR_MOVE_TO), 5, 6, 1, 0]);
});

test("Should be able to move active actor to position defined by variables", () => {
  const output = [];
  const sb = new ScriptBuilder(output, { variables: ["0", "1"] });
  sb.actorMoveToVariables("0", "1", false, "horizontal");
  expect(output).toEqual([
    cmd(LOAD_VECTORS),
    0,
    0,
    0,
    1,
    cmd(ACTOR_MOVE_TO_VALUE),
    0,
    0
  ]);
});

test("Should be able to move active actor relatively with negative values", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.actorMoveRelative(-5, -6, false, "horizontal");
  expect(output).toEqual([cmd(ACTOR_MOVE_RELATIVE), 5, 1, 6, 1, 0, 0]);
});

test("Should default to relative actor move to no movement", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.actorMoveRelative();
  expect(output).toEqual([cmd(ACTOR_MOVE_RELATIVE), 0, 0, 0, 0, 0, 0]);
});

test("Should be able to reposition active actor", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.actorSetPosition(5, 6);
  expect(output).toEqual([cmd(ACTOR_SET_POSITION), 5, 6]);
});

test("Should default reposition actor to origin", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.actorSetPosition();
  expect(output).toEqual([cmd(ACTOR_SET_POSITION), 0, 0]);
});

test("Should be able to reposition active actor relatively", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.actorSetPositionRelative(5, 6);
  expect(output).toEqual([cmd(ACTOR_SET_POSITION_RELATIVE), 5, 0, 6, 0]);
});

test("Should be able to reposition active actor relatively with negative values", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.actorSetPositionRelative(-5, -6);
  expect(output).toEqual([cmd(ACTOR_SET_POSITION_RELATIVE), 5, 1, 6, 1]);
});

test("Should default to relative actor reposition to no movement", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.actorSetPositionRelative();
  expect(output).toEqual([cmd(ACTOR_SET_POSITION_RELATIVE), 0, 0, 0, 0]);
});

test("Should be able to reposition active actor using variables", () => {
  const output = [];
  const sb = new ScriptBuilder(output, { variables: ["0", "1"] });
  sb.actorSetPositionToVariables("0", "1");
  expect(output).toEqual([
    cmd(LOAD_VECTORS),
    0,
    0,
    0,
    1,
    cmd(ACTOR_SET_POSITION_TO_VALUE)
  ]);
});

test("Should be able to store active actor in variables", () => {
  const output = [];
  const sb = new ScriptBuilder(output, { variables: ["0", "1"] });
  sb.actorGetPosition("0", "1");
  expect(output).toEqual([
    cmd(LOAD_VECTORS),
    0,
    0,
    0,
    1,
    cmd(ACTOR_GET_POSITION)
  ]);
});

test("Should be able to set active actor direction", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.actorSetDirection("right");
  expect(output).toEqual([cmd(ACTOR_SET_DIRECTION), dirDec("right")]);
});

test("Should default set active actor direction to 'down'", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.actorSetDirection();
  expect(output).toEqual([cmd(ACTOR_SET_DIRECTION), dirDec("down")]);
});

test("Should be able to set actor movement speed", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.actorSetMovementSpeed(4);
  expect(output).toEqual([cmd(ACTOR_SET_MOVE_SPEED), 8]);
});

test("Should be able to set actor animation speed", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.actorSetAnimationSpeed(2);
  expect(output).toEqual([cmd(ACTOR_SET_ANIM_SPEED), 2]);
});

test("Should be able to set frame of active actor", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.actorSetFrame(7);
  expect(output).toEqual([cmd(ACTOR_SET_FRAME), 7]);
});

test("Should set missing or empty of frame to 0", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.actorSetFrame();
  sb.actorSetFrame("");
  expect(output).toEqual([cmd(ACTOR_SET_FRAME), 0, cmd(ACTOR_SET_FRAME), 0]);
});

test("Should be able to push active actor", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.actorPush(false);
  expect(output).toEqual([cmd(ACTOR_PUSH), 0]);
});

test("Should be able to push active actor continuing until collision", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.actorPush(true);
  expect(output).toEqual([cmd(ACTOR_PUSH), 1]);
});

test("Should default push active actor to not continue", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.actorPush();
  expect(output).toEqual([cmd(ACTOR_PUSH), 0]);
});

test("Should allow active actor to display emote", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.actorEmote(2);
  expect(output).toEqual([cmd(ACTOR_EMOTE), 2]);
});

test("Should resolve a real Emote entity id to its compiled sheet index", () => {
  const output = [];
  const sb = new ScriptBuilder(output, {
    emotes: [{ id: "emote-a" }, { id: "emote-b" }, { id: "emote-c" }],
  });
  sb.actorEmote("emote-b");
  expect(output).toEqual([cmd(ACTOR_EMOTE), 1]);
});

test("Should fall back to a numeric emoteId when no Emote entities exist yet", () => {
  const output = [];
  const sb = new ScriptBuilder(output, { emotes: [] });
  sb.actorEmote(5);
  expect(output).toEqual([cmd(ACTOR_EMOTE), 5]);
});

test("Should be able to invoke script on active actor", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.actorInvoke();
  expect(output).toEqual([cmd(ACTOR_INVOKE)]);
});

test("Should be able to hide active actor", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.actorHide();
  expect(output).toEqual([cmd(ACTOR_HIDE)]);
});

test("Should be able to show active actor", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.actorShow();
  expect(output).toEqual([cmd(ACTOR_SHOW)]);
});

test("Should be able to change player sprite without persist", () => {
  const output = [];
  const sb = new ScriptBuilder(output, {
    sprites: [{ id: "def" }]
  });
  sb.playerSetSprite("def", false);
  expect(output).toEqual([cmd(PLAYER_SET_SPRITE), 0, 0, 0]);
});

test("Should be able to change player sprite with persist", () => {
  const output = [];
  const sb = new ScriptBuilder(output, {
    sprites: [{ id: "def" }]
  });
  sb.playerSetSprite("def", true);
  expect(output).toEqual([cmd(PLAYER_SET_SPRITE), 0, 0, 1]);
});

// v4: was a Noop with a broken wire format (getSpriteOffset()/scene.sprites,
// GB-only, always inert on this target) - rewritten to the same ARG16
// project-sprite-index format playerSetSprite() uses above, so this asserts
// the exact same 2-byte shape, no persist flag (ACTOR_SET_SPRITE's own
// args_len is 2, not 3).
test("Should be able to change active actor's sprite", () => {
  const output = [];
  const sb = new ScriptBuilder(output, {
    sprites: [{ id: "abc" }, { id: "def" }]
  });
  sb.actorSetSprite("def");
  expect(output).toEqual([cmd(ACTOR_SET_SPRITE), 0, 1]);
});

// v4: a plain field setter, no relation to the On Update subsystem despite
// the stale "needs On Update port" label it used to carry in script_cmds.c.
test("Should be able to toggle active actor's animate-when-stationary flag", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.actorSetAnimate(true);
  expect(output).toEqual([cmd(ACTOR_SET_ANIMATE), 1]);
});

test("Should be able to disable active actor's animate-when-stationary flag", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.actorSetAnimate(false);
  expect(output).toEqual([cmd(ACTOR_SET_ANIMATE), 0]);
});

test("Should be able to hide all sprites", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.spritesHide();
  expect(output).toEqual([cmd(HIDE_SPRITES)]);
});

test("Should be able to show all sprites", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.spritesShow();
  expect(output).toEqual([cmd(SHOW_SPRITES)]);
});

test("Should be able to display text", () => {
  const output = [];
  const strings = ["First Text"];
  const sb = new ScriptBuilder(output, { strings });
  sb.textDialogue("First Text");
  expect(output).toEqual([cmd(TEXT), "__REPLACE:STRING_BANK:0", "__REPLACE:STRING_HI:0", "__REPLACE:STRING_LO:0"]);
  expect(strings).toEqual(["First Text"]);
});

test("Should be able to add additional display text", () => {
  const output = [];
  const strings = ["First Text", "Unused Text"];
  const sb = new ScriptBuilder(output, { strings });
  sb.textDialogue("First Text");
  sb.textDialogue("Second Text");
  expect(output).toEqual([cmd(TEXT), "__REPLACE:STRING_BANK:0", "__REPLACE:STRING_HI:0", "__REPLACE:STRING_LO:0", cmd(TEXT), "__REPLACE:STRING_BANK:2", "__REPLACE:STRING_HI:2", "__REPLACE:STRING_LO:2"]);
  expect(strings).toEqual(["First Text", "Unused Text", "Second Text"]);
});

test("Should default to empty display text", () => {
  const output = [];
  const strings = [];
  const sb = new ScriptBuilder(output, { strings });
  sb.textDialogue();
  expect(output).toEqual([cmd(TEXT), "__REPLACE:STRING_BANK:0", "__REPLACE:STRING_HI:0", "__REPLACE:STRING_LO:0"]);
  expect(strings).toEqual([" "]);
});

test("Should be able to display text with avatar", () => {
  const output = [];
  const strings = ["First Text"];
  const avatars = [{ id: "avatar-1" }, { id: "avatar-2" }];
  const sb = new ScriptBuilder(output, { strings, avatars });
  sb.textDialogue("First Text", "avatar-2");
  expect(output).toEqual([cmd(TEXT_WITH_AVATAR), "__REPLACE:STRING_BANK:0", "__REPLACE:STRING_HI:0", "__REPLACE:STRING_LO:0", 1]);
  expect(strings).toEqual(["First Text"]);
});

// v4 fix (user-asked): GB Studio 3.x's real inline typewriter-speed
// shorthand (!S0!..!S5!) - trimlines.js's own commandRegex already
// recognised it for wrap-math purposes, but nothing turned it into
// anything real; a literal "!S3!" used to compile straight through and
// render as 4 garbage characters on screen. textDialogue() now encodes
// each match into 2 raw bytes before it ever reaches the string table: a
// 0x01 sentinel (ui.c's ui_reveal_char() recognises it, never a real
// printable character) followed by (speed + 1) - the +1 so speed 0 never
// embeds a literal 0x00, which ui.c's ui_subst() would read as the string
// terminator and silently truncate everything after it.
test("Should be able to embed an inline !Sx! typewriter-speed code", () => {
  const output = [];
  const strings = [];
  const sb = new ScriptBuilder(output, { strings });
  sb.textDialogue("Hi!S3!there");
  expect(strings).toEqual([`Hi${String.fromCharCode(1, 4)}there`]);
});

test("Should keep the lines of the SNES text box", () => {
  const strings = [];
  const sb = new ScriptBuilder([], { strings });
  const text = "HELP ME!!!\nMy garden has been overrun\nby a spectacular monster...";
  sb.textDialogue(text);
  expect(strings).toEqual([text]);
});

test("Should wrap a long line at the width of the SNES text box", () => {
  const strings = [];
  const sb = new ScriptBuilder([], { strings, avatars: [{ id: "a" }] });
  sb.textDialogue("abcdefghi abcdefghi abcdefghi abcdefghi");
  sb.textDialogue("abcdefghi abcdefghi abcdefghi", "a");
  expect(strings).toEqual([
    "abcdefghi abcdefghi\nabcdefghi abcdefghi",
    "abcdefghi abcdefghi\nabcdefghi",
  ]);
});

test("Should be able to display choice", () => {
  const output = [];
  const strings = ["Hello World"];
  const sb = new ScriptBuilder(output, { variables: ["0", "1", "2"], strings });
  sb.textChoice("2", { trueText: "One", falseText: "Two" });
  expect(output).toEqual([cmd(CHOICE), 0, 2, "__REPLACE:STRING_BANK:1", "__REPLACE:STRING_HI:1", "__REPLACE:STRING_LO:1"]);
  expect(strings).toEqual(["Hello World", "One\nTwo"]);
});

test("Should not store choice text multiple times", () => {
  const output = [];
  const strings = ["One\nTwo"];
  const sb = new ScriptBuilder(output, { variables: ["0", "1", "2"], strings });
  sb.textChoice("2", { trueText: "One", falseText: "Two" });
  expect(output).toEqual([cmd(CHOICE), 0, 2, "__REPLACE:STRING_BANK:0", "__REPLACE:STRING_HI:0", "__REPLACE:STRING_LO:0"]);
  expect(strings).toEqual(["One\nTwo"]);
});

test("Should be able to display menu with default values", () => {
  const output = [];
  const strings = ["Hello World"];
  const sb = new ScriptBuilder(output, { variables: ["0", "1", "2"], strings });
  sb.textMenu("2", [ "item1", "item2", "item3" ]);
  expect(output).toEqual([cmd(MENU), 0, 2, "__REPLACE:STRING_BANK:1", "__REPLACE:STRING_HI:1", "__REPLACE:STRING_LO:1", 1, 0]);
  expect(strings).toEqual(["Hello World", "item1\nitem2\nitem3"]);
});

test("Should be able to display menu with different config values", () => {
  const output = [];
  const strings = ["Hello World"];
  const sb = new ScriptBuilder(output, { variables: ["0", "1", "2"], strings });

  // cancelOnLastOption = false, cancelOnB = false, layout = "menu"
  sb.textMenu("2", [ "item1", "item2", "item3" ], "menu", false, false);
  // cancelOnLastOption = true, cancelOnB = false, layout = "menu"
  sb.textMenu("2", [ "item1", "item2", "item3" ], "menu", true, false);
  // cancelOnLastOption = false, cancelOnB = true, layout = "menu"
  sb.textMenu("2", [ "item1", "item2", "item3" ], "menu", false, true);
  // cancelOnLastOption = true, cancelOnB = true, layout = "menu"
  sb.textMenu("2", [ "item1", "item2", "item3" ], "menu", true, true);

  // cancelOnLastOption = false, cancelOnB = false, layout = "dialogue"
  sb.textMenu("2", [ "item1", "item2", "item3" ], "dialogue", false, false);
  // cancelOnLastOption = true, cancelOnB = false, layout = "dialogue"
  sb.textMenu("2", [ "item1", "item2", "item3" ], "dialogue", true, false);
  // cancelOnLastOption = false, cancelOnB = true, layout = "dialogue"
  sb.textMenu("2", [ "item1", "item2", "item3" ], "dialogue", false, true);
  // cancelOnLastOption = true, cancelOnB = true, layout = "menu"
  sb.textMenu("2", [ "item1", "item2", "item3" ], "dialogue", true, true);

  expect(output).toEqual([
    cmd(MENU), 0, 2, "__REPLACE:STRING_BANK:1", "__REPLACE:STRING_HI:1", "__REPLACE:STRING_LO:1", 1, 0,
    cmd(MENU), 0, 2, "__REPLACE:STRING_BANK:1", "__REPLACE:STRING_HI:1", "__REPLACE:STRING_LO:1", 1, 1,
    cmd(MENU), 0, 2, "__REPLACE:STRING_BANK:1", "__REPLACE:STRING_HI:1", "__REPLACE:STRING_LO:1", 1, 2,
    cmd(MENU), 0, 2, "__REPLACE:STRING_BANK:1", "__REPLACE:STRING_HI:1", "__REPLACE:STRING_LO:1", 1, 3,

    cmd(MENU), 0, 2, "__REPLACE:STRING_BANK:1", "__REPLACE:STRING_HI:1", "__REPLACE:STRING_LO:1", 0, 0,
    cmd(MENU), 0, 2, "__REPLACE:STRING_BANK:1", "__REPLACE:STRING_HI:1", "__REPLACE:STRING_LO:1", 0, 1,
    cmd(MENU), 0, 2, "__REPLACE:STRING_BANK:1", "__REPLACE:STRING_HI:1", "__REPLACE:STRING_LO:1", 0, 2,
    cmd(MENU), 0, 2, "__REPLACE:STRING_BANK:1", "__REPLACE:STRING_HI:1", "__REPLACE:STRING_LO:1", 0, 3,
  ]);
  expect(strings).toEqual(["Hello World", "item1\nitem2\nitem3"]);
});

test("Should be able to set text box to open instantly", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.textSetOpenInstant();
  expect(output).toEqual([cmd(TEXT_MULTI), 1]);
});

test("Should be able to restore text box open speed", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.textRestoreOpenSpeed();
  expect(output).toEqual([cmd(TEXT_MULTI), 3]);
});

test("Should be able to set text box to close instantly", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.textSetCloseInstant();
  expect(output).toEqual([cmd(TEXT_MULTI), 0]);
});

test("Should be able to set text animation speeds", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.textSetAnimSpeed(1, 2, 3);
  expect(output).toEqual([cmd(TEXT_SET_ANIM_SPEED), 1, 2, 3, 1]);
});

test("Should be able to restore text box close speed", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.textRestoreCloseSpeed();
  expect(output).toEqual([cmd(TEXT_MULTI), 2]);
});

test("Should be able to set variable to true", () => {
  const output = [];
  const sb = new ScriptBuilder(output, { variables: ["0"] });
  sb.variableSetToTrue("0");
  expect(output).toEqual([cmd(SET_TRUE), 0, 0]);
});

test("Should be able to set variable to false", () => {
  const output = [];
  const sb = new ScriptBuilder(output, { variables: ["0", "1"] });
  sb.variableSetToFalse("1");
  expect(output).toEqual([cmd(SET_FALSE), 0, 1]);
});

test("Should be able to set variable to value", () => {
  const output = [];
  const sb = new ScriptBuilder(output, { variables: ["0"] });
  sb.variableSetToValue("0", 5);
  expect(output).toEqual([cmd(SET_VALUE), 0, 0, 0, 5]);
});

test("Should compile variable values as signed 16 bit", () => {
  const output = [];
  const sb = new ScriptBuilder(output, { variables: ["0"] });
  sb.variableSetToValue("0", 1000);
  sb.variableSetToValue("0", -2);
  // a value may reach the compiler as a string
  sb.variableSetToValue("0", "-32768");
  expect(output).toEqual([
    cmd(SET_VALUE), 0, 0, 0x03, 0xe8,
    cmd(SET_VALUE), 0, 0, 0xff, 0xfe,
    cmd(SET_VALUE), 0, 0, 0x80, 0x00
  ]);
});

test("Should be able to copy one variable to another", () => {
  const output = [];
  const sb = new ScriptBuilder(output, { variables: ["0", "1"] });
  sb.variableCopy("0", "1");
  expect(output).toEqual([cmd(LOAD_VECTORS), 0, 0, 0, 1, cmd(COPY_VALUE)]);
});

test("Should be able to set variable to random number", () => {
  const output = [];
  const sb = new ScriptBuilder(output, { variables: ["0"] });
  sb.variableSetToRandom("0", -10, 5000);
  expect(output).toEqual([
    cmd(SET_RANDOM_VALUE), 0, 0, 0xff, 0xf6, 0x13, 0x88
  ]);
});

test("Should be able to add variables", () => {
  const output = [];
  const sb = new ScriptBuilder(output, { variables: ["0", "1"], clamp: true });
  sb.variablesAdd("0", "1", true);
  expect(output).toEqual([cmd(LOAD_VECTORS), 0, 0, 0, 1, cmd(MATH_ADD_VALUE), 1]);
});

test("Should be able to subtract variables", () => {
  const output = [];
  const sb = new ScriptBuilder(output, { variables: ["0", "1"], clamp: true });
  sb.variablesSub("1", "0", true);
  expect(output).toEqual([cmd(LOAD_VECTORS), 0, 1, 0, 0, cmd(MATH_SUB_VALUE), 1]);
});

test("Should be able to multiply variables", () => {
  const output = [];
  const sb = new ScriptBuilder(output, { variables: ["0", "1"] });
  sb.variablesMul("1", "0");
  expect(output).toEqual([cmd(LOAD_VECTORS), 0, 1, 0, 0, cmd(MATH_MUL_VALUE)]);
});

test("Should be able to divide variables", () => {
  const output = [];
  const sb = new ScriptBuilder(output, { variables: ["0", "1", "2"] });
  sb.variablesDiv("2", "1");
  expect(output).toEqual([cmd(LOAD_VECTORS), 0, 2, 0, 1, cmd(MATH_DIV_VALUE)]);
});

test("Should be able to modulus variables", () => {
  const output = [];
  const sb = new ScriptBuilder(output, { variables: ["0", "1"] });
  sb.variablesMod("0", "1");
  expect(output).toEqual([cmd(LOAD_VECTORS), 0, 0, 0, 1, cmd(MATH_MOD_VALUE)]);
});

test("Should be able to increment a variable", () => {
  const output = [];
  const sb = new ScriptBuilder(output, { variables: ["0"] });
  sb.variableInc("0");
  expect(output).toEqual([cmd(INC_VALUE), 0, 0]);
});

test("Should be able to decrement a variable", () => {
  const output = [];
  const sb = new ScriptBuilder(output, { variables: ["0"] });
  sb.variableDec("0");
  expect(output).toEqual([cmd(DEC_VALUE), 0, 0]);
});

test("Should be able to reset all variables to false", () => {
  const output = [];
  const sb = new ScriptBuilder(output, { variables: ["0"] });
  sb.variablesReset();
  expect(output).toEqual([cmd(RESET_VARIABLES)]);
});

test("Should be able to add flags to a variable", () => {
  const output = [];
  const sb = new ScriptBuilder(output, { variables: ["0"] });
  sb.variableAddFlags("0", 129);
  expect(output).toEqual([cmd(VARIABLE_ADD_FLAGS), 0, 0, 0, 129]);
});

test("Should be able to clear flags to a variable", () => {
  const output = [];
  const sb = new ScriptBuilder(output, { variables: ["0"] });
  sb.variableClearFlags("0", 129);
  expect(output).toEqual([cmd(VARIABLE_CLEAR_FLAGS), 0, 0, 0, 129]);
});

test("Should be able to show a white overlay", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.overlayShow("white", 2, 3);
  // Authored row 3 (of 18) scales to the SNES's real 28-row screen.
  expect(output).toEqual([cmd(OVERLAY_SHOW), 1, 2, 5]);
});

test("Should be able to show a black overlay", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.overlayShow("black", 2, 3);
  expect(output).toEqual([cmd(OVERLAY_SHOW), 0, 2, 5]);
});

test("Should default to white overlay covering screen", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.overlayShow();
  expect(output).toEqual([cmd(OVERLAY_SHOW), 1, 0, 0]);
});

test("Should be able to hide the overlay", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.overlayHide();
  expect(output).toEqual([cmd(OVERLAY_HIDE)]);
});

test("Should be able to move the overlay", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.overlayMoveTo(4, 9, 1);
  // Authored row 9 (of 18) scales to the SNES's real 28-row screen.
  expect(output).toEqual([cmd(OVERLAY_MOVE_TO), 4, 14, 1]);
});

test("Should default to moving the overlay instantly offscreen", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.overlayMoveTo();
  // Authored row 18 (fully hidden) scales to row 28, the real screen bottom.
  expect(output).toEqual([cmd(OVERLAY_MOVE_TO), 0, 28, 0]);
});

test("Should be able to switch scene", () => {
  const output = [];
  const sb = new ScriptBuilder(output, {
    scenes: [
      {
        id: "abc"
      }
    ]
  });
  sb.sceneSwitch("abc", 5, 9, "up", 2, 0);
  expect(output).toEqual([cmd(SWITCH_SCENE), 0, 0, 5, 9, dirDec("up"), 2, 0]);
});

test("Should skip switching scene if not found", () => {
  const output = [];
  const sb = new ScriptBuilder(output, {
    scenes: [
      {
        id: "abc"
      }
    ]
  });
  sb.sceneSwitch("def", 5, 9, "up", 2, 0);
  expect(output).toEqual([]);
});

test("Should default scene switch to facing downwards at origin with default fade", () => {
  const output = [];
  const sb = new ScriptBuilder(output, {
    scenes: [
      {
        id: "abc"
      }
    ]
  });
  sb.sceneSwitch("abc");
  expect(output).toEqual([cmd(SWITCH_SCENE), 0, 0, 0, 0, dirDec("down"), 2, 0]);
});

test("Should be able to store current scene on stack", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.scenePushState();
  expect(output).toEqual([cmd(SCENE_PUSH_STATE)]);
});

test("Should be able to pop scene from stack", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.scenePopState(3);
  expect(output).toEqual([cmd(SCENE_POP_STATE), 3]);
});

test("Should be able to pop all scenes from stack", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.scenePopAllState(1);
  expect(output).toEqual([cmd(SCENE_POP_ALL_STATE), 1]);
});

test("Should be able to reset scene stack", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.sceneResetState();
  expect(output).toEqual([cmd(SCENE_STATE_RESET)]);
});

test("Should be able to move camera to position", () => {
  const output = [];
  const sb = new ScriptBuilder(output, {
    scene: {
      width: 64,
      height: 56
    }
  });
  sb.cameraMoveTo(5, 6, 0);
  expect(output).toEqual([cmd(CAMERA_MOVE_TO), 5, 6, 0]);
});

test("Should limit camera position to screen bounds", () => {
  const output = [];
  const sb = new ScriptBuilder(output, {
    scene: {
      width: 64,
      height: 56
    }
  });
  // Screen is 32x28 tiles (targets/snes.js), so the clamp caps at
  // scene size - screen size on each axis.
  sb.cameraMoveTo(90, 90, 0);
  expect(output).toEqual([cmd(CAMERA_MOVE_TO), 32, 28, 0]);
});

test("Should set camera move speed flag", () => {
  const output = [];
  const sb = new ScriptBuilder(output, {
    scene: {
      width: 64,
      height: 56
    }
  });
  sb.cameraMoveTo(5, 6, 2);
  expect(output).toEqual([cmd(CAMERA_MOVE_TO), 5, 6, 33]);
});

test("Should be able to lock camera to player position", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.cameraLock(0);
  expect(output).toEqual([cmd(CAMERA_LOCK), 0, 3]);
});

test("Should be able to lock camera with speed flag", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.cameraLock(3);
  expect(output).toEqual([cmd(CAMERA_LOCK), 35, 3]);
  output.length = 0;
  sb.cameraLock(0, ["x"]);
  expect(output).toEqual([cmd(CAMERA_LOCK), 0, 1]);
  output.length = 0;
  sb.cameraLock(0, ["y"]);
  expect(output).toEqual([cmd(CAMERA_LOCK), 0, 2]);
});

test("Should be able to shake camera for a number of frames", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.cameraShake(true, false, 3);
  expect(output).toEqual([cmd(CAMERA_SHAKE), 1, 0, 3]);
});

test("Should be able to conditionally execute if variable is true", () => {
  const output = [];
  const sb = new ScriptBuilder(output, {
    variables: ["0", "1"],
    compileEvents: () => {
      output.push(99);
    }
  });
  sb.ifVariableTrue("1", [], []);
  expect(output).toEqual([cmd(IF_TRUE), 0, 1, 0, 9, 99, cmd(JUMP), 0, 10, 99]);
});

test("Should be able to conditionally execute if variable matches a value", () => {
  const output = [];
  const sb = new ScriptBuilder(output, {
    variables: ["0", "1"],
    compileEvents: () => {
      output.push(99);
    }
  });
  sb.ifVariableValue("1", "==", 300, [], []);
  expect(output).toEqual([
    cmd(IF_VALUE),
    0,
    1,
    operatorDec("=="),
    0x01,
    0x2c,
    0,
    12,
    99,
    cmd(JUMP),
    0,
    13,
    99
  ]);
});

test("Should be able to conditionally execute if variable matches another", () => {
  const output = [];
  const sb = new ScriptBuilder(output, {
    variables: ["0", "1"],
    compileEvents: () => {
      output.push(99);
    }
  });
  sb.ifVariableCompare("0", "==", "1", [], []);
  expect(output).toEqual([
    cmd(LOAD_VECTORS),
    0,
    0,
    0,
    1,
    cmd(IF_VALUE_COMPARE),
    operatorDec("=="),
    0,
    13,
    99,
    cmd(JUMP),
    0,
    14,
    99
  ]);
});

test("Should be able to conditionally execute if input is pressed", () => {
  const output = [];
  const sb = new ScriptBuilder(output, {
    compileEvents: () => {
      output.push(99);
    }
  });
  sb.ifInput(["a", "b"], [], []);
  expect(output).toEqual([
    cmd(IF_INPUT),
    inputDec(["a", "b"]) & 0xff,
    (inputDec(["a", "b"]) >> 8) & 0xff,
    0,
    9,
    99,
    cmd(JUMP),
    0,
    10,
    99
  ]);
});

test("Should be able to conditionally execute if active actor is at a position", () => {
  const output = [];
  const sb = new ScriptBuilder(output, {
    compileEvents: () => {
      output.push(99);
    }
  });
  sb.ifActorAtPosition(5, 8, [], []);
  expect(output).toEqual([
    cmd(IF_ACTOR_AT_POSITION),
    5,
    8,
    0,
    9,
    99,
    cmd(JUMP),
    0,
    10,
    99
  ]);
});

// v4: no relation to the On Update subsystem despite the stale "needs On
// Update port" label it used to carry in script_cmds.c - a plain position
// compare between the active actor and a second actor slot, same
// true/false jump-target shape as every other IF_* opcode (see
// ifActorAtPosition above).
test("Should be able to conditionally execute if active actor is relative to another actor", () => {
  const output = [];
  const sb = new ScriptBuilder(output, {
    scene: {
      actors: [{ id: "npc1" }]
    },
    compileEvents: () => {
      output.push(99);
    }
  });
  sb.ifActorRelativeToActor("left", "npc1", [], []);
  expect(output).toEqual([
    cmd(IF_ACTOR_RELATIVE_TO_ACTOR),
    2,
    1,
    0,
    9,
    99,
    cmd(JUMP),
    0,
    10,
    99
  ]);
});

test("Should compare the distance to another actor with a number of tiles", () => {
  const output = [];
  const sb = new ScriptBuilder(output, {
    scene: { actors: [{ id: "npc1" }] },
    compileEvents: () => {
      output.push(99);
    }
  });
  sb.ifActorDistanceFromActor(
    "<=",
    "npc1",
    { type: "number", value: 4 },
    [],
    []
  );
  expect(output).toEqual([
    cmd(IF_ACTOR_DISTANCE_FROM_ACTOR),
    operatorDec("<="),
    1,
    0,
    0,
    4,
    0,
    12,
    99,
    cmd(JUMP),
    0,
    13,
    99
  ]);
});

test("Should compare the distance to another actor with a variable", () => {
  const output = [];
  const sb = new ScriptBuilder(output, {
    scene: { actors: [{ id: "npc1" }] },
    variables: ["0", "1", "2"],
    compileEvents: () => {
      output.push(99);
    }
  });
  sb.ifActorDistanceFromActor(
    ">",
    "npc1",
    { type: "variable", value: "2" },
    [],
    []
  );
  expect(output.slice(0, 6)).toEqual([
    cmd(IF_ACTOR_DISTANCE_FROM_ACTOR),
    operatorDec(">"),
    1,
    1,
    0,
    2
  ]);
});

test("Should clamp the distance to what fits the engine", () => {
  const output = [];
  const sb = new ScriptBuilder(output, {
    scene: { actors: [{ id: "npc1" }] },
    compileEvents: () => {}
  });
  sb.ifActorDistanceFromActor("<", "npc1", { type: "number", value: 999 }, [], []);
  expect(output.slice(3, 6)).toEqual([0, 0, 255]);
});

describe("Launch Projectile (GB Studio 3.2.1's fields)", () => {
  const launch = (input, options = {}) => {
    const output = [];
    const sb = new ScriptBuilder(output, {
      spriteSlots: ["", "bullet"],
      stateOrder: ["", "fast"],
      scene: { actors: [{ id: "npc1" }] },
      entity: { id: "npc1" },
      variables: ["0", "7"],
      ...options,
    });
    sb.launchProjectile({
      spriteSheetId: "bullet",
      actorId: "$self$",
      collisionGroup: "1",
      collisionMask: ["player"],
      ...input,
    });
    return output;
  };

  test("a fixed direction becomes an angle, with GB's defaults", () => {
    expect(launch({ directionType: "direction", direction: "left", speed: 2 })).toEqual([
      cmd(LAUNCH_PROJECTILE),
      1, // sheet slot
      0, // state
      0, 0, 192, // angle type, left
      0, 0, // offsets
      0, // initial offset
      32, // 2 px per frame in 1/16 px
      15, // animation tick mask
      60, // 1 second
      1, // loop animation, destroyed by a hit
      (1 << 4) + 2, // collide with the player, group "1"
    ]);
  });

  test("state, offsets, angle, life time and the flags", () => {
    const out = launch({
      directionType: "angle",
      angle: 300,
      spriteStateId: "fast",
      x: -3,
      y: 5,
      initialOffset: 12,
      speed: 3,
      animSpeed: 1,
      lifeTime: 2.5,
      loopAnim: false,
      destroyOnHit: false,
    });
    expect(out.slice(1, 3)).toEqual([1, 1]);
    expect(out.slice(3, 6)).toEqual([0, 0, 44]); // 300 % 256
    expect(out.slice(6, 9)).toEqual([253, 5, 12]);
    expect(out[9]).toBe(64);
    expect(out.slice(10, 13)).toEqual([1, 150, 2]);
  });

  test("an angle in a variable, a direction variable, an actor's direction", () => {
    expect(launch({ directionType: "anglevar", angleVariable: "7" }).slice(3, 6)).toEqual([1, 0, 1]);
    expect(launch({ directionType: "dirvar", directionVariable: "7" }).slice(3, 6)).toEqual([3, 0, 1]);
    expect(
      launch({ directionType: "actor", actorId: "npc1", otherActorId: "npc1" }).slice(3, 6)
    ).toEqual([2, 0, 255]); // the source itself
    expect(
      launch({ directionType: "actor", actorId: "player", otherActorId: "npc1" }).slice(3, 6)
    ).toEqual([2, 0, 1]); // npc1 is actor 1 (the player is 0)
  });
});

test("Should cancel the move of the active actor", () => {
  const output = [];
  const sb = new ScriptBuilder(output, {});
  sb.actorMoveCancel();
  expect(output).toEqual([cmd(ACTOR_MOVE_CANCEL)]);
});

test("Should be able to conditionally execute if active actor is facing direction", () => {
  const output = [];
  const sb = new ScriptBuilder(output, {
    compileEvents: () => {
      output.push(99);
    }
  });
  sb.ifActorDirection("up", [], []);
  expect(output).toEqual([
    cmd(IF_ACTOR_DIRECTION),
    dirDec("up"),
    0,
    8,
    99,
    cmd(JUMP),
    0,
    9,
    99
  ]);
});

test("Should be able to conditionally execute if data is saved", () => {
  const output = [];
  const sb = new ScriptBuilder(output, {
    compileEvents: () => {
      output.push(99);
    }
  });
  sb.ifDataSaved(0, [], []);
  expect(output).toEqual([cmd(IF_SAVED_DATA), 0, 0, 8, 99, cmd(JUMP), 0, 9, 99]);
});

test("Should be able to define a label", () => {
  const output = [5, 6];
  const sb = new ScriptBuilder(output, {
    compileEvents: () => {
      output.push(99);
    },
    labels: {}
  });
  sb.labelDefine("my_label");
  expect(sb.options.labels.my_label).toBe(2);
});

test("Should be replace gotos with label ptrs if found", () => {
  const output = [5, 6, "goto: my_label", 0, 0, 7, 8];
  const sb = new ScriptBuilder(output, {
    compileEvents: () => {
      output.push(99);
    },
    labels: {}
  });
  sb.labelDefine("my_label");
  expect(sb.options.labels.my_label).toBe(7);
  expect(output).toEqual([5, 6, cmd(JUMP), 0, 7, 7, 8]);
});

test("Should be able to goto a label", () => {
  const output = [5];
  const sb = new ScriptBuilder(output, {
    compileEvents: () => {
      output.push(99);
    },
    labels: {}
  });
  sb.labelDefine("my_label");
  sb.labelGoto("my_label");
  expect(output).toEqual([5, cmd(JUMP), 0, 1]);
});

test("Should add goto playholder if not defined yet", () => {
  const output = [5];
  const sb = new ScriptBuilder(output, {
    compileEvents: () => {
      output.push(99);
    },
    labels: {}
  });
  sb.labelGoto("my_label");
  expect(output).toEqual([5, `goto: my_label`, 0, 0]);
});

test("Should be able to await input", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.inputAwait(["b"]);
  expect(output).toEqual([
    cmd(AWAIT_INPUT),
    inputDec(["b"]) & 0xff,
    (inputDec(["b"]) >> 8) & 0xff
  ]);
});

test("Should be able to add input script", () => {
  const output = [];
  const sb = new ScriptBuilder(output, {
    compileEvents: (input, subScript) => {
      subScript.push(99);
    },
    banked: {
      push: () => {
        return {
          bank: 99,
          offset: 200
        };
      }
    }
  });
  sb.inputScriptSet("b", []);
  expect(output).toEqual([
    cmd(SET_INPUT_SCRIPT),
    inputDec(["b"]) & 0xff,
    (inputDec(["b"]) >> 8) & 0xff,
    1,
    99,
    0,
    200
  ]);
});

test("Should be able to add input script as function", () => {
  const output = [];
  const sb = new ScriptBuilder(output, {
    compileEvents: (input, subScript) => {
      subScript.push(99);
    },
    banked: {
      push: () => {
        return {
          bank: 99,
          offset: 200
        };
      }
    }
  });
  sb.inputScriptSet("b", () => {
    sb.spritesHide();
  });
  expect(output).toEqual([
    cmd(SET_INPUT_SCRIPT),
    inputDec(["b"]) & 0xff,
    (inputDec(["b"]) >> 8) & 0xff,
    1,
    99,
    0,
    200
  ]);
});

test("Should be able to remove input script", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.inputScriptRemove(["b"]);
  expect(output).toEqual([
    cmd(REMOVE_INPUT_SCRIPT),
    inputDec(["b"]) & 0xff,
    (inputDec(["b"]) >> 8) & 0xff
  ]);
});

test("Should be able to add timer script", () => {
  const output = [];
  const sb = new ScriptBuilder(output, {
    compileEvents: (input, subScript) => {
      subScript.push(99);
    },
    banked: {
      push: () => {
        return {
          bank: 99,
          offset: 200
        };
      }
    }
  });
  sb.timerScriptSet(16.0, []);
  expect(output).toEqual([cmd(SET_TIMER_SCRIPT), 60, 99, 0, 200, 0]);
});

test("Should be able to add timer script to a specific timer context", () => {
  const output = [];
  const sb = new ScriptBuilder(output, {
    compileEvents: (input, subScript) => {
      subScript.push(99);
    },
    banked: {
      push: () => {
        return {
          bank: 99,
          offset: 200
        };
      }
    }
  });
  sb.timerScriptSet(16.0, [], 2);
  expect(output).toEqual([cmd(SET_TIMER_SCRIPT), 60, 99, 0, 200, 2]);
});

test("Should be able to add timer script as function", () => {
  const output = [];
  const sb = new ScriptBuilder(output, {
    compileEvents: (input, subScript) => {
      subScript.push(99);
    },
    banked: {
      push: () => {
        return {
          bank: 99,
          offset: 200
        };
      }
    }
  });
  sb.timerScriptSet(16.0, () => {
    sb.spritesHide();
  });
  expect(output).toEqual([cmd(SET_TIMER_SCRIPT), 60, 99, 0, 200, 0]);
});

test("Should be able to remove timer script", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.timerDisable();
  expect(output).toEqual([cmd(TIMER_DISABLE), 0]);
});

test("Should be able to remove a specific timer context's script", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.timerDisable(3);
  expect(output).toEqual([cmd(TIMER_DISABLE), 3]);
});

test("Should be able to restart countdown timer", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.timerRestart();
  expect(output).toEqual([cmd(TIMER_RESTART), 0]);
});

test("Should be able to restart a specific timer context's countdown", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.timerRestart(1);
  expect(output).toEqual([cmd(TIMER_RESTART), 1]);
});

test("Should be able to play music", () => {
  const output = [];
  const sb = new ScriptBuilder(output, {
    music: [
      {
        id: "1"
      }
    ]
  });
  sb.musicPlay("1", false);
  expect(output).toEqual([cmd(MUSIC_PLAY), 0, 0]);
});

test("Should be able to loop music", () => {
  const output = [];
  const sb = new ScriptBuilder(output, {
    music: [
      {
        id: "1"
      }
    ]
  });
  sb.musicPlay("1", true);
  expect(output).toEqual([cmd(MUSIC_PLAY), 0, 1]);
});

test("Should skip missing music", () => {
  const output = [];
  const sb = new ScriptBuilder(output, {
    music: [
      {
        id: "1"
      }
    ]
  });
  sb.musicPlay("2", true);
  expect(output).toEqual([]);
});

test("Should be able to stop music", () => {
  const output = [];
  const sb = new ScriptBuilder(output, {
    music: [
      {
        id: "1"
      }
    ]
  });
  sb.musicStop();
  expect(output).toEqual([cmd(MUSIC_STOP)]);
});

test("Should be able to start a tone with period 1000", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.soundStartTone(1000);
  expect(output).toEqual([cmd(SOUND_START_TONE), 3, 232, 30]);
});

test("Should be able to stop a tone", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.soundStopTone();
  expect(output).toEqual([cmd(SOUND_STOP_TONE)]);
});

test("Should be able to play a beep sound with pitch 8", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.soundPlayBeep(8);
  expect(output).toEqual([cmd(SOUND_PLAY_BEEP), 7]);
});

test("Should be able to play a beep sound with pitch 1", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.soundPlayBeep(1);
  expect(output).toEqual([cmd(SOUND_PLAY_BEEP), 0]);
});

test("Should be able to play a crash sound", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.soundPlayCrash();
  expect(output).toEqual([cmd(SOUND_PLAY_CRASH)]);
});

test("Should be able to play a custom sound effect with pitch 8", () => {
  const output = [];
  const sb = new ScriptBuilder(output, {
    soundEffects: [
      {
        id: "1"
      }
    ]
  });
  sb.soundPlayCustomEffect("1", 8);
  expect(output).toEqual([cmd(SOUND_PLAY_CUSTOM), 0, 7]);
});

test("Should be able to play a custom sound effect with pitch 1", () => {
  const output = [];
  const sb = new ScriptBuilder(output, {
    soundEffects: [
      {
        id: "1"
      }
    ]
  });
  sb.soundPlayCustomEffect("1", 1);
  expect(output).toEqual([cmd(SOUND_PLAY_CUSTOM), 0, 0]);
});

test("Should skip missing custom sound effect", () => {
  const output = [];
  const sb = new ScriptBuilder(output, {
    soundEffects: [
      {
        id: "1"
      }
    ]
  });
  sb.soundPlayCustomEffect("2", 8);
  expect(output).toEqual([]);
});

test("Should be able to fade in", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.fadeIn(2);
  expect(output).toEqual([cmd(FADE_IN), 2]);
});

test("Should be able to fade out", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.fadeOut(2);
  expect(output).toEqual([cmd(FADE_OUT), 2]);
});

test("Should be able to set the mosaic effect, blocking", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.mosaicSet(8, 5, 2, true);
  expect(output).toEqual([cmd(MOSAIC_SET), 8, 5, 2, 1]);
});

test("Should be able to set the mosaic effect, non-blocking", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.mosaicSet(8, 1, 0, false);
  expect(output).toEqual([cmd(MOSAIC_SET), 8, 1, 0, 0]);
});

test("Should be able to set the active actor's sprite state by name", () => {
  const output = [];
  const sb = new ScriptBuilder(output, { stateOrder: ["", "Jump", "Swim"] });
  sb.actorSetState("Swim");
  sb.actorSetState("");
  sb.actorSetState("Unknown");
  expect(output).toEqual([
    cmd(ACTOR_SET_STATE),
    2,
    cmd(ACTOR_SET_STATE),
    0,
    cmd(ACTOR_SET_STATE),
    0,
  ]);
});

test("Should be able to load data", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.dataLoad();
  expect(output).toEqual([cmd(LOAD_DATA), 0]);
});

test("Should be able to load data from a specific save slot", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.dataLoad(2);
  expect(output).toEqual([cmd(LOAD_DATA), 2]);
});

test("Should be able to save data", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.dataSave();
  expect(output).toEqual([cmd(SAVE_DATA), 0]);
});

test("Should be able to save data to a specific save slot", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.dataSave(1);
  expect(output).toEqual([cmd(SAVE_DATA), 1]);
});

test("Should compile On Save children straight after the opcode (no branch - the save is synchronous)", () => {
  const output = [];
  const sb = new ScriptBuilder(output, {
    compileEvents: () => {
      output.push(99);
    },
  });
  sb.dataSave(1, [{ command: "EVENT_END", id: "abc" }]);
  expect(output).toEqual([cmd(SAVE_DATA), 1, 99]);
});

test("Should be able to clear saved data", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.dataClear();
  expect(output).toEqual([cmd(CLEAR_DATA), 0]);
});

test("Should be able to clear saved data in a specific save slot", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.dataClear(1);
  expect(output).toEqual([cmd(CLEAR_DATA), 1]);
});

test("Should be able to wait for the next frame", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.nextFrameAwait();
  expect(output).toEqual([cmd(NEXT_FRAME)]);
});

test("Should be able to wait for a number of frames", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.wait(5);
  expect(output).toEqual([cmd(WAIT), 5]);
});

// v4 follow-up: Engine Field runtime writes. engineFields mirrors the real
// shape src/lib/helpers/engineFields.ts's precompileEngineFields() builds
// (options.engineFields[key] = { offset, field: { cType, defaultValue } }),
// so these tests exercise the same wire format compileSnesData.js's real
// projects use, not a simplified stand-in.
const testEngineFields = {
  byte_field: { offset: 5, field: { cType: "UBYTE", defaultValue: 8 } },
  word_field: { offset: 10, field: { cType: "WORD", defaultValue: 300 } },
};

test("Should be able to set a byte engine field to a literal value", () => {
  const output = [];
  const sb = new ScriptBuilder(output, { engineFields: testEngineFields });
  sb.engineFieldSetToValue("byte_field", 42);
  expect(output).toEqual([cmd(ENGINE_FIELD_UPDATE), hi(5), lo(5), 42]);
});

test("Should fall back to the field's own defaultValue when no value is given", () => {
  const output = [];
  const sb = new ScriptBuilder(output, { engineFields: testEngineFields });
  sb.engineFieldSetToValue("byte_field");
  expect(output).toEqual([cmd(ENGINE_FIELD_UPDATE), hi(5), lo(5), 8]);
});

test("Should be able to set a word engine field to a literal value", () => {
  const output = [];
  const sb = new ScriptBuilder(output, { engineFields: testEngineFields });
  sb.engineFieldSetToValue("word_field", 300);
  expect(output).toEqual([
    cmd(ENGINE_FIELD_UPDATE_WORD),
    hi(10),
    lo(10),
    hi(300),
    lo(300),
  ]);
});

test("Should be able to set a byte engine field to a variable", () => {
  const output = [];
  const sb = new ScriptBuilder(output, {
    engineFields: testEngineFields,
    variables: ["0", "1"],
  });
  sb.engineFieldSetToVariable("byte_field", "0");
  expect(output).toEqual([cmd(ENGINE_FIELD_UPDATE_VAR), hi(5), lo(5), hi(0), lo(0)]);
});

test("Should be able to set a word engine field from a variable", () => {
  const output = [];
  const sb = new ScriptBuilder(output, {
    engineFields: testEngineFields,
    variables: ["0", "1"],
  });
  sb.engineFieldSetToVariable("word_field", "0");
  expect(output).toEqual([
    cmd(ENGINE_FIELD_UPDATE_VAR_WORD),
    hi(10),
    lo(10),
    hi(0), // the one 16 bit source variable
    lo(0),
  ]);
});

test("Should be able to store a byte engine field in a variable", () => {
  const output = [];
  const sb = new ScriptBuilder(output, {
    engineFields: testEngineFields,
    variables: ["0", "1"],
  });
  sb.engineFieldStoreInVariable("byte_field", "0");
  expect(output).toEqual([cmd(ENGINE_FIELD_STORE), hi(5), lo(5), hi(0), lo(0)]);
});

test("Should be able to store a word engine field in a variable", () => {
  const output = [];
  const sb = new ScriptBuilder(output, {
    engineFields: testEngineFields,
    variables: ["0", "1"],
  });
  sb.engineFieldStoreInVariable("word_field", "0");
  expect(output).toEqual([
    cmd(ENGINE_FIELD_STORE_WORD),
    hi(10),
    lo(10),
    hi(0), // the one 16 bit destination variable
    lo(0),
  ]);
});

test("Should be able to end the script", () => {
  const output = [];
  const sb = new ScriptBuilder(output);
  sb.scriptEnd();
  expect(output).toEqual([cmd(END)]);
});

test("Should write the variables of a dialogue on 3 digits", () => {
  const output = [];
  const strings = [];
  const variables = Array.from({ length: 106 }, (_, i) => String(i));
  const sb = new ScriptBuilder(output, { variables, strings, avatars: [] });
  sb.textDialogue("$5$ $105$ #104#");
  expect(strings).toEqual(["$005$ $105$ #104#"]);
});

test("Should compile the fonts a text changes to", () => {
  const output = [];
  const strings = [];
  const usedFonts = ["default"];
  const warnings = [];
  const sb = new ScriptBuilder(output, {
    strings,
    variables: [],
    fonts: [{ id: "default" }, { id: "bold" }, { id: "small" }],
    usedFonts,
    warnings: (m) => warnings.push(m),
  });
  sb.textDialogue("a!F:small!b!F:default!c!F:small!d!F:gone!e");
  sb.textDialogue("!F:bold!f");
  expect(usedFonts).toEqual(["default", "small", "bold"]);
  expect(strings).toEqual([
    "a\x02\x81b\x02\x80c\x02\x81de",
    "\x02\x82f",
  ]);
  expect(warnings).toHaveLength(1);
});
