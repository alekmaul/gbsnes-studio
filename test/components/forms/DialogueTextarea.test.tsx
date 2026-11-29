import React from "react";
import { DialogueTextarea } from "../../../src/components/ui/form/DialogueTextarea";
import { render, screen } from "../../react-utils";
import { AnyAction, Store } from "@reduxjs/toolkit";
import { RootState } from "../../../src/store/configureStore";

const store = ({
  getState: () => ({}),
  dispatch: () => {},
  subscribe: () => {},
} as unknown) as Store<RootState, AnyAction>;

const font = {
  id: "8d6c0c1e-8a3a-4a4e-9a0e-2f9d0c6b1a55",
  name: "bold",
  filename: "bold.png",
  inode: "1",
  _v: 1,
};

test("Should show the name of the font a text changes to", () => {
  render(
    <DialogueTextarea
      value={`Hello !F:${font.id}!world!S1!`}
      variables={[]}
      fonts={[font]}
      onChange={() => {}}
    />,
    store,
    {}
  );
  const textarea = screen.getByRole("textbox") as HTMLTextAreaElement;
  expect(textarea.value).toBe("Hello !Font bold!world!Speed\u00a01");
});

test("Should mark a font which isn't in the project", () => {
  render(
    <DialogueTextarea
      value="!F:gone!text"
      variables={[]}
      fonts={[font]}
      onChange={() => {}}
    />,
    store,
    {}
  );
  const textarea = screen.getByRole("textbox") as HTMLTextAreaElement;
  expect(textarea.value).toBe("!Font ?!text");
});
