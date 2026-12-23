import {
  commandIndex as cmd,
  ACTOR_SET_ACTIVE,
  ACTOR_MOVE_TO,
  ACTOR_SET_DIRECTION,
  ACTOR_SET_FRAME,
  ACTOR_SET_FRAME_TO_VALUE,
  ACTOR_PUSH,
  ACTOR_SET_COLLISIONS,
  TEXT,
  TEXT_MULTI,
  SET_TRUE,
  SET_FALSE,
  IF_TRUE,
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
  CHOICE,
  INC_VALUE,
  DEC_VALUE,
  TEXT_SET_ANIM_SPEED,
  ACTOR_SET_POSITION,
  ACTOR_SET_POSITION_RELATIVE,
  ACTOR_MOVE_RELATIVE,
  OVERLAY_MOVE_TO,
  OVERLAY_SHOW,
  OVERLAY_HIDE,
  LOAD_DATA,
  SAVE_DATA,
  CLEAR_DATA,
  FADE_IN,
  FADE_OUT,
  RESET_VARIABLES,
  ACTOR_INVOKE,
  ACTOR_GET_POSITION,
  ACTOR_SET_POSITION_TO_VALUE,
  ACTOR_MOVE_TO_VALUE,
  ACTOR_EMOTE,
  ACTOR_SHOW,
  ACTOR_HIDE,
  PLAYER_SET_SPRITE,
  SHOW_SPRITES,
  HIDE_SPRITES,
  ACTOR_SET_MOVE_SPEED,
  ACTOR_SET_ANIM_SPEED,
  SCENE_PUSH_STATE,
  SCENE_STATE_RESET,
  SCENE_POP_ALL_STATE,
  SCENE_POP_STATE,
  IF_VALUE,
  IF_VALUE_COMPARE,
  IF_INPUT,
  IF_ACTOR_AT_POSITION,
  IF_ACTOR_DIRECTION,
  IF_SAVED_DATA,
  AWAIT_INPUT,
  NEXT_FRAME,
  JUMP,
  SET_INPUT_SCRIPT,
  REMOVE_INPUT_SCRIPT,
  VARIABLE_ADD_FLAGS,
  VARIABLE_CLEAR_FLAGS,
  SOUND_START_TONE,
  SOUND_STOP_TONE,
  SOUND_PLAY_BEEP,
  SOUND_PLAY_CRASH,
  SET_TIMER_SCRIPT,
  TIMER_RESTART,
  TIMER_DISABLE,
  TEXT_WITH_AVATAR,
  MENU,
  LAUNCH_PROJECTILE,
  SET_PROPERTY,
  ACTOR_SET_SPRITE,
  IF_ACTOR_RELATIVE_TO_ACTOR,
  PLAYER_BOUNCE,
  WEAPON_ATTACK,
  ACTOR_STOP_UPDATE,
  ACTOR_SET_ANIMATE,
  IF_COLOR_SUPPORTED,
  ENGINE_FIELD_UPDATE,
  ENGINE_FIELD_UPDATE_WORD,
  ENGINE_FIELD_UPDATE_VAR,
  ENGINE_FIELD_UPDATE_VAR_WORD,
  ENGINE_FIELD_STORE,
  ENGINE_FIELD_STORE_WORD,
  RPN_PUSH_CONST,
  RPN_PUSH_VAR,
  RPN_OPERATOR,
  IF_EXPRESSION,
  RPN_SET_VARIABLE,
  IF_CURRENT_SCENE_IS,
  ACTOR_ACTIVATE,
  ACTOR_DEACTIVATE,
  ACTOR_START_UPDATE,
  MOSAIC_SET,
  SOUND_PLAY_CUSTOM,
  ACTOR_SET_STATE,
  RNG_SEED,
  IF_ACTOR_DISTANCE_FROM_ACTOR,
  ACTOR_MOVE_CANCEL,
  PLUGIN_CMD,
  SET_FONT,
  SCENE_UPDATE_PAUSE,
  SCENE_UPDATE_RESUME,
} from "../events/scriptCommands";
import {
  getActorIndex,
  getActor,
  getVariableIndex,
  getSpriteIndex,
  getMusicIndex,
  getSfxIndex,
  compileConditional,
} from "../events/helpers";
import {
  dirDec,
  operatorDec,
  inputDec,
  moveSpeedDec,
  animSpeedDec,
  collisionMaskDec,
  collisionGroupDec,
  actorRelativeDec,
  moveTypeDec,
  heightDec,
  rpnOperatorDec,
  rpnFunctionDec,
} from "./helpers";
import { hi, lo } from "../helpers/8bit";
import trimlines, {
  encodeTextFontCodes,
  encodeTextSpeedCodes,
  encodeTextWaitCodes,
} from "../helpers/trimlines";
import { is16BitCType } from "../helpers/engineFields";
import target from "./targets";
import { replaceConstantTokens } from "./constants";
import rpnTokenizer from "../helpers/rpn/tokenizer";
import rpnShuntingYard from "../helpers/rpn/shuntingYard";
import snesTarget from "./targets/snes";

class ScriptBuilder {
  constructor(output, options) {
    this.output = output;
    this.options = options;
  }

  // Calls a C function of an engine plugin (declared in the plugin's
  // "nativeCommands"), with up to 8 bytes of arguments, readable in the
  // function as script_cmd_args[1..8]. Same idea as GB Studio's _callNative.
  _callNative = (name, ...bytes) => {
    const { nativeCommands = [], warnings = () => {} } = this.options;
    const index = nativeCommands.indexOf(name);
    if (index < 0) {
      warnings(
        `Native command "${name}" is not declared by any engine plugin: the call is skipped.`
      );
      return;
    }
    if (bytes.length > 8) {
      throw new Error(`_callNative("${name}") takes 8 bytes at most.`);
    }
    this.output.push(cmd(PLUGIN_CMD));
    this.output.push(index);
    for (let i = 0; i < 8; i++) {
      this.output.push((bytes[i] || 0) & 0xff);
    }
  };

  actorSetActive = (id) => {
    const output = this.output;
    const { scene, entity } = this.options;
    const index =
      id === "$self$"
        ? getActorIndex(entity.id, scene)
        : getActorIndex(id, scene);
    output.push(cmd(ACTOR_SET_ACTIVE));
    output.push(index);
  };

  actorMoveTo = (x = 0, y = 0, useCollisions = false, moveType) => {
    const output = this.output;
    output.push(cmd(ACTOR_MOVE_TO));
    output.push(x);
    output.push(y);
    output.push(useCollisions ? 1 : 0);
    output.push(moveTypeDec(moveType));
  };

  actorMoveRelative = (x = 0, y = 0, useCollisions = false, moveType) => {
    const output = this.output;
    output.push(cmd(ACTOR_MOVE_RELATIVE));
    output.push(Math.abs(x));
    output.push(x < 0 ? 1 : 0);
    output.push(Math.abs(y));
    output.push(y < 0 ? 1 : 0);
    output.push(useCollisions ? 1 : 0);
    output.push(moveTypeDec(moveType));
  };

  actorMoveToVariables = (variableX, variableY, useCollisions = false, moveType) => {
    const output = this.output;
    this.vectorsLoad(variableX, variableY);
    output.push(cmd(ACTOR_MOVE_TO_VALUE));
    output.push(useCollisions ? 1 : 0);
    output.push(moveTypeDec(moveType));
  };

  actorSetPosition = (x = 0, y = 0) => {
    const output = this.output;
    output.push(cmd(ACTOR_SET_POSITION));
    output.push(x);
    output.push(y);
  };

  actorSetPositionRelative = (x = 0, y = 0) => {
    const output = this.output;
    output.push(cmd(ACTOR_SET_POSITION_RELATIVE));
    output.push(Math.abs(x));
    output.push(x < 0 ? 1 : 0);
    output.push(Math.abs(y));
    output.push(y < 0 ? 1 : 0);
  };

