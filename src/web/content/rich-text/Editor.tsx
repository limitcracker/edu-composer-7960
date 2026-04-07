import type { EditorProps } from "../../lib/types";
import type { RichTextConfig } from "./types";
import { MarkdownEditor } from "../../lib/markdown";

export function RichTextEditor({ config, onChange }: EditorProps<RichTextConfig>) {
  return (
    <div className="space-y-4">
      <div>
        <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">
          Heading
        </label>
        <input
          type="text"
          className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
          placeholder="Section heading (optional)"
          value={config.heading}
          onChange={(e) => onChange({ ...config, heading: e.target.value })}
        />
      </div>

      <MarkdownEditor
        label="Body"
        value={config.body}
        onChange={(v) => onChange({ ...config, body: v })}
        placeholder={"Write your content here.\n\nSupports **bold**, *italic*, `code`, lists, headings, and more."}
        rows={10}
        hint="Markdown supported — use **bold**, *italic*, `code`, ## headings, - lists, > quotes, etc."
      />
    </div>
  );
}
