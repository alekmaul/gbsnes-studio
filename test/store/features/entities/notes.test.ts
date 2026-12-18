import reducer, {
  initialState,
} from "../../../../src/store/features/entities/entitiesState";
import actions from "../../../../src/store/features/entities/entitiesActions";
import { denormalizeEntities } from "../../../../src/store/features/entities/entitiesHelpers";

test("a note can be added, edited, moved and removed (real chained dispatches)", () => {
  let state = reducer(initialState, actions.addNote({ x: 10.4, y: 20 }));
  const id = state.worldNotes.ids[0] as string;
  expect(state.worldNotes.entities[id]).toMatchObject({ x: 10, y: 20, content: "" });

  state = reducer(
    state,
    actions.editNote({ noteId: id, changes: { name: "Todo", content: "fix" } })
  );
  state = reducer(state, actions.moveNote({ noteId: id, x: -5, y: 7.6 }));
  expect(state.worldNotes.entities[id]).toMatchObject({
    name: "Todo",
    content: "fix",
    x: 0,
    y: 8,
  });

  const data = denormalizeEntities(state);
  expect(data.worldNotes).toHaveLength(1);

  state = reducer(state, actions.removeNote({ noteId: id }));
  expect(state.worldNotes.ids).toHaveLength(0);
});
