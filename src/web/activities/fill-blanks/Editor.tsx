import { useState } from "react";
import type { EditorProps } from "../../lib/types";
import type { FillBlanksConfig } from "./types";
import { parseSegments, countBlanks } from "./types";
import { MarkdownRenderer } from "../../lib/markdown";

export function FillBlanksEditor({ config, onChange }: EditorProps<FillBlanksConfig>) {
  const [preview, setPreview] = useState(false);
  const blankCount = countBlanks(config.text);

  function insertBlank() {
    // append {{answer}} at cursor — since we can't easily get textarea cursor,
    // just append to end as a helper
    onChange({ ...config, text: config.text + "{{answer}}" });
  }

  return (
    <div className="space-y-4">
      {/* Instructions */}
      <div className="flex items-start gap-2 px-3 py-2.5 bg-blue-50 border border-blue-100 rounded-lg">
        <svg className="w-4 h-4 text-blue-500 mt-0.5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
        </svg>
        <p className="text-xs text-blue-700 leading-relaxed">
          Type your sentence and wrap each answer in <code className="font-mono bg-blue-100 px-1 rounded">{"{{answer}}"}</code>.
          Example: <code className="font-mono bg-blue-100 px-1 rounded">{"The capital of France is {{Paris}}."}</code>
          Markdown works outside blanks.
        </p>
      </div>

      {/* Textarea with tab bar */}
      <div className="space-y-1.5">
        <div className="flex items-center justify-between">
          <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
            Text
            {blankCount > 0 && (
              <span className="ml-2 normal-case font-normal text-gray-400">
                {blankCount} blank{blankCount !== 1 ? "s" : ""}
              </span>
            )}
          </label>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={insertBlank}
              className="px-2 py-1 text-xs font-semibold text-blue-600 bg-blue-50 hover:bg-blue-100 border border-blue-200 rounded-md transition-colors"
            >
              + Insert blank
            </button>
            <div className="flex items-center gap-0 bg-gray-100 rounded-lg p-0.5">
              <button type="button" onClick={() => setPreview(false)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all ${!preview ? "bg-white text-gray-800 shadow-sm" : "text-gray-400 hover:text-gray-600"}`}>
                Write
              </button>
              <button type="button" onClick={() => setPreview(true)}
                className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all ${preview ? "bg-white text-gray-800 shadow-sm" : "text-gray-400 hover:text-gray-600"}`}>
                Preview
              </button>
            </div>
          </div>
        </div>

        {!preview ? (
          <textarea
            rows={6}
            className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 resize-y font-mono"
            placeholder={"The _____ is the powerhouse of the cell.\n\nBecomes:\n\nThe {{mitochondria}} is the powerhouse of the cell."}
            value={config.text}
            onChange={(e) => onChange({ ...config, text: e.target.value })}
          />
        ) : (
          <div className="min-h-[120px] px-3 py-2.5 border border-gray-200 rounded-lg bg-gray-50">
            {config.text.trim() ? (
              <EditorPreview text={config.text} />
            ) : (
              <p className="text-sm text-gray-400 italic">Nothing to preview yet.</p>
            )}
          </div>
        )}
        <p className="text-xs text-gray-400">Use {"{{answer}}"} to mark each blank. Answers are case-insensitive by default.</p>
      </div>

      {/* Case sensitivity toggle */}
      <div className="flex items-center justify-between py-3 px-4 bg-gray-50 rounded-lg border border-gray-200">
        <div>
          <p className="text-sm font-medium text-gray-700">Case-sensitive answers</p>
          <p className="text-xs text-gray-400 mt-0.5">When on, "Paris" ≠ "paris"</p>
        </div>
        <button
          onClick={() => onChange({ ...config, caseSensitive: !config.caseSensitive })}
          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${config.caseSensitive ? "bg-blue-500" : "bg-gray-300"}`}
        >
          <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${config.caseSensitive ? "translate-x-6" : "translate-x-1"}`} />
        </button>
      </div>
    </div>
  );
}

/** Preview: render text with blank placeholders shown as input-like boxes */
function EditorPreview({ text }: { text: string }) {
  const segments = parseSegments(text);

  // Build rendered output: markdown for text segments, pill for blanks
  return (
    <div className="text-sm text-gray-700 leading-relaxed">
      {segments.map((seg, i) => {
        if (seg.kind === "blank") {
          return (
            <span key={i} className="inline-flex items-center mx-0.5">
              <span className="inline-block px-2 py-0.5 bg-blue-100 text-blue-800 border border-blue-300 border-dashed rounded font-mono text-xs font-semibold min-w-[48px] text-center">
                {seg.answer || "blank"}
              </span>
            </span>
          );
        }
        // Render text segment as inline markdown
        return <InlineMarkdown key={i} text={seg.value} />;
      })}
    </div>
  );
}

/** Renders a markdown string inline (strips outer <p> wrapping for flow) */
function InlineMarkdown({ text }: { text: string }) {
  return (
    <MarkdownRenderer className="inline [&>p]:inline [&>p]:m-0">
      {text}
    </MarkdownRenderer>
  );
}