  actorSetPositionToVariables = (variableX, variableY) => {
    const output = this.output;
    this.vectorsLoad(variableX, variableY);
    output.push(cmd(ACTOR_SET_POSITION_TO_VALUE));
  };

  actorGetPosition = (variableX, variableY) => {
    const output = this.output;
    this.vectorsLoad(variableX, variableY);
    output.push(cmd(ACTOR_GET_POSITION));
  };

  actorSetDirection = (direction = "down") => {
    const output = this.output;
    output.push(cmd(ACTOR_SET_DIRECTION));
    output.push(dirDec(direction));
  };

  actorSetMovementSpeed = (speed = 1) => {
    const output = this.output;
    output.push(cmd(ACTOR_SET_MOVE_SPEED));
    output.push(moveSpeedDec(speed));
  };

  actorSetAnimationSpeed = (speed = 3) => {
    const output = this.output;
    output.push(cmd(ACTOR_SET_ANIM_SPEED));
    output.push(animSpeedDec(speed));
  };

  actorSetFrame = (frame = 0) => {
    const output = this.output;
    output.push(cmd(ACTOR_SET_FRAME));
    output.push(frame || 0);
  };

  actorSetFrameToVariable = (variable) => {
    const output = this.output;
    const { variables } = this.options;
    const variableIndex = this.getVariableIndex(variable, variables);
    output.push(cmd(ACTOR_SET_FRAME_TO_VALUE));
    output.push(hi(variableIndex));
    output.push(lo(variableIndex));
  };

  actorPush = (continueUntilCollision = false) => {
    const output = this.output;
    output.push(cmd(ACTOR_PUSH));
    output.push(continueUntilCollision ? 1 : 0);
  };

  // M5 (v4): emoteId is a real Emote entity id, resolved here to its
  // compiled OBJ-sheet index - the same order compileSnesData.js built the
  // sheet in (projectData.emotes, unfiltered). Falls back to treating
  // emoteId as an already-numeric index (0-7) for callers that still pass
  // one directly (e.g. tests, or a project not yet migrated past the
  // legacy fixed emotes.png).
  actorEmote = (emoteId = 0) => {
    const output = this.output;
    const emotes = this.options && this.options.emotes;
    let index = emoteId;
    if (emotes) {
      const foundIndex = emotes.findIndex((e) => e.id === emoteId);
      index = foundIndex > -1 ? foundIndex : Number(emoteId) || 0;
    }
    output.push(cmd(ACTOR_EMOTE));
    output.push(index);
  };

  actorInvoke = () => {
    const output = this.output;
    output.push(cmd(ACTOR_INVOKE));
  };

  actorShow = () => {
    const output = this.output;
    output.push(cmd(ACTOR_SHOW));
  };

  actorHide = () => {
    const output = this.output;
    output.push(cmd(ACTOR_HIDE));
  };

  // v4: the real On Update subsystem (update_script.h/.c) - frees the
  // actor's small-pool background-script slot, if it has one.
  // Stops the active actor's scripted move (Move To / Move Relative) at the
  // next tile; the script waiting for it goes on
  actorMoveCancel = () => {
    this.output.push(cmd(ACTOR_MOVE_CANCEL));
  };

  actorStopUpdate = () => {
    const output = this.output;
    output.push(cmd(ACTOR_STOP_UPDATE));
  };

  // v4: (re)launches the actor's Actor.updateScript from the top via the
  // same pool. A no-op if it's already running, has no compiled script, or
  // the pool is full (ActorStartUpdate, update_script.c).
  actorStartUpdate = () => {
    const output = this.output;
    output.push(cmd(ACTOR_START_UPDATE));
  };

  // M4 (v4), v4 follow-up: toggles AI/movement/collision/interaction (the
  // `active` flag, gbs_types.h) and now also re-launches/terminates the
  // actor's persistent "On Update" script, matching GB Studio 3.x's real
  // activate_actor()/deactivate_actor() - see Script_ActorActivateFlag_b/
  // Script_ActorDeactivateFlag_b (script_cmds.c).
  actorActivate = () => {
    const output = this.output;
    output.push(cmd(ACTOR_ACTIVATE));
  };

  actorDeactivate = () => {
    const output = this.output;
    output.push(cmd(ACTOR_DEACTIVATE));
  };

  actorSetCollisions = (enabled) => {
    const output = this.output;
    output.push(cmd(ACTOR_SET_COLLISIONS));
    output.push(enabled ? 1 : 0);
  };

  actorSetAnimate = (enabled) => {
    const output = this.output;
    output.push(cmd(ACTOR_SET_ANIMATE));
    output.push(enabled ? 1 : 0);
  }

  // v4: was resolved via getSpriteOffset()/scene.sprites, a GB-only field
  // that's never populated on the SNES compile path (same root cause as
  // the Projectiles getSpriteSceneIndex bug fixed earlier this session) -
  // always compiled a dead offset of 0 while the opcode was still a Noop.
  // Now emits the same ARG16 project-sprite-index format playerSetSprite()
  // already uses just below - Script_ActorSetSprite_b (script_cmds.c)
  // resolves it via the same sprite_slot_for_index[] lookup, just applied
  // to script_actor instead of the hardcoded player slot.
  actorSetSprite = (spriteSheetId) => {
    const output = this.output;
    const { sprites } = this.options;
    const spriteIndex = getSpriteIndex(spriteSheetId, sprites);
    output.push(cmd(ACTOR_SET_SPRITE));
    output.push(hi(spriteIndex));
    output.push(lo(spriteIndex));
  };

  // Named animation states (v4 follow-up) - stateIndex is already resolved
  // at compile time (0 = this sheet's own default state, 1+ = animStates[N-1] -
  // see eventActorSetAnimState.js/eventPlayerSetAnimState.js's own
  // resolution against the *currently selected* sheet's animStates[]).
  // ACTOR_SET_STATE/PLAYER_SET_STATE (script_cmds.c) just index
  // the compiled anim_state_dir[slot] directly - no sheet lookup at
  // Show a state of the active actor's sprite sheet (player included). The
  // engine takes the position of the name among the project's state names.
  actorSetState = (stateName) => {
    const output = this.output;
    const { stateOrder = [""] } = this.options;
    output.push(cmd(ACTOR_SET_STATE));
    output.push(Math.max(0, stateOrder.indexOf(stateName || "")));
  };

  // Random numbers

  // A new seed from the time the player takes to get here
  seedRng = () => {
    this.output.push(cmd(RNG_SEED));
  };

  // Player

  playerSetSprite = (spriteSheetId, persist) => {
    const output = this.output;
    const { sprites } = this.options;
    const spriteIndex = getSpriteIndex(spriteSheetId, sprites);
    output.push(cmd(PLAYER_SET_SPRITE));
    output.push(hi(spriteIndex));
    output.push(lo(spriteIndex));
    output.push(persist ? 1 : 0);
  };

  playerBounce = (height) => {
    const output = this.output;
    output.push(cmd(PLAYER_BOUNCE));
    output.push(heightDec(height));
  }

  // Sprites

  spritesShow = () => {
    const output = this.output;
    output.push(cmd(SHOW_SPRITES));
  };

  spritesHide = () => {
    const output = this.output;
    output.push(cmd(HIDE_SPRITES));
  };

  // Weapons

