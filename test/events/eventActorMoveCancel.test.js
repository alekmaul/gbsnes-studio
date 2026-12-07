import { compile } from "../../src/lib/events/eventActorMoveCancel";

test("Should cancel the move of an actor", () => {
  const mockActorSetActive = jest.fn();
  const mockActorMoveCancel = jest.fn();
  compile(
    { actorId: "npc1" },
    {
      actorSetActive: mockActorSetActive,
      actorMoveCancel: mockActorMoveCancel
    }
  );
  expect(mockActorSetActive).toBeCalledWith("npc1");
  expect(mockActorMoveCancel).toBeCalledWith();
});
