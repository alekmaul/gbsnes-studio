import React, { FC } from "react";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "../../store/configureStore";
import { constantSelectors } from "../../store/features/entities/entitiesState";
import { FlatList } from "../ui/lists/FlatList";
import editorActions from "../../store/features/editor/editorActions";
import { EntityListItem } from "../ui/lists/EntityListItem";

interface NavigatorConstantsProps {
  height: number;
}

const collator = new Intl.Collator(undefined, {
  numeric: true,
  sensitivity: "base",
});

export const NavigatorConstants: FC<NavigatorConstantsProps> = ({ height }) => {
  const constants = useSelector((state: RootState) =>
    constantSelectors.selectAll(state)
  );
  const entityId = useSelector((state: RootState) => state.editor.entityId);
  const editorType = useSelector((state: RootState) => state.editor.type);
  const selectedId = editorType === "constant" ? entityId : "";
  const dispatch = useDispatch();

  const items = constants
    .map((c) => ({
      id: c.id,
      name: `${c.name || "Constant"} = ${c.value}`,
      sortName: c.name || "",
    }))
    .sort((a, b) => collator.compare(a.sortName, b.sortName));

  const setSelectedId = (id: string) => {
    dispatch(editorActions.selectConstant({ constantId: id }));
  };

  return (
    <FlatList
      selectedId={selectedId}
      items={items}
      setSelectedId={setSelectedId}
      height={height}
      children={({ item }) => <EntityListItem type="variable" item={item} />}
    />
  );
};