  // v4: resolves against *this scene's* own OBJ slot pool (sceneSpriteIds,
  // compileSnesData.js - threaded in as options.spriteSlots), not
  // getSpriteSceneIndex's GB-only scene.sprites (always empty on this
  // target, see helpers.js's own comment - that's why it always returned 0
  // here). Falls back to slot 0 (the player) with a warning if the sheet
  // somehow isn't loaded in this scene - shouldn't happen in practice since
  // compileSnesData.js's sceneProjectileSpriteIds scan adds it automatically,
  // short of the SPRITE_SLOTS overflow case that already warns on its own.
  _projectileSpriteSlot = (spriteSheetId) => {
    const { spriteSlots, warnings } = this.options;
    const slot = (spriteSlots || []).indexOf(spriteSheetId);
    if (slot === -1) {
      if (warnings) {
        warnings(
          `Projectile sprite sheet not loaded in this scene - falling back to slot 0 (the player).`
        );
      }
      return 0;
    }
    return slot;
  };

  weaponAttack = (spriteSheetId, offset = 10, collisionGroup, collisionMask) => {
    const output = this.output;
    const spriteSceneIndex = this._projectileSpriteSlot(spriteSheetId);

    output.push(cmd(WEAPON_ATTACK));
    output.push(spriteSceneIndex);
    output.push(offset);
    output.push(((collisionMaskDec(collisionMask)) << 4) + collisionGroupDec(collisionGroup));
  }

  // LAUNCH_PROJECTILE, as GB Studio 3.2.1's event (13 argument bytes):
  // sheet slot, animation state, direction type + 2 bytes (see below),
  // offset x, offset y, initial offset, speed (1/16 px per frame), animation
  // tick mask, life time (frames), flags (1 loop animation, 2 strong = not
  // destroyed by a hit), (mask << 4) + group.
  //   direction type 0: a fixed angle (0 up, 64 right, 128 down, 192 left)
  //   1: an angle held by a variable   2: the direction of an actor (255 =
  //   the source)   3: a GB direction code (1 down, 2 left, 4 right, 8 up)
  //   held by a variable - what Launch Projectile did before 2.0.0.
  launchProjectile = (input) => {
    const output = this.output;
    const { variables, scene, entity, stateOrder = [""] } = this.options;
    const slot = this._projectileSpriteSlot(input.spriteSheetId);
    const state = Math.max(0, stateOrder.indexOf(input.spriteStateId || ""));

    let dirType = 0;
    let dirArg = 0;
    const angles = { up: 0, right: 64, down: 128, left: 192 };
    const directionType = input.directionType || "direction";
    if (directionType === "angle") {
      dirArg = Math.round(Number(input.angle) || 0) & 255;
    } else if (directionType === "anglevar") {
      dirType = 1;
      dirArg = this.getVariableIndex(input.angleVariable, variables);
    } else if (directionType === "dirvar") {
      dirType = 3;
      dirArg = this.getVariableIndex(input.directionVariable, variables);
    } else if (directionType === "actor") {
      dirType = 2;
      if (!input.otherActorId || input.otherActorId === input.actorId) {
        dirArg = 255;
      } else if (input.otherActorId === "$self$") {
        dirArg = getActorIndex(entity.id, scene);
      } else {
        dirArg = getActorIndex(input.otherActorId, scene);
      }
    } else {
      dirArg = angles[input.direction] !== undefined ? angles[input.direction] : 64;
    }

    const clamp = (value, min, max) =>
      Math.max(min, Math.min(max, Math.round(Number(value) || 0)));
    const speedIndex = Number(input.speed);
    const speed16 =
      speedIndex === 0 ? 8 : clamp(moveSpeedDec(speedIndex) * 16, 0, 128);
    const lifeTime = input.lifeTime === undefined ? 1 : Number(input.lifeTime);
    const flags =
      (input.loopAnim === false ? 0 : 1) + (input.destroyOnHit === false ? 2 : 0);

    output.push(cmd(LAUNCH_PROJECTILE));
    output.push(slot);
    output.push(state);
    output.push(dirType);
    output.push(hi(dirArg));
    output.push(lo(dirArg));
    output.push(clamp(input.x, -128, 127) & 255);
    output.push(clamp(input.y, -128, 127) & 255);
    output.push(clamp(input.initialOffset, 0, 255));
    output.push(speed16);
    output.push(animSpeedDec(input.animSpeed === undefined ? 15 : input.animSpeed));
    output.push(clamp(lifeTime * 60, 1, 255));
    output.push(flags);
    output.push(
      (collisionMaskDec(input.collisionMask) << 4) +
        collisionGroupDec(input.collisionGroup)
    );
  };

  // Text

  // The place of a font in the ROM, for a !F:id! code. usedFonts collects the
  // fonts to compile, the default one first.
  _fontIndex = (id) => {
    const { fonts = [], usedFonts = [], warnings } = this.options;
    if (!fonts.some((font) => font.id === id)) {
      if (warnings) {
        warnings("A dialogue text uses a font which isn't in the project");
      }
      return undefined;
    }
    const index = usedFonts.indexOf(id);
    if (index !== -1) {
      return index;
    }
    usedFonts.push(id);
    return usedFonts.length - 1;
  };

  textDialogue = (inputText = " ", avatarId) => {
    const output = this.output;
    const { strings, avatars, variables, event } = this.options;
    let text = this.replaceVariables(inputText, variables, event);

    // The limits of the editor's own text field (eventTextDialogue.js)
    const maxPerLine = avatarId
      ? snesTarget.maxTextLineCharsWithAvatar
      : snesTarget.maxTextLineChars;
    const maxTotal = avatarId
      ? snesTarget.maxTextTotalCharsWithAvatar
      : snesTarget.maxTextTotalChars;
    text = trimlines(text, maxPerLine, 4, maxTotal);
    text = encodeTextFontCodes(text, this._fontIndex);
    // v4 (user-asked): !S0!..!S5! inline typewriter-speed codes - must run
    // after trimlines() above, which still needs the literal "!Sx!" text to
    // correctly exclude it from line-wrap math (see encodeTextSpeedCodes's
    // own comment).
    text = encodeTextWaitCodes(text);
    text = encodeTextSpeedCodes(text);

    let stringIndex = strings.indexOf(text);
    if (stringIndex === -1) {
      strings.push(text);
      stringIndex = strings.length - 1;
    }
    if (avatarId) {
      const avatarIndex = getSpriteIndex(avatarId, avatars);
      output.push(cmd(TEXT_WITH_AVATAR));
      output.push(`__REPLACE:STRING_BANK:${stringIndex}`);
      output.push(`__REPLACE:STRING_HI:${stringIndex}`);
      output.push(`__REPLACE:STRING_LO:${stringIndex}`);
      output.push(avatarIndex);
    } else {
      output.push(cmd(TEXT));
      output.push(`__REPLACE:STRING_BANK:${stringIndex}`);
      output.push(`__REPLACE:STRING_HI:${stringIndex}`);
      output.push(`__REPLACE:STRING_LO:${stringIndex}`);
    }
  };

  textChoice = (setVariable, args) => {
    const output = this.output;
    const { strings, variables, event } = this.options;

    const trueText = trimlines(args.trueText || "", 17, 1)  || "Choice A";
    const falseText = trimlines(args.falseText || "", 17, 1) || "Choice B";
    const choiceText = `${trueText}\n${falseText}`;

    const text = this.replaceVariables(choiceText, variables, event);
    let stringIndex = strings.indexOf(text);
    if (stringIndex === -1) {
      strings.push(text);
      stringIndex = strings.length - 1;
    }
    const variableIndex = this.getVariableIndex(setVariable, variables);
    output.push(cmd(CHOICE));
    output.push(hi(variableIndex));
    output.push(lo(variableIndex));
    output.push(`__REPLACE:STRING_BANK:${stringIndex}`);
    output.push(`__REPLACE:STRING_HI:${stringIndex}`);
    output.push(`__REPLACE:STRING_LO:${stringIndex}`);
  };

