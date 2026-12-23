import { compile } from "../../src/lib/events/eventWait";

test("Should be able to wait for a second", () => {
  const mockWait = jest.fn();
  compile(
    {
      time: 1
    },
    {
      wait: mockWait
    }
  );
  expect(mockWait).toBeCalledWith(60);
});

test("Should wait for half a second if time not set", () => {
  const mockWait = jest.fn();
  compile(
    {},
    {
      wait: mockWait
    }
  );
  expect(mockWait).toBeCalledWith(30);
});

test("Should be able to wait for one and a half seconds", () => {
  const mockWait = jest.fn();
  compile(
    {
      time: 1.5
    },
    {
      wait: mockWait
    }
  );
  expect(mockWait).toBeCalledWith(60);
  expect(mockWait).toBeCalledWith(30);
});

test("Should wait an exact number of frames", () => {
  const mockWait = jest.fn();
  compile({ units: "frames", frames: 20 }, { wait: mockWait });
  expect(mockWait).toBeCalledTimes(1);
  expect(mockWait).toBeCalledWith(20);
});

test("Should split a long wait in frames into chunks", () => {
  const mockWait = jest.fn();
  compile({ units: "frames", frames: 150 }, { wait: mockWait });
  const total = mockWait.mock.calls.reduce((n, c) => n + c[0], 0);
  expect(total).toBe(150);
});
