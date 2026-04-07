import type { ContentPlugin } from "../../lib/types";
import type { ClozeConfig } from "./types";
import { ClozeViewer } from "./Viewer";
import { ClozeEditor } from "./Editor";

export const clozePlugin: ContentPlugin<ClozeConfig> = {
  kind: "content",
  type: "cloze",
  label: "Cloze Text",
  category: "Content",
  defaultConfig: (): ClozeConfig => ({
    text: "",
    distractors: [],
    caption: "",
  }),
  Viewer: ClozeViewer,
  Editor: ClozeEditor,
};