  textMenu = (
    setVariable,
    options,
    layout = "menu",
    cancelOnLastOption = false,
    cancelOnB = false
  ) => {
    const output = this.output;
    const { strings, variables, event } = this.options;
    const menuText = options
      .map((option, index) => trimlines(option || "", 6, 1) || `Item ${index + 1}`)
      .join("\n");
    const text = this.replaceVariables(menuText, variables, event);
    let stringIndex = strings.indexOf(text);
    if (stringIndex === -1) {
      strings.push(text);
      stringIndex = strings.length - 1;
    }
    const variableIndex = this.getVariableIndex(setVariable, variables);
    output.push(cmd(MENU));
    output.push(hi(variableIndex));
    output.push(lo(variableIndex));
    output.push(`__REPLACE:STRING_BANK:${stringIndex}`);
    output.push(`__REPLACE:STRING_HI:${stringIndex}`);
    output.push(`__REPLACE:STRING_LO:${stringIndex}`);
    output.push(layout === "menu" ? 1 : 0);
    output.push((cancelOnLastOption ? 1 : 0) | (cancelOnB ? 2 : 0));
  };

  textSetOpenInstant = () => {
    const output = this.output;
    output.push(cmd(TEXT_MULTI));
    output.push(1);
  };

  textRestoreOpenSpeed = () => {
    const output = this.output;
    output.push(cmd(TEXT_MULTI));
    output.push(3);
  };

  textSetCloseInstant = () => {
    const output = this.output;
    output.push(cmd(TEXT_MULTI));
    output.push(0);
  };

  textRestoreCloseSpeed = () => {
    const output = this.output;
    output.push(cmd(TEXT_MULTI));
    output.push(2);
  };

  textSetAnimSpeed = (speedIn, speedOut, textSpeed = 1, allowFastForward = true) => {
    const output = this.output;
    output.push(cmd(TEXT_SET_ANIM_SPEED));
    output.push(speedIn);
    output.push(speedOut);
    // the same scale as the !S1! to !S5! codes of a text (ui_speed_tick, ui.c)
    output.push(textSpeed);
    output.push(allowFastForward ? 1 : 0);
  };

  // Variables

  // A value stored in or compared with a variable: signed 16 bit
  pushValue = (value) => {
    const output = this.output;
    output.push(hi(value || 0));
    output.push(lo(value || 0));
  };

  getVariableIndex = (variable = "0", variables) => {
    if (["L0", "L1", "L2", "L3", "L4", "L5"].indexOf(variable) > -1) {
      const { entity } = this.options;
      return getVariableIndex(`${entity.id}__${variable}`, variables);
    }
    return getVariableIndex(variable, variables);
  };

  variableSetToTrue = (variable) => {
    const output = this.output;
    const { variables } = this.options;
    const variableIndex = this.getVariableIndex(variable, variables);
    output.push(cmd(SET_TRUE));
    output.push(hi(variableIndex));
    output.push(lo(variableIndex));
  };

  variableSetToFalse = (variable) => {
    const output = this.output;
    const { variables } = this.options;
    const variableIndex = this.getVariableIndex(variable, variables);
    output.push(cmd(SET_FALSE));
    output.push(hi(variableIndex));
    output.push(lo(variableIndex));
  };

  variableSetToValue = (variable, value) => {
    const output = this.output;
    const { variables } = this.options;
    const variableIndex = this.getVariableIndex(variable, variables);
    output.push(cmd(SET_VALUE));
    output.push(hi(variableIndex));
    output.push(lo(variableIndex));
    this.pushValue(value);
  };

  variableSetToProperty = (variable, property) => {
    const output = this.output;
    const { variables, scene, entity } = this.options;
    const variableIndex = this.getVariableIndex(variable, variables);
    const actorValue = property && property.replace(/:.*/,"");
    const propertyValue = property && property.replace(/.*:/,"");
    const actorIndex =
      actorValue === "$self$"
        ? getActorIndex(entity.id, scene)
        : getActorIndex(actorValue, scene);    
    const properties = [
      "xpos",
      "ypos",
      "direction",
      "moveSpeed",
      "animSpeed",
      "frame"
    ]
    const propertyIndex = properties.indexOf(propertyValue);
    output.push(cmd(SET_PROPERTY));
    output.push(hi(variableIndex));
    output.push(lo(variableIndex));
    output.push(Math.max(0, propertyIndex));
    output.push(actorIndex);    
  }

  variableCopy = (setVariable, otherVariable) => {
    const output = this.output;
    this.vectorsLoad(setVariable, otherVariable);
    output.push(cmd(COPY_VALUE));
  };

  variableSetToRandom = (variable, min, range) => {
    const output = this.output;
    const { variables } = this.options;
    const variableIndex = this.getVariableIndex(variable, variables);
    output.push(cmd(SET_RANDOM_VALUE));
    output.push(hi(variableIndex));
    output.push(lo(variableIndex));
    this.pushValue(min);
    this.pushValue(range);
  };

  variablesAdd = (setVariable, otherVariable, clamp) => {
    const output = this.output;
    this.vectorsLoad(setVariable, otherVariable);
    output.push(cmd(MATH_ADD_VALUE));
    output.push(clamp ? 1 : 0);
  };

  variablesSub = (setVariable, otherVariable, clamp) => {
    const output = this.output;
    this.vectorsLoad(setVariable, otherVariable);
    output.push(cmd(MATH_SUB_VALUE));
    output.push(clamp ? 1 : 0);
  };

  variablesMul = (setVariable, otherVariable) => {
    const output = this.output;
    this.vectorsLoad(setVariable, otherVariable);
    output.push(cmd(MATH_MUL_VALUE));
  };

  variablesDiv = (setVariable, otherVariable) => {
    const output = this.output;
    this.vectorsLoad(setVariable, otherVariable);
    output.push(cmd(MATH_DIV_VALUE));
  };

  variablesMod = (setVariable, otherVariable) => {
    const output = this.output;
    this.vectorsLoad(setVariable, otherVariable);
    output.push(cmd(MATH_MOD_VALUE));
  };

  vectorsLoad = (variableX, variableY) => {
    const output = this.output;
    const { variables } = this.options;
    const indexX = this.getVariableIndex(variableX, variables);
    const indexY = this.getVariableIndex(variableY, variables);
    output.push(cmd(LOAD_VECTORS));
    output.push(hi(indexX));
    output.push(lo(indexX));
    output.push(hi(indexY));
    output.push(lo(indexY));
  };

  variableInc = (variable) => {
    const output = this.output;
    const { variables } = this.options;
    const variableIndex = this.getVariableIndex(variable, variables);
    output.push(cmd(INC_VALUE));
    output.push(hi(variableIndex));
    output.push(lo(variableIndex));
  };

  variableDec = (variable) => {
    const output = this.output;
    const { variables } = this.options;
    const variableIndex = this.getVariableIndex(variable, variables);
    output.push(cmd(DEC_VALUE));
    output.push(hi(variableIndex));
    output.push(lo(variableIndex));
  };

  variablesReset = () => {
    const output = this.output;
    output.push(cmd(RESET_VARIABLES));
  };

  variableAddFlags = (setVariable, flags) => {
    const output = this.output;
    const { variables } = this.options;
    const variableIndex = this.getVariableIndex(setVariable, variables);
    output.push(cmd(VARIABLE_ADD_FLAGS));
    output.push(hi(variableIndex));
    output.push(lo(variableIndex));
    this.pushValue(flags);
  };

  variableClearFlags = (setVariable, flags) => {
    const output = this.output;
    const { variables } = this.options;
    const variableIndex = this.getVariableIndex(setVariable, variables);
    output.push(cmd(VARIABLE_CLEAR_FLAGS));
    output.push(hi(variableIndex));
    output.push(lo(variableIndex));
    this.pushValue(flags);
  };

