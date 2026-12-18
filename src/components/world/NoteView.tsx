import React, { FC, useCallback, useEffect, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import styled from "styled-components";
import { RootState } from "../../store/configureStore";
import { noteSelectors } from "../../store/features/entities/entitiesState";
import entitiesActions from "../../store/features/entities/entitiesActions";
import editorActions from "../../store/features/editor/editorActions";
import l10n from "../../lib/helpers/l10n";

interface NoteViewProps {
  id: string;
  zoomRatio: number;
}

const NOTE_WIDTH = 160;

const Card = styled.div<{ selected: boolean }>`
  position: absolute;
  width: ${NOTE_WIDTH}px;
  min-height: 48px;
  box-sizing: border-box;
  padding: 8px 10px;
  background-color: #bef0f3;
  border: 1px solid ${(props) => (props.selected ? "#2686b3" : "#61bae4")};
  box-shadow: ${(props) =>
    props.selected ? "0 0 0 2px #2686b3" : "2px 2px 2px rgba(0, 0, 0, 0.2)"};
  color: #222;
  font-size: 11px;
  cursor: move;
  user-select: none;
  z-index: 1500;
`;

const Title = styled.div`
  font-weight: bold;
  margin-bottom: 4px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
`;

const Content = styled.div`
  white-space: pre-wrap;
  overflow-wrap: break-word;
`;

export const NoteView: FC<NoteViewProps> = ({ id, zoomRatio }) => {
  const dispatch = useDispatch();
  const note = useSelector((state: RootState) =>
    noteSelectors.selectById(state, id)
  );
  const selected = useSelector(
    (state: RootState) =>
      state.editor.type === "note" && state.editor.entityId === id
  );
  const drag = useRef<{ x: number; y: number } | null>(null);
  const pos = useRef({ x: 0, y: 0 });
  pos.current = { x: note ? note.x : 0, y: note ? note.y : 0 };

  const onMouseMove = useCallback(
    (e: MouseEvent) => {
      if (!drag.current) {
        return;
      }
      const dx = (e.pageX - drag.current.x) / zoomRatio;
      const dy = (e.pageY - drag.current.y) / zoomRatio;
      drag.current = { x: e.pageX, y: e.pageY };
      dispatch(
        entitiesActions.moveNote({
          noteId: id,
          x: pos.current.x + dx,
          y: pos.current.y + dy,
        })
      );
    },
    [dispatch, id, zoomRatio]
  );

  const onMouseUp = useCallback(() => {
    drag.current = null;
  }, []);

  useEffect(() => {
    window.addEventListener("mousemove", onMouseMove);
    window.addEventListener("mouseup", onMouseUp);
    return () => {
      window.removeEventListener("mousemove", onMouseMove);
      window.removeEventListener("mouseup", onMouseUp);
    };
  }, [onMouseMove, onMouseUp]);

  if (!note) {
    return null;
  }

  const onMouseDown = (e: React.MouseEvent) => {
    if (e.altKey || e.button !== 0) {
      return;
    }
    e.stopPropagation();
    drag.current = { x: e.pageX, y: e.pageY };
    dispatch(editorActions.selectNote({ noteId: id }));
  };

  return (
    <Card
      selected={selected}
      style={{ left: note.x, top: note.y }}
      onMouseDown={onMouseDown}
      onClick={(e) => e.stopPropagation()}
    >
      <Title>{note.name || l10n("FIELD_NOTES")}</Title>
      <Content>{note.content}</Content>
    </Card>
  );
};
