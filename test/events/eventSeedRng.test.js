import { compile } from "../../src/lib/events/eventSeedRng";

test("Should seed the random number generator", () => {
  const mockSeedRng = jest.fn();

  compile(
    {},
    {
      seedRng: mockSeedRng
    }
  );
  expect(mockSeedRng).toBeCalledWith();
});