  temporaryEntityVariable = (index) => {
    const { entity } = this.options;
    return  `${entity.id}__${index}`;    
  }

  variableFromUnion = (unionValue, defaultVariable) => {
    if(unionValue.type === "variable") {
      return unionValue.value;
    }
    this.variableSetToUnionValue(defaultVariable, unionValue);
    return defaultVariable;
  }

  variableSetToUnionValue = (variable, unionValue) => {
    if(unionValue.type === "number"){
      this.variableSetToValue(variable, unionValue.value);
      return variable;
    }
    if(unionValue.type === "direction"){
      this.variableSetToValue(variable, dirDec(unionValue.value));
      return variable;
    }    
    if(unionValue.type === "property"){
      this.variableSetToProperty(variable, unionValue.value);
      return variable;
    }
    if(unionValue.type === "variable") {
      this.variableCopy(variable, unionValue.value);
      return variable;
    }
    throw new Error(`Union type "${unionValue.type}" unknown.`);    
  }

  // Engine Fields

  engineFieldSetToValue = (key, value) => {
    const output = this.output;
    const { engineFields } = this.options;
    const engineField = engineFields[key];
    if (engineField !== undefined) {
      const cType = engineField.field.cType;
      let newValue = value;
      if (newValue === "" || newValue === undefined) {
        newValue = engineField.field.defaultValue || 0
      }      
      if (newValue === true) {
        newValue = 1;
      }
      if (newValue === false) {
        newValue = 0;
      }      
      if (is16BitCType(cType)) {
        if (newValue < 0) {
          // Convert negative to two's complement
          newValue = 0xFFFF & ~(-newValue-1);
        }
        output.push(cmd(ENGINE_FIELD_UPDATE_WORD));
        output.push(hi(engineField.offset));
        output.push(lo(engineField.offset));
        output.push(hi(newValue));
        output.push(lo(newValue));
      } else {
        if (newValue < 0) {
          // Convert negative to two's complement
          newValue = 0xFF & ~(-newValue-1);
        }        
        output.push(cmd(ENGINE_FIELD_UPDATE));
        output.push(hi(engineField.offset));
        output.push(lo(engineField.offset));
        output.push(newValue);
      }
    }
  }

  engineFieldSetToVariable = (key, variable) => {
    const output = this.output;
    const { engineFields, variables } = this.options;
    const engineField = engineFields[key];
    if (engineField !== undefined) {
      const cType = engineField.field.cType;
      const variableIndex = this.getVariableIndex(variable, variables);
      output.push(
        cmd(
          is16BitCType(cType)
            ? ENGINE_FIELD_UPDATE_VAR_WORD
            : ENGINE_FIELD_UPDATE_VAR
        )
      );
      output.push(hi(engineField.offset));
      output.push(lo(engineField.offset));
      output.push(hi(variableIndex));
      output.push(lo(variableIndex));
    }
  };

  engineFieldStoreInVariable = (key, variable) => {
    const output = this.output;
    const { engineFields, variables } = this.options;
    const engineField = engineFields[key];
    if (engineField !== undefined) {
      const cType = engineField.field.cType;
      const variableIndex = this.getVariableIndex(variable, variables);
      output.push(
        cmd(
          is16BitCType(cType)
            ? ENGINE_FIELD_STORE_WORD
            : ENGINE_FIELD_STORE
        )
      );
      output.push(hi(engineField.offset));
      output.push(lo(engineField.offset));
      output.push(hi(variableIndex));
      output.push(lo(variableIndex));
    }
  };

  // Scenes

  sceneSwitch = (sceneId, x = 0, y = 0, direction = "down", fadeSpeed = 2) => {
    const output = this.output;
    const { scenes } = this.options;
    const sceneIndex = scenes.findIndex((s) => s.id === sceneId);
    if (sceneIndex > -1) {
      output.push(cmd(SWITCH_SCENE));
      output.push(hi(sceneIndex));
      output.push(lo(sceneIndex));
      output.push(x);
      output.push(y);
      output.push(dirDec(direction));
      output.push(fadeSpeed);
      this.scriptEnd();
    }
  };

  // M4 (v4). A missing sceneId resolves to index -1 -> wraps to 0xFFFF
  // (hi/lo), which never matches a real scene_index - the branch always
  // falls through to falsePath, same "safe default via wraparound" already
  // relied on elsewhere in this file rather than a special-cased guard.
  ifCurrentSceneIs = (sceneId, truePath = [], falsePath = []) => {
    const output = this.output;
    const { scenes } = this.options;
    const sceneIndex = scenes.findIndex((s) => s.id === sceneId);
    output.push(cmd(IF_CURRENT_SCENE_IS));
    output.push(hi(sceneIndex));
    output.push(lo(sceneIndex));
    compileConditional(truePath, falsePath, {
      ...this.options,
      output,
    });
  };

  scenePushState = () => {
    const output = this.output;
    output.push(cmd(SCENE_PUSH_STATE));
  };

  scenePopState = (fadeSpeed = 2) => {
    const output = this.output;
    output.push(cmd(SCENE_POP_STATE));
    output.push(fadeSpeed);
  };

  scenePopAllState = (fadeSpeed = 2) => {
    const output = this.output;
    output.push(cmd(SCENE_POP_ALL_STATE));
    output.push(fadeSpeed);
  };

  sceneResetState = () => {
    const output = this.output;
    output.push(cmd(SCENE_STATE_RESET));
  };

  // Overlays

  // The event field authors an overlay Y row on an 18-row scale (0 =
  // full-screen, 18 = just off the bottom = hidden, see eventOverlay{Show,
  // MoveTo}.js) - the overlay always spans from row Y to the bottom of the
  // screen, so on the SNES's taller 28-row screen the authored row has to
  // be scaled up or "hide" (18) stops short and leaves a strip visible.
  scaleOverlayRow = (y) => {
    const authoredRows = 18;
    const { screenTileHeight } = target;
    return Math.round((y * screenTileHeight) / authoredRows);
  };

  overlayShow = (color = "white", x = 0, y = 0) => {
    const output = this.output;
    output.push(cmd(OVERLAY_SHOW));
    output.push(color === "white" ? 1 : 0);
    output.push(x);
    output.push(this.scaleOverlayRow(y));
  };

  overlayHide = () => {
    const output = this.output;
    output.push(cmd(OVERLAY_HIDE));
  };

  overlayMoveTo = (x = 0, y = 18, speed = 0) => {
    const output = this.output;
    output.push(cmd(OVERLAY_MOVE_TO));
    output.push(x);
    output.push(this.scaleOverlayRow(y));
    output.push(speed);
  };

  // Control Flow

  ifVariableTrue = (variable, truePath = [], falsePath = []) => {
    const output = this.output;
    const { variables } = this.options;
    output.push(cmd(IF_TRUE));
    const variableIndex = this.getVariableIndex(variable, variables);
    output.push(hi(variableIndex));
    output.push(lo(variableIndex));
    compileConditional(truePath, falsePath, {
      ...this.options,
      output,
    });
  };

  ifVariableValue = (
    variable,
    operator,
    comparator,
    truePath = [],
    falsePath = []
  ) => {
    const output = this.output;
    const { variables } = this.options;
    output.push(cmd(IF_VALUE));
    const variableIndex = this.getVariableIndex(variable, variables);
    output.push(hi(variableIndex));
    output.push(lo(variableIndex));
    output.push(operatorDec(operator));
    this.pushValue(comparator);
    compileConditional(truePath, falsePath, {
      ...this.options,
      output,
    });
  };

