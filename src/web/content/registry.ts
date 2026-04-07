import type { ContentPlugin } from "../lib/types";
import { richTextPlugin } from "./rich-text";
import { videoPlugin } from "./video";
import { accordionPlugin } from "./accordion";

export const contentRegistry = new Map<string, ContentPlugin>([
  [richTextPlugin.type, richTextPlugin as ContentPlugin],
  [videoPlugin.type, videoPlugin as ContentPlugin],
  [accordionPlugin.type, accordionPlugin as ContentPlugin],
]);

export const allContentPlugins: ContentPlugin[] = Array.from(contentRegistry.values());
