import checkBuildHost from "../../../src/lib/compiler/checkBuildHost";

const cpu = (model) => [{ model }];

test("refuses to build on an Intel Mac", () => {
  expect(() =>
    checkBuildHost("darwin", cpu("Intel(R) Core(TM) i7-9750H CPU @ 2.60GHz"))
  ).toThrow(/Apple Silicon/);
});

test("builds on Apple Silicon, under Rosetta too", () => {
  expect(() => checkBuildHost("darwin", cpu("Apple M1"))).not.toThrow();
  expect(() =>
    checkBuildHost("darwin", cpu("VirtualApple @ 2.50GHz processor"))
  ).not.toThrow();
});

test("builds on Intel processors elsewhere", () => {
  const intel = cpu("Intel(R) Core(TM) i7-9750H CPU @ 2.60GHz");
  expect(() => checkBuildHost("win32", intel)).not.toThrow();
  expect(() => checkBuildHost("linux", intel)).not.toThrow();
});
