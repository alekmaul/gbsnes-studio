import React, { FC, useState } from "react";
import { clipboard } from "electron";
import { useDispatch, useSelector } from "react-redux";
import ScriptEditor from "../script/ScriptEditor";
import ScriptEventAutoFade from "../script/ScriptEventAutoFade";
import castEventValue from "../../lib/helpers/castEventValue";
import l10n from "../../lib/helpers/l10n";
import { SidebarTabs } from "./Sidebar";
import { WorldEditor } from "./WorldEditor";
import ScriptEditorDropdownButton from "../script/ScriptEditorDropdownButton";
import BackgroundWarnings from "../world/BackgroundWarnings";
import { sceneSelectors } from "../../store/features/entities/entitiesState";
import editorActions from "../../store/features/editor/editorActions";
import clipboardActions from "../../store/features/clipboard/clipboardActions";
import entitiesActions from "../../store/features/entities/entitiesActions";
import settingsActions from "../../store/features/settings/settingsActions";
import { SidebarMultiColumnAuto, SidebarColumn } from "../ui/sidebars/Sidebar";
import {
  FormContainer,
  FormDivider,
  FormField,
  FormHeader,
  FormRow,
  FormSectionTitle,
} from "../ui/form/FormLayout";
import { EditableText } from "../ui/form/EditableText";
import { RootState } from "../../store/configureStore";
import {
  Scene,
  ScriptEvent,
} from "../../store/features/entities/entitiesTypes";
import { MenuDivider, MenuItem } from "../ui/menu/Menu";
import { DropdownButton } from "../ui/buttons/DropdownButton";
import { NoteField } from "../ui/form/NoteField";
import { SceneTypeSelect } from "../forms/SceneTypeSelect";
import { BackgroundSelectButton } from "../forms/BackgroundSelectButton";
import { SpriteSheetSelectButton } from "../forms/SpriteSheetSelectButton";
import { ParallaxIcon } from "../ui/icons/Icons";
import { defaultValues as parallaxDefaultValues } from "../forms/ParallaxLayersEditor";
import { LabelButton, LabelColor } from "../ui/buttons/LabelButton";
import { CoordinateInput } from "../ui/form/CoordinateInput";
import { ParallaxLayersEditor } from "../forms/ParallaxLayersEditor";
import DirectionPicker from "../forms/DirectionPicker";
import { SettingsState } from "../../store/features/settings/settingsState";
import { TabBar } from "../ui/tabs/Tabs";
import { Label } from "../ui/form/Label";
import { Button } from "../ui/buttons/Button";
import { LockIcon, LockOpenIcon } from "../ui/icons/Icons";

interface SceneEditorProps {
  id: string;
}

interface ScriptHandler {
  value: ScriptEvent[];
  onChange: (newValue: ScriptEvent[]) => void;
}

interface ScriptHandlers {
  start: ScriptHandler;
  hit: {
    hit1: ScriptHandler;
    hit2: ScriptHandler;
    hit3: ScriptHandler;
  };
}

const defaultTabs = {
  start: l10n("SIDEBAR_ON_INIT"),
  hit: l10n("SIDEBAR_ON_PLAYER_HIT"),
};

const hitTabs = {
  hit1: l10n("FIELD_COLLISION_GROUP_N", { n: 1 }),
  hit2: l10n("FIELD_COLLISION_GROUP_N", { n: 2 }),
  hit3: l10n("FIELD_COLLISION_GROUP_N", { n: 3 }),
};

const sceneName = (scene: Scene, sceneIndex: number) =>
  scene.name ? scene.name : `Scene ${sceneIndex + 1}`;