  caseVariableValue = (variable, cases = {}, falsePath = []) => {
    const output = this.output;
    const { variables, compileEvents } = this.options;
    const variableIndex = this.getVariableIndex(variable, variables);
    const caseKeys = Object.keys(cases);
    const numCases = caseKeys.length;
    const caseStartPtrs = [];
    const caseBreakPtrs = [];

    if (numCases === 0) {
      // If no cases defined run default path
      if (typeof falsePath === "function") {
        falsePath();
      } else if (falsePath) {
        compileEvents(falsePath);
      }
    } else {
      // Loop through cases and build IF_VALUE commands
      for (let i = 0; i < numCases; i++) {
        output.push(cmd(IF_VALUE));
        output.push(hi(variableIndex));
        output.push(lo(variableIndex));
        output.push(operatorDec("=="));
        this.pushValue(Number(caseKeys[i]));
        caseStartPtrs[i] = output.length;
        output.push("PTR_PLACEHOLDER1");
        output.push("PTR_PLACEHOLDER2");
      }

      // Default path
      if (typeof falsePath === "function") {
        falsePath();
      } else if (falsePath) {
        compileEvents(falsePath);
      }

      // Set placeholder for jump to end of case statement
      output.push(cmd(JUMP));
      const endPtrIndex = output.length;
      output.push("PTR_PLACEHOLDER1");
      output.push("PTR_PLACEHOLDER2");

      // Loop through cases to build branches
      for (let i = 0; i < numCases; i++) {
        const truePointer = output.length;
        const truePtrIndex = caseStartPtrs[i];
        output[truePtrIndex] = truePointer >> 8;
        output[truePtrIndex + 1] = truePointer & 0xff;

        const truePath = cases[caseKeys[i]] || [];
        if (typeof truePath === "function") {
          truePath();
        } else if (truePath) {
          compileEvents(truePath);
        }

        // Store placeholders for breaks to end of case statement
        output.push(cmd(JUMP));
        caseBreakPtrs[i] = output.length;
        output.push("PTR_PLACEHOLDER1");
        output.push("PTR_PLACEHOLDER2");
      }

      // Fill default path break placeholder
      const endIfPointer = output.length;
      output[endPtrIndex] = endIfPointer >> 8;
      output[endPtrIndex + 1] = endIfPointer & 0xff;

      // Fill case paths break placeholders
      for (let i = 0; i < numCases; i++) {
        const breakPtrIndex = caseBreakPtrs[i];
        output[breakPtrIndex] = endIfPointer >> 8;
        output[breakPtrIndex + 1] = endIfPointer & 0xff;
      }
    }
  };

  ifVariableCompare = (
    variableA,
    operator,
    variableB,
    truePath = [],
    falsePath = []
  ) => {
    const output = this.output;
    this.vectorsLoad(variableA, variableB);
    output.push(cmd(IF_VALUE_COMPARE));
    output.push(operatorDec(operator));
    compileConditional(truePath, falsePath, {
      ...this.options,
      output,
    });
  };

  // M3 (v4): RPN math-expression evaluator. tokenizer/shuntingYard are
  // ported from GB Studio 3.2.1's src/shared/lib/rpn/ - see rpn.h in the
  // engine tree for why the shunting-yard output is walked into a sequence
  // of small fixed-arg opcodes instead of one variable-length opcode.
  _rpnEmit = (expression) => {
    const output = this.output;
    const { variables } = this.options;
    const tokens = rpnTokenizer(
      replaceConstantTokens(
        expression || "0",
        this.options.constants,
        this.options.warnings
      )
    );
    const rpnTokens = rpnShuntingYard(tokens);
    if (rpnTokens.length === 0) {
      output.push(cmd(RPN_PUSH_CONST));
      output.push(hi(0));
      output.push(lo(0));
      return;
    }
    rpnTokens.forEach((token) => {
      if (token.type === "VAL") {
        output.push(cmd(RPN_PUSH_CONST));
        output.push(hi(token.value));
        output.push(lo(token.value));
      } else if (token.type === "VAR") {
        const ref = token.symbol.replace(/\$/g, "");
        const variableIndex = this.getVariableIndex(ref, variables);
        output.push(cmd(RPN_PUSH_VAR));
        output.push(hi(variableIndex));
        output.push(lo(variableIndex));
      } else if (token.type === "FUN") {
        output.push(cmd(RPN_OPERATOR));
        output.push(rpnFunctionDec(token.function));
      } else if (token.type === "OP") {
        output.push(cmd(RPN_OPERATOR));
        output.push(rpnOperatorDec(token.operator));
      }
    });
  };

  ifExpression = (expression, truePath = [], falsePath = []) => {
    const output = this.output;
    this._rpnEmit(expression);
    output.push(cmd(IF_EXPRESSION));
    compileConditional(truePath, falsePath, {
      ...this.options,
      output,
    });
  };

  // No named labels (unlike GB Studio 3.x's _label/_jump) - the backward
  // jump to loopStart is a concrete output-array index by the time it's
  // emitted, and the forward "condition false -> skip body" jump is patched
  // the same way compileConditional() already patches its own placeholders.
  whileExpression = (expression, truePath = []) => {
    const output = this.output;
    const { compileEvents } = this.options;
    const loopStart = output.length;
    this._rpnEmit(expression);
    output.push(cmd(IF_EXPRESSION));
    const truePtrIndex = output.length;
    output.push("PTR_PLACEHOLDER1");
    output.push("PTR_PLACEHOLDER2");

    output.push(cmd(JUMP));
    const endPtrIndex = output.length;
    output.push("PTR_PLACEHOLDER1");
    output.push("PTR_PLACEHOLDER2");

    const truePointer = output.length;
    output[truePtrIndex] = truePointer >> 8;
    output[truePtrIndex + 1] = truePointer & 0xff;

    if (typeof truePath === "function") {
      truePath();
    } else if (truePath) {
      compileEvents(truePath);
    }

    output.push(cmd(JUMP));
    output.push(loopStart >> 8);
    output.push(loopStart & 0xff);

    const endPointer = output.length;
    output[endPtrIndex] = endPointer >> 8;
    output[endPtrIndex + 1] = endPointer & 0xff;
  };

  variableEvaluateExpression = (variable, expression) => {
    const output = this.output;
    const { variables } = this.options;
    this._rpnEmit(expression);
    const variableIndex = this.getVariableIndex(variable, variables);
    output.push(cmd(RPN_SET_VARIABLE));
    output.push(hi(variableIndex));
    output.push(lo(variableIndex));
  };

  ifInput = (input, truePath = [], falsePath = []) => {
    const output = this.output;
    output.push(cmd(IF_INPUT));
    this.inputMask(input);
    compileConditional(truePath, falsePath, {
      ...this.options,
      output,
    });
  };

  ifActorAtPosition = (x, y, truePath = [], falsePath = []) => {
    const output = this.output;
    output.push(cmd(IF_ACTOR_AT_POSITION));
    output.push(x || 0);
    output.push(y || 0);
    compileConditional(truePath, falsePath, {
      ...this.options,
      output,
    });
  };

  ifActorDirection = (direction, truePath = [], falsePath = []) => {
    const output = this.output;
    output.push(cmd(IF_ACTOR_DIRECTION));
    output.push(dirDec(direction));
    compileConditional(truePath, falsePath, {
      ...this.options,
      output,
    });
  };

  ifActorRelativeToActor = (operation, otherId, truePath = [], falsePath = []) => {
    const output = this.output;
    const { scene, entity } = this.options;
    const otherIndex =
      otherId === "$self$"
        ? getActorIndex(entity.id, scene)
        : getActorIndex(otherId, scene);
    output.push(cmd(IF_ACTOR_RELATIVE_TO_ACTOR));
    output.push(actorRelativeDec(operation));
    output.push(otherIndex);
    compileConditional(truePath, falsePath, {
      ...this.options,
      output,
    }); 
  }

