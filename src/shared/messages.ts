import type { Config } from "./config";

export type ColorVariableInfo =
  | {
      source: "local";
      id: string;
      name: string;
      hex: string;
    }
  | {
      source: "library";
      key: string;
      name: string;
      libraryName: string;
    };

export type UiToCodeMessage =
  | { type: "ui-ready" }
  | { type: "save"; config: Config }
  | { type: "reset" }
  | { type: "cancel" };

export type CodeToUiMessage = {
  type: "init";
  config: Config;
  colorVariables: ColorVariableInfo[];
};
