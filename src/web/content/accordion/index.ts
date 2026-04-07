import type { ContentPlugin } from "../../lib/types";
import type { AccordionConfig } from "./types";
import { AccordionViewer } from "./Viewer";
import { AccordionEditor } from "./Editor";

export const accordionPlugin: ContentPlugin<AccordionConfig> = {
  kind: "content",
  type: "accordion",
  label: "Accordion",
  category: "Content",
  defaultConfig: () => ({
    heading: "",
    items: [
      { title: "", body: "" },
      { title: "", body: "" },
    ],
    allowMultiple: false,
  }),
  Viewer: AccordionViewer,
  Editor: AccordionEditor,
};
