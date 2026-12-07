import { compile } from "../../src/lib/events/eventIdle";

test("Should pause the script for a frame", () => {
  const mockNextFrameAwait = jest.fn();
  compile({}, { nextFrameAwait: mockNextFrameAwait });
  expect(mockNextFrameAwait).toBeCalledWith();
});
