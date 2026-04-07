import type { ContentPlugin } from "../lib/types";
import { richTextPlugin } from "./rich-text";
import { videoPlugin } from "./video";
import { accordionPlugin } from "./accordion";
import { diagramPlugin } from "./diagram";
import { videoGalleryPlugin } from "./video-gallery";
import { clozePlugin } from "./cloze";

export const contentRegistry = new Map<string, ContentPlugin>([
  [richTextPlugin.type, richTextPlugin as ContentPlugin],
  [videoPlugin.type, videoPlugin as ContentPlugin],
  [videoGalleryPlugin.type, videoGalleryPlugin as ContentPlugin],
  [accordionPlugin.type, accordionPlugin as ContentPlugin],
  [diagramPlugin.type, diagramPlugin as ContentPlugin],
  [clozePlugin.type, clozePlugin as ContentPlugin],
]);

export const allContentPlugins: ContentPlugin[] = Array.from(contentRegistry.values());
