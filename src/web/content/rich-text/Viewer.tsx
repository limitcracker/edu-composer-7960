import type { ContentViewerProps } from "../../lib/types";
import type { RichTextConfig } from "./types";
import { MarkdownRenderer } from "../../lib/markdown";

export function RichTextViewer({ config }: ContentViewerProps<RichTextConfig>) {
  return (
    <div className="space-y-3">
      {config.heading && (
        <h2 className="text-2xl font-black text-gray-900 leading-snug">{config.heading}</h2>
      )}
      {config.body?.trim() ? (
        <MarkdownRenderer>{config.body}</MarkdownRenderer>
      ) : (
        <p className="text-base text-gray-400 italic">No content yet.</p>
      )}
    </div>
  );
}
