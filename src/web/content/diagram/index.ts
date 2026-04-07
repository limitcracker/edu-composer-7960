import type { ContentPlugin } from "../../lib/types";
import type { DiagramConfig } from "./types";
import { DiagramViewer } from "./Viewer";
import { DiagramEditor } from "./Editor";

export const diagramPlugin: ContentPlugin<DiagramConfig> = {
  kind: "content",
  type: "diagram",
  label: "Diagram",
  category: "Content",
  defaultConfig: (): DiagramConfig => ({
    code: `flowchart TD
    A[Start] --> B{Decision}
    B -->|Yes| C[Result A]
    B -->|No| D[Result B]`,
    caption: "",
  }),
  Viewer: DiagramViewer,
  Editor: DiagramEditor,
};
