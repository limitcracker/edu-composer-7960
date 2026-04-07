import type { ContentPlugin } from "../../lib/types";
import type { RichTextConfig } from "./types";
import { RichTextViewer } from "./Viewer";
import { RichTextEditor } from "./Editor";

export const richTextPlugin: ContentPlugin<RichTextConfig> = {
  kind: "content",
  type: "rich-text",
  label: "Text Block",
  category: "Content",
  defaultConfig: () => ({ heading: "", body: "" }),
  Viewer: RichTextViewer,
  Editor: RichTextEditor,
};
