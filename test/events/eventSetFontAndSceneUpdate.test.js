import { compile as compileSetFont } from "../../src/lib/events/eventSetFont";
import { compile as compilePause } from "../../src/lib/events/eventSceneUpdatePause";
import { compile as compileResume } from "../../src/lib/events/eventSceneUpdateResume";
import ScriptBuilder from "../../src/lib/compiler/scriptBuilder";
import { commandIndex } from "../../src/lib/events/scriptCommands";

test("Set Font calls setFont with the font id", () => {
  const setFont = jest.fn();
  compileSetFont({ fontId: "f1" }, { setFont });
  expect(setFont).toBeCalledWith("f1");
});

test("Pause / Resume call their helper", () => {
  const sceneUpdatePause = jest.fn();
  const sceneUpdateResume = jest.fn();
  compilePause({}, { sceneUpdatePause });
  compileResume({}, { sceneUpdateResume });
  expect(sceneUpdatePause).toBeCalled();
  expect(sceneUpdateResume).toBeCalled();
});

describe("bytes", () => {
  const make = (extra = {}) => {
    const output = [];
    const usedFonts = ["default"];
    const warnings = jest.fn();
    const sb = new ScriptBuilder(output, {
      fonts: [{ id: "default" }, { id: "big" }],
      usedFonts,
      warnings,
      ...extra,
    });
    return { output, usedFonts, warnings, sb };
  };

  test("setFont: opcode + the font's place in the ROM", () => {
    const { output, usedFonts, sb } = make();
    sb.setFont("big");
    expect(output).toEqual([commandIndex("SET_FONT"), 1]);
    expect(usedFonts).toEqual(["default", "big"]);
  });

  test("setFont: the default font is place 0", () => {
    const { output, sb } = make();
    sb.setFont("default");
    expect(output).toEqual([commandIndex("SET_FONT"), 0]);
  });

  test("setFont: a font which is not in the project is skipped with a warning", () => {
    const { output, warnings, sb } = make();
    sb.setFont("nope");
    expect(output).toEqual([]);
    expect(warnings).toBeCalled();
  });

  test("pause and resume are one byte each", () => {
    const { output, sb } = make();
    sb.sceneUpdatePause();
    sb.sceneUpdateResume();
    expect(output).toEqual([commandIndex("SCENE_UPDATE_PAUSE"), commandIndex("SCENE_UPDATE_RESUME")]);
  });
});

describe("!W! wait text code", () => {
  const { encodeTextWaitCodes, lineLength } = require("../../src/lib/helpers/trimlines");
  test("frames and seconds compile to 3 bytes", () => {
    expect(encodeTextWaitCodes("a!W:30f!b")).toBe(
      "a" + String.fromCharCode(3, 0x80, 0x80 + 30) + "b"
    );
    expect(encodeTextWaitCodes("!W:2s!")).toBe(
      String.fromCharCode(3, 0x81, 0x80 + (120 & 127)) // 120 = 0*128+120
        .replace(String.fromCharCode(0x81), String.fromCharCode(0x80))
    );
  });
  test("is zero-width for line wrapping", () => {
    expect(lineLength("ab!W:30f!c")).toBe(3);
  });
});
