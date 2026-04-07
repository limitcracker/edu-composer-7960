import type { ContentPlugin } from "../../lib/types";
import type { VideoConfig } from "./types";
import { VideoViewer } from "./Viewer";
import { VideoEditor } from "./Editor";

export const videoPlugin: ContentPlugin<VideoConfig> = {
  kind: "content",
  type: "video",
  label: "Video",
  category: "Content",
  defaultConfig: () => ({ url: "", caption: "" }),
  Viewer: VideoViewer,
  Editor: VideoEditor,
};