  // Is the active actor's distance to another one, in tiles, `operator`
  // `distance`? The distance is a constant or a variable; as in GB Studio the
  // test is on the squared distance between the tiles the two actors stand on.
  ifActorDistanceFromActor = (
    operator,
    otherId,
    distance = { type: "number", value: 0 },
    truePath = [],
    falsePath = []
  ) => {
    const output = this.output;
    const { scene, entity, variables } = this.options;
    const otherIndex =
      otherId === "$self$"
        ? getActorIndex(entity.id, scene)
        : getActorIndex(otherId, scene);
    output.push(cmd(IF_ACTOR_DISTANCE_FROM_ACTOR));
    output.push(operatorDec(operator));
    output.push(otherIndex);
    if (distance.type === "variable") {
      const variableIndex = this.getVariableIndex(distance.value, variables);
      output.push(1);
      output.push(hi(variableIndex));
      output.push(lo(variableIndex));
    } else {
      output.push(0);
      this.pushValue(Math.max(0, Math.min(255, Number(distance.value) || 0)));
    }
    compileConditional(truePath, falsePath, {
      ...this.options,
      output,
    });
  };

  ifDataSaved = (saveSlot = 0, truePath = [], falsePath = []) => {
    const output = this.output;
    output.push(cmd(IF_SAVED_DATA));
    output.push(saveSlot);
    compileConditional(truePath, falsePath, {
      ...this.options,
      output,
    });
  };

  // Goto

  labelDefine = (name) => {
    const { labels } = this.options;
    const output = this.output;
    const ptr = output.length;
    labels[name] = ptr;
    for (let i = 0; i < output.length; i++) {
      if (output[i] === `goto: ${name}`) {
        output[i] = cmd(JUMP);
        output[i + 1] = ptr >> 8;
        output[i + 2] = ptr & 0xff;
      }
    }
  };

  labelGoto = (name) => {
    const { labels } = this.options;
    const output = this.output;
    if (labels[name] !== undefined) {
      const ptr = labels[name];
      output.push(cmd(JUMP));
      output.push(ptr >> 8);
      output.push(ptr & 0xff);
    } else {
      output.push(`goto: ${name}`);
      output.push(0);
      output.push(0);
    }
  };

  // Input

  // 2 bytes little-endian, carrying X/Y/L/R in the extra byte (KEY_BITS
  // bits 8..11 in ./helpers.js).
  inputMask = (input) => {
    const output = this.output;
    const mask = inputDec(input);
    output.push(mask & 0xff);
    output.push((mask >> 8) & 0xff);
  };

  inputAwait = (input) => {
    const output = this.output;
    output.push(cmd(AWAIT_INPUT));
    this.inputMask(input);
  };

  inputScriptSet = (input, persist, script) => {
    const output = this.output;
    const { compileEvents, banked } = this.options;

    const subScript = [];
    if (typeof script === "function") {
      this.output = subScript;
      script();
      this.output = output;
    } else {
      compileEvents(script, subScript, false);
    }
    const bankPtr = banked.push(subScript);

    output.push(cmd(SET_INPUT_SCRIPT));
    this.inputMask(input);
    output.push(persist ? 1 : 0);
    output.push(bankPtr.bank);
    output.push(hi(bankPtr.offset));
    output.push(lo(bankPtr.offset));
  };

  inputScriptRemove = (input) => {
    const output = this.output;
    output.push(cmd(REMOVE_INPUT_SCRIPT));
    this.inputMask(input);
  };

  // Camera

  cameraMoveTo = (x = 0, y = 0, speed = 0) => {
    const output = this.output;
    const { scene } = this.options;
    output.push(cmd(CAMERA_MOVE_TO));
    // Limit camera move to be within scene bounds. Margins are the
    // screen size in tiles.
    const { screenTileWidth, screenTileHeight } = target;
    const camX = Math.min(x, scene.width - screenTileWidth);
    const camY = Math.min(y, scene.height - screenTileHeight);
    output.push(camX);
    output.push(camY);
    // Direct speed in binary, first bits 0000 to 1111 are "&" compared with binary time
    // Speed 0 = 0 instant, Speed 1 = 32 0x20 move every frame, Speed 2 = 33 0x21
    const speedFlag = speed > 0 ? 32 + (1 << (speed - 1)) - 1 : 0;
    output.push(speedFlag);
  };

  // axis: which axes follow the player, ["x"], ["y"] or both (default).
  // Sent as a mask, bit 0 = horizontal, bit 1 = vertical.
  cameraLock = (speed = 0, axis = ["x", "y"]) => {
    const output = this.output;
    const speedFlag = speed > 0 ? 32 + (1 << (speed - 1)) - 1 : 0;
    const axes = Array.isArray(axis) ? axis : [axis];
    let axisMask = (axes.indexOf("x") > -1 ? 1 : 0) | (axes.indexOf("y") > -1 ? 2 : 0);
    if (axisMask === 0) {
      axisMask = 3;
    }
    output.push(cmd(CAMERA_LOCK));
    output.push(speedFlag);
    output.push(axisMask);
  };

  cameraShake = (shouldShakeX, shouldShakeY, frames) => {
    const output = this.output;
    output.push(cmd(CAMERA_SHAKE));
    output.push(shouldShakeX ? 1 : 0);
    output.push(shouldShakeY ? 1 : 0);
    output.push(frames);
  };

  // Screen

  fadeIn = (speed = 1) => {
    const output = this.output;
    output.push(cmd(FADE_IN));
    output.push(speed);
  };

  fadeOut = (speed = 1) => {
    const output = this.output;
    output.push(cmd(FADE_OUT));
    output.push(speed);
  };

  // Mosaic/pixelisation (REG_MOSAIC - see mosaic.c). bgMask bit0 = BG1,
  // bit2 = BG3 (matching PVSnesLib's own MOSAIC_BG1/MOSAIC_BG3 constants -
  // bit1/BG2 and bit3/BG4 are never set, this target has neither). wait=1
  // blocks the script until the ramp reaches size, like fadeIn/fadeOut;
  // wait=0 starts the ramp and continues immediately, same convention as
  // Sound: Play Effect's own "Wait Until Finished" checkbox.
  mosaicSet = (size = 0, bgMask = 5, speed = 1, wait = true) => {
    const output = this.output;
    output.push(cmd(MOSAIC_SET));
    output.push(size);
    output.push(bgMask);
    output.push(speed);
    output.push(wait ? 1 : 0);
  };

  // Set Font: the font the next texts start with. Its place in the ROM is the
  // same as for a !F:id! code in a text.
  setFont = (fontId) => {
    const index = this._fontIndex(fontId);
    if (index === undefined) {
      return;
    }
    this.output.push(cmd(SET_FONT));
    this.output.push(index);
  };

  sceneUpdatePause = () => {
    this.output.push(cmd(SCENE_UPDATE_PAUSE));
  };

  sceneUpdateResume = () => {
    this.output.push(cmd(SCENE_UPDATE_RESUME));
  };

  // Music

  musicPlay = (musicId, loop = false) => {
    const output = this.output;
    const { music } = this.options;
    const musicIndex = getMusicIndex(musicId, music);
    if (musicIndex >= 0) {
      output.push(cmd(MUSIC_PLAY));
      output.push(musicIndex);
      output.push(loop ? 1 : 0); // Loop track
    }
  };

  musicStop = () => {
    const output = this.output;
    output.push(cmd(MUSIC_STOP));
  };

  // Sound

  soundStartTone = (period = 1600, toneFrames = 30) => {
    const output = this.output;

    // start playing tone
    output.push(cmd(SOUND_START_TONE));
    output.push(hi(period));
    output.push(lo(period));
    output.push(lo(toneFrames));
  };

  soundStopTone = () => {
    const output = this.output;
    output.push(cmd(SOUND_STOP_TONE));
  };