export const SceneEditor: FC<SceneEditorProps> = ({ id }) => {
  const scene = useSelector((state: RootState) =>
    sceneSelectors.selectById(state, id)
  );
  const sceneIndex = useSelector((state: RootState) =>
    sceneSelectors.selectIds(state).indexOf(id)
  );
  const [clipboardData, setClipboardData] = useState<any>(null);
  const [notesOpen, setNotesOpen] = useState<boolean>(!!scene?.notes);
  const startSceneId = useSelector(
    (state: RootState) => state.project.present.settings.startSceneId
  );
  const startX = useSelector(
    (state: RootState) => state.project.present.settings.startX
  );
  const startY = useSelector(
    (state: RootState) => state.project.present.settings.startY
  );
  const startDirection = useSelector(
    (state: RootState) => state.project.present.settings.startDirection
  );
  const defaultPlayerSpriteSheetId = useSelector(
    (state: RootState) => state.project.present.settings.playerSpriteSheetId
  );
  const tabs = Object.keys(defaultTabs);
  const secondaryTabs = Object.keys(hitTabs);

  const lastScriptTab = useSelector(
    (state: RootState) => state.editor.lastScriptTabScene
  );
  const lastScriptTabSecondary = useSelector(
    (state: RootState) => state.editor.lastScriptTabSecondary
  );
  const initialTab = tabs.includes(lastScriptTab) ? lastScriptTab : tabs[0];
  const initialSecondaryTab = secondaryTabs.includes(lastScriptTabSecondary)
    ? lastScriptTabSecondary
    : secondaryTabs[0];

  const [scriptMode, setScriptMode] = useState<keyof ScriptHandlers>(
    initialTab as keyof ScriptHandlers
  );
  const [scriptModeSecondary, setScriptModeSecondary] = useState<
    keyof ScriptHandlers["hit"]
  >(initialSecondaryTab as keyof ScriptHandlers["hit"]);
  const lockScriptEditor = useSelector(
    (state: RootState) => state.editor.lockScriptEditor
  );

  const dispatch = useDispatch();

  const onChangeScriptMode = (mode: keyof ScriptHandlers) => {
    setScriptMode(mode);
    dispatch(editorActions.setScriptTabScene(mode));
  };

  const onChangeScriptModeSecondary = (mode: keyof ScriptHandlers["hit"]) => {
    setScriptModeSecondary(mode);
    dispatch(editorActions.setScriptTabSecondary(mode));
  };

  const onChangeField = <T extends keyof Scene>(key: T) => (
    editValue: Scene[T]
  ) => {
    dispatch(
      entitiesActions.editScene({
        sceneId: id,
        changes: {
          [key]: editValue,
        },
      })
    );
  };

  const onToggleParallax = () => {
    dispatch(
      entitiesActions.editScene({
        sceneId: id,
        changes: {
          parallax: scene?.parallax
            ? undefined
            : parallaxDefaultValues.slice(-2),
        },
      })
    );
  };

  const onChangeFieldInput = (key: keyof Scene) => (
    e:
      | React.ChangeEvent<HTMLInputElement>
      | React.ChangeEvent<HTMLTextAreaElement>
  ) => {
    const editValue = castEventValue(e);
    dispatch(
      entitiesActions.editScene({
        sceneId: id,
        changes: {
          [key]: editValue,
        },
      })
    );
  };

  const onChangeSettingFieldInput = (key: keyof SettingsState) => (
    e:
      | React.ChangeEvent<HTMLInputElement>
      | React.ChangeEvent<HTMLTextAreaElement>
  ) => {
    const editValue = castEventValue(e);
    dispatch(
      settingsActions.editSettings({
        [key]: editValue,
      })
    );
  };

  const selectSidebar = () => {
    dispatch(editorActions.selectSidebar());
  };

  const onCopy = () => {
    if (scene) {
      dispatch(clipboardActions.copyScene(scene));
    }
  };

  const onPaste = () => {
    if (clipboardData) {
      dispatch(clipboardActions.pasteClipboardEntity(clipboardData));
    }
  };

  const onRemove = () => {
    if (scene) {
      dispatch(entitiesActions.removeScene({ sceneId: scene.id }));
    }
  };

  const readClipboard = () => {
    try {
      setClipboardData(JSON.parse(clipboard.readText()));
    } catch (err) {
      setClipboardData(null);
    }
  };

  const onAddNotes = () => {
    setNotesOpen(true);
  };

  const onToggleLockScriptEditor = () => {
    dispatch(editorActions.setLockScriptEditor(!lockScriptEditor));
  };

  if (!scene) {
    return <WorldEditor />;
  }

  const showNotes = scene.notes || notesOpen;

  const onEditScript = onChangeField("script");

  const onEditPlayerHit1Script = onChangeField("playerHit1Script");

  const onEditPlayerHit2Script = onChangeField("playerHit2Script");

  const onEditPlayerHit3Script = onChangeField("playerHit3Script");

  const scripts = {
    start: {
      value: scene.script,
      onChange: onEditScript,
    },
    hit: {
      tabs: hitTabs,
      hit1: {
        value: scene.playerHit1Script,
        onChange: onEditPlayerHit1Script,
      },
      hit2: {
        value: scene.playerHit2Script,
        onChange: onEditPlayerHit2Script,
      },
      hit3: {
        value: scene.playerHit3Script,
        onChange: onEditPlayerHit3Script,
      },
    },
  } as const;

  const isStartingScene = startSceneId === id;

  const lockButton = (
    <Button
      size="small"
      variant={lockScriptEditor ? "primary" : "transparent"}
      onClick={onToggleLockScriptEditor}
      title={
        lockScriptEditor
          ? l10n("FIELD_UNLOCK_SCRIPT_EDITOR")
          : l10n("FIELD_LOCK_SCRIPT_EDITOR")
      }
    >
      {lockScriptEditor ? <LockIcon /> : <LockOpenIcon />}
    </Button>
  );

  return (
    <SidebarMultiColumnAuto onClick={selectSidebar}>
      {!lockScriptEditor && (
        <SidebarColumn>
          <FormContainer>
            <FormHeader>
              <EditableText
                name="name"
                placeholder={sceneName(scene, sceneIndex)}
                value={scene.name || ""}
                onChange={onChangeFieldInput("name")}
              />
              {scene.labelColor && <LabelColor color={scene.labelColor} />}
              <DropdownButton
                size="small"
                variant="transparent"
                menuDirection="right"
                onMouseDown={readClipboard}
              >
                <MenuItem style={{ paddingRight: 10, marginBottom: 5 }}>
                  <div style={{ display: "flex" }}>
                    <div style={{ marginRight: 5 }}>
                      <LabelButton
                        onClick={() => onChangeField("labelColor")("")}
                      />
                    </div>
                    {[
                      "red",
                      "orange",
                      "yellow",
                      "green",
                      "blue",
                      "purple",
                      "gray",
                    ].map((color) => (
                      <div
                        key={color}
                        style={{ marginRight: color === "gray" ? 0 : 5 }}
                      >
                        <LabelButton
                          color={color}
                          onClick={() => onChangeField("labelColor")(color)}
                        />
                      </div>
                    ))}
                  </div>
                </MenuItem>
                <MenuDivider />
                {!showNotes && (
                  <MenuItem onClick={onAddNotes}>
                    {l10n("FIELD_ADD_NOTES")}
                  </MenuItem>
                )}
                <MenuItem onClick={onCopy}>{l10n("MENU_COPY_SCENE")}</MenuItem>
                {clipboardData && clipboardData.__type === "scene" && (
                  <MenuItem onClick={onPaste}>
                    {l10n("MENU_PASTE_SCENE")}
                  </MenuItem>
                )}
                <MenuDivider />
                <MenuItem onClick={onRemove}>
                  {l10n("MENU_DELETE_SCENE")}
                </MenuItem>
              </DropdownButton>
            </FormHeader>

            {showNotes && (
              <FormRow>
                <NoteField
                  autofocus
                  value={scene.notes || ""}
                  onChange={onChangeFieldInput("notes")}
                />
              </FormRow>
            )}

            <FormRow>
              <FormField name="type" label={l10n("FIELD_TYPE")}>
                <SceneTypeSelect
                  name="type"
                  value={scene.type}
                  onChange={onChangeField("type")}
                />
              </FormField>
            </FormRow>

            <FormRow>
              <FormField name="backgroundId" label={l10n("FIELD_BACKGROUND")}>
                <div style={{ display: "flex" }}>
                  <BackgroundSelectButton
                    name="backgroundId"
                    value={scene.backgroundId}
                    onChange={onChangeField("backgroundId")}
                    includeInfo
                  />
                  {/* Parallax only makes sense on Platformer scenes on this
                      engine - unlike B, which instead gates it on the scene
                      being wider than one screen: this fork's own scenes can
                      never exceed the 32-tile (one screen) max background
                      size, so that condition would never be true here. */}
                  {scene.type === "1" && (
                    <Button
                      style={{
                        padding: "5px 0",
                        minWidth: 28,
                        marginLeft: 10,
                      }}
                      variant={scene.parallax ? "primary" : undefined}
                      onClick={onToggleParallax}
                      title={l10n("FIELD_PARALLAX")}
                    >
                      <ParallaxIcon />
                    </Button>
                  )}
                </div>
              </FormField>
            </FormRow>

            <FormRow>
              <BackgroundWarnings id={scene.backgroundId} />
            </FormRow>

            {scene.type === "1" && scene.parallax && (
              <FormRow>
                <FormField name="parallax" label={l10n("FIELD_PARALLAX")}>
                  <ParallaxLayersEditor
                    name="parallax"
                    value={scene.parallax}
                    sceneHeight={scene.height}
                    onChange={onChangeField("parallax")}
                  />
                </FormField>
              </FormRow>
            )}

            <FormDivider />

            <FormRow>
              <FormField
                name="playerSpriteSheetId"
                label={l10n("FIELD_PLAYER_SPRITE_SHEET")}
              >
                <SpriteSheetSelectButton
                  name="playerSpriteSheetId"
                  value={scene.playerSpriteSheetId}
                  direction={isStartingScene ? startDirection : "down"}
                  onChange={onChangeField("playerSpriteSheetId")}
                  includeInfo
                  optional
                  optionalLabel={l10n("FIELD_DEFAULT")}
                  optionalValue={defaultPlayerSpriteSheetId}
                />
              </FormField>
            </FormRow>

            <FormDivider />

            {isStartingScene && (
              <>
                <FormDivider />
                <FormRow>
                  <Label htmlFor="startX">{l10n("FIELD_START_POSITION")}</Label>
                </FormRow>
                <FormRow>
                  <CoordinateInput
                    name="startX"
                    coordinate="x"
                    value={startX}
                    placeholder="0"
                    min={0}
                    max={scene.width - 2}
                    onChange={onChangeSettingFieldInput("startX")}
                  />
                  <CoordinateInput
                    name="startY"
                    coordinate="y"
                    value={startY}
                    placeholder="0"
                    min={0}
                    max={scene.height - 1}
                    onChange={onChangeSettingFieldInput("startY")}
                  />
                </FormRow>

                <FormRow>
                  <FormField
                    name="actorDirection"
                    label={l10n("FIELD_DIRECTION")}
                  >
                    <DirectionPicker
                      id="actorDirection"
                      value={startDirection}
                      onChange={onChangeSettingFieldInput("startDirection")}
                    />
                  </FormField>
                </FormRow>
              </>
            )}
          </FormContainer>
        </SidebarColumn>
      )}
      <SidebarColumn>
        <TabBar
          value={scriptMode}
          values={defaultTabs}
          onChange={onChangeScriptMode}
          overflowActiveTab={scriptMode === "hit"}
          buttons={
            scriptMode !== "hit" && scripts[scriptMode] ? (
              <>
                {lockButton}
                <ScriptEditorDropdownButton
                  value={scripts[scriptMode].value}
                  onChange={scripts[scriptMode].onChange}
                />
              </>
            ) : (
              lockButton
            )
          }
        />
        {scriptMode === "hit" && scripts[scriptMode] && (
          <TabBar
            variant="secondary"
            value={scriptModeSecondary}
            values={scripts[scriptMode].tabs}
            onChange={onChangeScriptModeSecondary}
            buttons={
              <ScriptEditorDropdownButton
                value={scripts[scriptMode][scriptModeSecondary].value}
                onChange={scripts[scriptMode][scriptModeSecondary].onChange}
              />
            }
          />
        )}
        {scriptMode === "start" && scene.autoFadeSpeed === null && (
          <ScriptEventAutoFade sceneId={scene.id} />
        )}
        {scriptMode !== "hit" && scripts[scriptMode] && (
          <ScriptEditor
            autoFadeSceneId={scriptMode === "start" ? scene.id : undefined}
            value={scripts[scriptMode].value}
            type="scene"
            onChange={scripts[scriptMode].onChange}
            entityId={scene.id}
          />
        )}
        {scriptMode === "hit" &&
          scripts[scriptMode] &&
          scripts[scriptMode][scriptModeSecondary] && (
            <ScriptEditor
              value={scripts[scriptMode][scriptModeSecondary].value}
              type="scene"
              onChange={scripts[scriptMode][scriptModeSecondary].onChange}
              entityId={scene.id}
            />
          )}
      </SidebarColumn>
    </SidebarMultiColumnAuto>
  );
};
