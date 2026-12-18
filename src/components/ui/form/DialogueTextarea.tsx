import React, { FC, useEffect, useState } from "react";
import styled from "styled-components";
import { MentionsInput, Mention, SuggestionDataItem } from "react-mentions";
import { NamedVariable } from "../../../lib/helpers/variables";
import keyBy from "lodash/keyBy";
import { Dictionary } from "@reduxjs/toolkit";
import { totalLength } from "../../../lib/helpers/trimlines";
import l10n from "../../../lib/helpers/l10n";
import { Constant, Font } from "../../../store/features/entities/entitiesTypes";

const speedCodes = [
  {
    id: "S0",
    display: "Speed\u00a00",
  },
  {
    id: "S1",
    display: "Speed\u00a01",
  },
  {
    id: "S2",
    display: "Speed\u00a02",
  },
  {
    id: "S3",
    display: "Speed\u00a03",
  },
  {
    id: "S4",
    display: "Speed\u00a04",
  },
  {
    id: "S5",
    display: "Speed\u00a05",
  },
];

const speedCodeLookup = keyBy(speedCodes, "id");

const DialogueTextareaWrapper = styled.div`
  position: relative;
  display: inline-block;
  width: 100%;

  .MentionsInput {
    font-family: monospace;
  }

  .MentionsInput__control {
    color: ${(props) => props.theme.colors.input.text} !important;
    background: ${(props) => props.theme.colors.input.background};
    border-radius: 4px;
    padding: 5px;
    min-height: 38px;
    line-height: 18px;
  }

  .MentionsInput__highlighter {
    color: ${(props) => props.theme.colors.input.text} !important;
    font-family: monospace;
    font-size: 12px;
    font-stretch: 100%;
    font-style: normal;
    font-variant-caps: normal;
    font-variant-east-asian: normal;
    font-variant-ligatures: normal;
    font-variant-numeric: normal;
    font-weight: 700;
  }

  .MentionsInput__highlighter__substring {
    visibility: visible !important;
  }

  .MentionsInput__input {
    color: transparent;
    border: 1px solid ${(props) => props.theme.colors.input.border};
    font-size: ${(props) => props.theme.typography.fontSize};
    border-radius: 4px;
    box-sizing: border-box;
    width: 100%;
    height: 100%;
    line-height: 18px;
    font-family: monospace;

    :hover {
      background: ${(props) => props.theme.colors.input.hoverBackground};
    }

    :focus {
      border: 1px solid ${(props) => props.theme.colors.highlight};
      background: ${(props) => props.theme.colors.input.activeBackground};
    }
  }

  .MentionsInput__suggestions {
    background-color: transparent !important;
    z-index: 10000 !important;
  }

  .MentionsInput__suggestions__list {
    display: flex;
    flex-direction: column;
    border-radius: 4px;
    width: max-content;
    min-width: 100px;
    user-select: none;
    box-shadow: 0 0 0 1px rgba(150, 150, 150, 0.3),
      0 4px 11px hsla(0, 0%, 0%, 0.1);
    background: ${(props) => props.theme.colors.menu.background};
    color: ${(props) => props.theme.colors.text};
    font-size: ${(props) => props.theme.typography.fontSize};
    font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto,
      Helvetica, Arial, sans-serif, "Apple Color Emoji", "Segoe UI Emoji",
      "Segoe UI Symbol";
    padding: 4px 0;
  }

  .MentionsInput__suggestions__item {
    display: flex;
    align-items: center;
    padding: 5px 10px;
    &:focus {
      background: ${(props) => props.theme.colors.menu.hoverBackground};
      outline: none;
      box-shadow: none;
    }
  }

  .MentionsInput__suggestions__item:hover {
    background-color: ${(props) => props.theme.colors.menu.hoverBackground};
  }

  .MentionsInput__suggestions__item--focused {
    background-color: ${(props) => props.theme.colors.menu.activeBackground};
  }

  .Mentions__TokenVar {
    background: ${(props) => props.theme.colors.token.variable};
    box-shadow: 0 0 0px 1px ${(props) => props.theme.colors.token.variable};
    border-radius: 5px;
    color: ${(props) => props.theme.colors.token.text};
  }

  .Mentions__TokenChar {
    background: ${(props) => props.theme.colors.token.character};
    box-shadow: 0 0 0px 1px ${(props) => props.theme.colors.token.character};
    border-radius: 5px;
    color: ${(props) => props.theme.colors.token.text};
  }

  .Mentions__TokenConstant {
    background: #ce93d8;
    box-shadow: 0 0 0px 1px #ce93d8;
    border-radius: 5px;
    color: ${(props) => props.theme.colors.token.text};
  }

  .Mentions__TokenSpeed,
  .Mentions__TokenFont {
    background: ${(props) => props.theme.colors.token.speed};
    box-shadow: 0 0 0px 1px ${(props) => props.theme.colors.token.speed};
    border-radius: 5px;
    color: ${(props) => props.theme.colors.token.text};
  }
`;