  soundPlayBeep = (pitch = 4) => {
    const output = this.output;

    pitch = pitch - 1;
    if (pitch < 0) {
      pitch = 0;
    }
    if (pitch >= 8) {
      pitch = 7;
    }

    output.push(cmd(SOUND_PLAY_BEEP));
    output.push(pitch & 0x07);
  };

  soundPlayCrash = () => {
    const output = this.output;
    output.push(cmd(SOUND_PLAY_CRASH));
  };

  // v4 follow-up: Sound: Play Effect's "custom" type - a real per-project
  // BRR sample (compileSnesSfx.js). Mirrors musicPlay's own "not found ->
  // emit nothing" convention (getMusicIndex above), rather than relying on
  // the engine's own out-of-range bounds check as the only safety net.
  // pitch uses the exact same GB 0-7 pitch-table scale soundPlayBeep's own
  // compiled byte does - script_cmds.c's Script_SoundPlayCustom_b maps it
  // onto the BRR 1..6 range identically.
  soundPlayCustomEffect = (soundEffectId, pitch = 4) => {
    const output = this.output;
    const { soundEffects = [] } = this.options;
    const sfxIndex = getSfxIndex(soundEffectId, soundEffects);
    if (sfxIndex < 0) {
      return;
    }
    let gbPitch = pitch - 1;
    if (gbPitch < 0) {
      gbPitch = 0;
    }
    if (gbPitch >= 8) {
      gbPitch = 7;
    }
    output.push(cmd(SOUND_PLAY_CUSTOM));
    output.push(sfxIndex);
    output.push(gbPitch & 0x07);
  };

  // Data

  dataLoad = (saveSlot = 0) => {
    const output = this.output;
    output.push(cmd(LOAD_DATA));
    output.push(saveSlot);
  };

  // M4 (v4): "On Save" children. GB Studio 3.x's own dataSave() polls an
  // async SRAM-write-completion flag before running these (real GB flash
  // carts can take a write cycle) - consoleCopySramWithOffset on this
  // toolchain is a synchronous call, so there is nothing to poll: the
  // children just compile straight after the opcode, unconditionally.
  dataSave = (saveSlot = 0, onSavePath = []) => {
    const output = this.output;
    output.push(cmd(SAVE_DATA));
    output.push(saveSlot);
    if (typeof onSavePath === "function") {
      onSavePath();
    } else if (onSavePath && onSavePath.length) {
      this.options.compileEvents(onSavePath);
    }
  };

  dataClear = (saveSlot = 0) => {
    const output = this.output;
    output.push(cmd(CLEAR_DATA));
    output.push(saveSlot);
  };

  // Timing

  nextFrameAwait = () => {
    const output = this.output;
    output.push(cmd(NEXT_FRAME));
  };

  wait = (frames) => {
    const output = this.output;
    output.push(cmd(WAIT));
    output.push(frames);
  };

  scriptEnd = () => {
    const output = this.output;
    output.push(cmd(END));
  };

  // Timer Script

  timerScriptSet = (duration = 10.0, script, timerContext = 0) => {
    const output = this.output;
    const { compileEvents, banked } = this.options;

    // convert the duration from seconds to timer ticks
    const TIMER_CYCLES = 16;
    let durationTicks = ((60 * duration) / TIMER_CYCLES + 0.5) | 0;
    if (durationTicks <= 0) {
      durationTicks = 1;
    }
    if (durationTicks >= 256) {
      durationTicks = 255;
    }

    // compile event script
    const subScript = [];
    if (typeof script === "function") {
      this.output = subScript;
      script();
      this.output = output;
    } else {
      compileEvents(script, subScript, false);
    }
    const bankPtr = banked.push(subScript);

    output.push(cmd(SET_TIMER_SCRIPT));
    output.push(durationTicks);
    output.push(bankPtr.bank);
    output.push(hi(bankPtr.offset));
    output.push(lo(bankPtr.offset));
    output.push(timerContext);
  };

  timerRestart = (timerContext = 0) => {
    const output = this.output;
    output.push(cmd(TIMER_RESTART));
    output.push(timerContext);
  };

  timerDisable = (timerContext = 0) => {
    const output = this.output;
    output.push(cmd(TIMER_DISABLE));
    output.push(timerContext);
  };

  // Device

  ifColorSupported = (truePath = [], falsePath = []) => {
    const output = this.output;
    output.push(cmd(IF_COLOR_SUPPORTED));
    compileConditional(truePath, falsePath, {
      ...this.options,
      output,
    });

  }

  // Helpers

  getSprite = (name, plugin = "") => {
    const { sprites } = this.options;
    const searchName = name.toUpperCase();
    const searchPlugin = plugin.toUpperCase();
    const sprite = sprites.find((s) => {
      return (
        (searchName === s.name.toUpperCase() ||
          searchName === s.filename.toUpperCase()) &&
        (!plugin || searchPlugin === s.plugin.toUpperCase())
      );
    });
    if (sprite) {
      return sprite.id;
    }
    throw new Error(`Sprite ${name} not found`);
  };

  getActor = (name) => {
    if (name === "player") {
      return name;
    }
    const { scene } = this.options;
    const searchName = name.toUpperCase();
    const actor = scene.actors.find(
      (a, i) =>
        (a.name && searchName === a.name.toUpperCase()) ||
        searchName === `ACTOR ${i + 1}`
    );
    if (actor) {
      return actor.id;
    }
    throw new Error(`Actor ${name} not found`);
  };

  getActorById = (id) => {
    const output = this.output;
    const { scene, entity } = this.options;
    return id === "$self$" ? getActor(entity.id, scene) : getActor(id, scene);
  };

  replaceVariables = (string, variables, event) => {
    // the engine reads the index on 3 digits (ui_subst, ui.c)
    const getVariableSymbol = (index) => `$${String(index).padStart(3, "0")}$`;
    const getVariableCharSymbol = (index) =>
      `#${String(index).padStart(3, "0")}#`;

    return (
      string
        // Replace Global variables
        .replace(/\$([0-9]+)\$/g, (match, globalVariable) => {
          const index = this.getVariableIndex(globalVariable, variables);
          return getVariableSymbol(index);
        })
        // Replace Local variables
        .replace(/\$(L[0-9])\$/g, (match, localVariable) => {
          const index = this.getVariableIndex(localVariable, variables);
          return getVariableSymbol(index);
        })
        // Replace Temp variables
        .replace(/\$(T[0-9])\$/g, (match, tempVariable) => {
          const index = this.getVariableIndex(tempVariable, variables);
          return getVariableSymbol(index);
        })   
        // Replace Custom Event variables
        .replace(/\$V([0-9])\$/g, (match, customVariable) => {
          const mappedVariable = event.args[`$variable[${customVariable}]$`];
          const index = this.getVariableIndex(mappedVariable, variables);
          return getVariableSymbol(index);
        })
        // Replace Global variable characters
        .replace(/#([0-9]+)#/g, (match, globalVariable) => {
          const index = this.getVariableIndex(globalVariable, variables);
          return getVariableCharSymbol(index);
        })
        // Replace Local variable characters
        .replace(/#(L[0-9])#/g, (match, localVariable) => {
          const index = this.getVariableIndex(localVariable, variables);
          return getVariableCharSymbol(index);
        })
        // Replace Temp variable characters
        .replace(/#(T[0-9])#/g, (match, tempVariable) => {
          const index = this.getVariableIndex(tempVariable, variables);
          return getVariableCharSymbol(index);
        })   
        // Replace Custom Event variable characters
        .replace(/#V([0-9])#/g, (match, customVariable) => {
          const mappedVariable = event.args[`$variable[${customVariable}]$`];
          const index = this.getVariableIndex(mappedVariable, variables);
          return getVariableCharSymbol(index);
        })        
    );
  };
}

export default ScriptBuilder;
