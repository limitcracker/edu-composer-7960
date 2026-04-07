import type { ContentPlugin } from "../../lib/types";
import type { VideoGalleryConfig } from "./types";
import { VideoGalleryViewer } from "./Viewer";
import { VideoGalleryEditor } from "./Editor";

export const videoGalleryPlugin: ContentPlugin<VideoGalleryConfig> = {
  kind: "content",
  type: "video-gallery",
  label: "Video Gallery",
  category: "Content",
  defaultConfig: (): VideoGalleryConfig => ({
    heading: "",
    columns: 2,
    videos: [
      { url: "", title: "" },
      { url: "", title: "" },
    ],
  }),
  Viewer: VideoGalleryViewer,
  Editor: VideoGalleryEditor,
};