// The fonts whose name matches what is typed after "!F"
const searchFonts = (fonts: Font[]) => (query: string): SuggestionDataItem[] => {
  const upperSearch = query.replace(/^:/, "").toUpperCase();
  return fonts
    .filter((font) => font.name.toUpperCase().indexOf(upperSearch) > -1)
    .map((font) => ({
      id: `F:${font.id}`,
      display: `${l10n("FIELD_FONT")} : ${font.name}`,
    }));
};

const CharacterCount = styled.div`
  position: absolute;
  top: 3px;
  right: 5px;
  opacity: 0.5;
  font-size: 11px;
`;

const searchVariables = (variables: NamedVariable[], wrapper: string) => (
  query: string
): SuggestionDataItem[] => {
  const upperSearch = query.toUpperCase();
  return variables
    .filter(
      (v) =>
        v.code.indexOf(upperSearch) > -1 ||
        v.name.toUpperCase().indexOf(upperSearch) > -1
    )
    .slice(0, 5)
    .map((v) => ({
      id: v.code,
      display: `${wrapper}${v.code}${wrapper} : ${v.name}`,
    }));
};

const escapeRegex = (s: string) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

// The constants whose name matches what is typed after "@"
const searchConstants = (constants: Constant[]) => (
  query: string
): SuggestionDataItem[] => {
  const upperSearch = query.toUpperCase();
  return constants
    .filter((c) => c.name && c.name.toUpperCase().indexOf(upperSearch) > -1)
    .slice(0, 5)
    .map((c) => ({ id: c.name, display: `@${c.name}@ : ${c.value}` }));
};

export interface DialogueTextareaProps {
  id?: string;
  value: string;
  placeholder?: string;
  variables: NamedVariable[];
  fonts?: Font[];
  constants?: Constant[];
  maxlength?: number;
  onChange: (newValue: string) => void;
}

export const DialogueTextarea: FC<DialogueTextareaProps> = ({
  id,
  value,
  onChange,
  variables,
  fonts = [],
  constants = [],
  maxlength,
  placeholder,
}) => {
  const [variablesLookup, setVariablesLookup] = useState<
    Dictionary<NamedVariable>
  >({});

  useEffect(() => {
    setVariablesLookup(keyBy(variables, "code"));
  }, [variables]);

  return (
    <DialogueTextareaWrapper>
      <MentionsInput
        id={id}
        className="MentionsInput"
        value={value}
        placeholder={placeholder}
        allowSuggestionsAboveCursor={true}
        onChange={(e: any) => onChange(e.target.value)}
      >
        <Mention
          className="Mentions__TokenVar"
          trigger={/(\$([A-Za-z0-9]+))$/}
          markup="$__id__$"
          data={searchVariables(variables, "$")}
          regex={/\$([VLT0-9][0-9]*)\$/}
          displayTransform={(variable) =>
            "$" + (variablesLookup[variable]?.name || variable + "$")
          }
        />
        <Mention
          className="Mentions__TokenChar"
          trigger={/(#([A-Za-z0-9]+))$/}
          markup="#__id__#"
          data={searchVariables(variables, "#")}
          regex={/#([VLT0-9][0-9]*)#/}
          displayTransform={(variable) =>
            "#" + (variablesLookup[variable]?.name || variable + "#")
          }
        />
        <Mention
          className="Mentions__TokenConstant"
          trigger={/(@([^@\s]*))$/}
          markup="@__id__@"
          data={searchConstants(constants)}
          regex={
            constants.some((c) => c.name)
              ? new RegExp(
                  "@(" +
                    constants
                      .filter((c) => c.name)
                      .map((c) => escapeRegex(c.name))
                      .join("|") +
                    ")@"
                )
              : /(?!)()/
          }
          displayTransform={(name) => "@" + name + "@"}
        />
        <Mention
          className="Mentions__TokenSpeed"
          trigger="!S"
          data={speedCodes}
          markup="!__id__!"
          regex={/!(S[0-5]+)!/}
          displayTransform={(speedCode) =>
            "!" + (speedCodeLookup[speedCode]?.display || "")
          }
        />
        <Mention
          className="Mentions__TokenFont"
          trigger={/(![Ff](:?[^!\s]*))$/}
          data={searchFonts(fonts)}
          markup="!__id__!"
          regex={/!(F:[^!\s]+)!/}
          displayTransform={(fontCode) => {
            const font = fonts.find((f) => `F:${f.id}` === fontCode);
            return `!${l10n("FIELD_FONT")} ${font ? font.name : "?"}!`;
          }}
        />
      </MentionsInput>
      {maxlength && (
        <CharacterCount>
          {totalLength(value)} / {maxlength}
        </CharacterCount>
      )}
    </DialogueTextareaWrapper>
  );
};
