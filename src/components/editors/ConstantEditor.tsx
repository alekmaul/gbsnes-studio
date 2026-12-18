import React, { FC } from "react";
import { useDispatch, useSelector } from "react-redux";
import { RootState } from "../../store/configureStore";
import { constantSelectors } from "../../store/features/entities/entitiesState";
import { EditableText } from "../ui/form/EditableText";
import { FormContainer, FormHeader, FormRow } from "../ui/form/FormLayout";
import { NumberField } from "../ui/form/NumberField";
import { Button } from "../ui/buttons/Button";
import { Sidebar, SidebarColumn } from "../ui/sidebars/Sidebar";
import entitiesActions from "../../store/features/entities/entitiesActions";
import editorActions from "../../store/features/editor/editorActions";
import l10n from "../../lib/helpers/l10n";

interface ConstantEditorProps {
  id: string;
}

export const ConstantEditor: FC<ConstantEditorProps> = ({ id }) => {
  const constant = useSelector((state: RootState) =>
    constantSelectors.selectById(state, id)
  );
  const dispatch = useDispatch();

  if (!constant) {
    return <div />;
  }

  const onRename = (e: React.ChangeEvent<HTMLInputElement>) => {
    dispatch(
      entitiesActions.editConstant({
        constantId: id,
        changes: { name: e.currentTarget.value },
      })
    );
  };

  const onChangeValue = (e: React.ChangeEvent<HTMLInputElement>) => {
    dispatch(
      entitiesActions.editConstant({
        constantId: id,
        changes: { value: Number(e.currentTarget.value) },
      })
    );
  };

  const onRemove = () => {
    dispatch(entitiesActions.removeConstant({ constantId: id }));
    dispatch(editorActions.selectSidebar());
  };

  return (
    <Sidebar onClick={() => dispatch(editorActions.selectSidebar())}>
      <SidebarColumn>
        <FormContainer>
          <FormHeader>
            <EditableText
              name="name"
              placeholder="Constant"
              value={constant.name || ""}
              onChange={onRename}
            />
          </FormHeader>
          <FormRow>
            <NumberField
              name="value"
              label={l10n("FIELD_VALUE")}
              min={-32768}
              max={32767}
              value={constant.value}
              onChange={onChangeValue}
            />
          </FormRow>
          <FormRow>
            <Button onClick={onRemove}>{l10n("MENU_DELETE_CONSTANT")}</Button>
          </FormRow>
        </FormContainer>
      </SidebarColumn>
    </Sidebar>
  );
};
