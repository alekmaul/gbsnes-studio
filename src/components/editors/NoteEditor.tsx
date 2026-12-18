import React, { FC } from "react";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "../../store/configureStore";
import { noteSelectors } from "../../store/features/entities/entitiesState";
import { EditableText } from "../ui/form/EditableText";
import { FormContainer, FormHeader, FormRow } from "../ui/form/FormLayout";
import { NoteField } from "../ui/form/NoteField";
import { Button } from "../ui/buttons/Button";
import { Sidebar, SidebarColumn } from "../ui/sidebars/Sidebar";
import entitiesActions from "../../store/features/entities/entitiesActions";
import editorActions from "../../store/features/editor/editorActions";
import l10n from "../../lib/helpers/l10n";

interface NoteEditorProps {
  id: string;
}

export const NoteEditor: FC<NoteEditorProps> = ({ id }) => {
  const note = useSelector((state: RootState) =>
    noteSelectors.selectById(state, id)
  );
  const dispatch = useDispatch();

  if (!note) {
    return <div />;
  }

  const onChange = (changes: { name?: string; content?: string }) =>
    dispatch(entitiesActions.editNote({ noteId: id, changes }));

  const onRemove = () => {
    dispatch(entitiesActions.removeNote({ noteId: id }));
    dispatch(editorActions.selectSidebar());
  };

  return (
    <Sidebar onClick={() => dispatch(editorActions.selectSidebar())}>
      <SidebarColumn>
        <FormContainer>
          <FormHeader>
            <EditableText
              name="name"
              placeholder={l10n("FIELD_NOTES")}
              value={note.name || ""}
              onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                onChange({ name: e.currentTarget.value })
              }
            />
          </FormHeader>
          <FormRow>
            <NoteField
              value={note.content || ""}
              onChange={(e: React.ChangeEvent<HTMLTextAreaElement>) =>
                onChange({ content: e.currentTarget.value })
              }
            />
          </FormRow>
          <FormRow>
            <Button onClick={onRemove}>{l10n("MENU_DELETE_NOTE")}</Button>
          </FormRow>
        </FormContainer>
      </SidebarColumn>
    </Sidebar>
  );
};
