import {
  resolveConstantArgs,
  replaceConstantTokens,
} from "../../../src/lib/compiler/constants";
import reducer from "../../../src/store/features/entities/entitiesState";
import entitiesActions from "../../../src/store/features/entities/entitiesActions";

const constants = [
  { id: "c1", name: "SPEED", value: 5 },
  { id: "c2", name: "NEG", value: -3 },
];

describe("resolveConstantArgs", () => {
  test("a constant becomes a number", () => {
    const out = resolveConstantArgs(
      { x: { type: "constant", value: "c1" }, y: { type: "number", value: 2 } },
      constants
    );
    expect(out.x).toEqual({ type: "number", value: 5 });
    expect(out.y).toEqual({ type: "number", value: 2 });
  });

  test("unknown constant gives 0 and a warning", () => {
    const warnings = jest.fn();
    const out = resolveConstantArgs(
      { x: { type: "constant", value: "nope" } },
      constants,
      warnings
    );
    expect(out.x).toEqual({ type: "number", value: 0 });
    expect(warnings).toHaveBeenCalled();
  });

  test("args without constants are returned untouched", () => {
    const args = { a: 1, b: { type: "variable", value: "L0" } };
    expect(resolveConstantArgs(args, constants)).toBe(args);
  });
});

describe("constants in texts", () => {
  test("known names are replaced, others stay", () => {
    const out = resolveConstantArgs(
      { text: ["Speed @SPEED@ and @UNKNOWN@ and a@b"] },
      constants
    );
    expect(out.text[0]).toBe("Speed 5 and @UNKNOWN@ and a@b");
  });
});

describe("replaceConstantTokens", () => {
  test("replaces @NAME@ by the value", () => {
    expect(replaceConstantTokens("$L0$ + @SPEED@", constants)).toBe("$L0$ + 5");
    expect(replaceConstantTokens("@NEG@ * 2", constants)).toBe("(-3) * 2");
  });
  test("unknown name gives 0", () => {
    const warnings = jest.fn();
    expect(replaceConstantTokens("@X@", constants, warnings)).toBe("0");
    expect(warnings).toHaveBeenCalled();
  });
  test("no token, same text", () => {
    expect(replaceConstantTokens("1 + 2", constants)).toBe("1 + 2");
  });
});

describe("constants reducers", () => {
  test("add, edit (clamped) and remove", () => {
    let state = reducer(undefined, { type: "init" });
    const add = entitiesActions.addConstant({ name: "A" });
    state = reducer(state, add);
    const id = add.payload.constantId;
    expect(state.constants.entities[id].name).toBe("A");
    state = reducer(
      state,
      entitiesActions.editConstant({ constantId: id, changes: { value: 99999 } })
    );
    expect(state.constants.entities[id].value).toBe(32767);
    state = reducer(state, entitiesActions.removeConstant({ constantId: id }));
    expect(state.constants.ids).toHaveLength(0);
  });
});

describe("constants with spaces in their name", () => {
  test("replaced in a text", () => {
    const out = resolveConstantArgs(
      { text: "a@b @MAX LIVES@ c" },
      [{ id: "x", name: "MAX LIVES", value: 3 }]
    );
    expect(out.text).toBe("a@b 3 c");
  });
});

describe("constants in a plain number field", () => {
  const fields = [
    { key: "time", type: "number" },
    { key: "x", type: "union" },
  ];
  test("a plain field gets the number, a union field a number object", () => {
    const out = resolveConstantArgs(
      {
        time: { type: "constant", value: "c1" },
        x: { type: "constant", value: "c2" },
      },
      constants,
      undefined,
      fields
    );
    expect(out.time).toBe(5);
    expect(out.x).toEqual({ type: "number", value: -3 });
  });
});
