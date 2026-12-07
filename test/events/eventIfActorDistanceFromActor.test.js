import { compile } from "../../src/lib/events/eventIfActorDistanceFromActor";

const truePath = [{ command: "EVENT_END", id: "abc" }];
const falsePath = [{ command: "EVENT_END", id: "def" }];

test("Should compare the distance to a number of tiles", () => {
  const mockActorSetActive = jest.fn();
  const mockIf = jest.fn();
  compile(
    {
      actorId: "player",
      operator: "<=",
      distance: { type: "number", value: 4 },
      otherActorId: "npc1",
      true: truePath,
      false: falsePath
    },
    {
      actorSetActive: mockActorSetActive,
      ifActorDistanceFromActor: mockIf
    }
  );
  expect(mockActorSetActive).toBeCalledWith("player");
  expect(mockIf).toBeCalledWith(
    "<=",
    "npc1",
    { type: "number", value: 4 },
    truePath,
    falsePath
  );
});

test("Should compare the distance to a variable", () => {
  const mockIf = jest.fn();
  compile(
    {
      actorId: "$self$",
      operator: ">",
      distance: { type: "variable", value: "5" },
      otherActorId: "player",
      true: truePath,
      __disableElse: true,
      false: falsePath
    },
    {
      actorSetActive: jest.fn(),
      ifActorDistanceFromActor: mockIf,
      variableFromUnion: (union) => union.value,
      temporaryEntityVariable: jest.fn()
    }
  );
  expect(mockIf).toBeCalledWith(
    ">",
    "player",
    { type: "variable", value: "5" },
    truePath,
    []
  );
});
