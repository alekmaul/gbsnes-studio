import { describeExit } from "../../../src/lib/compiler/buildSnesRom";

test("describeExit", () => {
  expect(describeExit(3, null)).toBe("exit 3");
  expect(describeExit(null, "SIGILL")).toMatch(/SIGILL.*CPU/);
  expect(describeExit(null, null)).toMatch(/unknown signal/);
});
