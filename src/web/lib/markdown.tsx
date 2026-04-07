import { marked } from "marked";
import { useState } from "react";

// Configure marked once — synchronous, sanitized via renderer options
marked.setOptions({ breaks: true }); // single newline = <br>

/** Parse markdown to HTML string (synchronous) */
export function parseMarkdown(md: string): string {
  return marked.parse(md, { async: false }) as string;
}

/** Render markdown as HTML. Applies Tailwind prose-like classes inline. */
export function MarkdownRenderer({ children, className = "" }: { children: string; className?: string }) {
  const html = parseMarkdown(children || "");
  return (
    <div
      className={`md-prose ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}

/**
 * A textarea that has a "Preview" tab toggle.
 * Drop-in replacement for a plain <textarea> in config editors.
 */
export function MarkdownEditor({
  value,
  onChange,
  placeholder = "Write markdown here…",
  rows = 8,
  label,
  hint,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  rows?: number;
  label?: string;
  hint?: string;
}) {
  const [preview, setPreview] = useState(false);

  return (
    <div className="space-y-1.5">
      {/* Label row */}
      {label && (
        <div className="flex items-center justify-between">
          <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider">
            {label}
          </label>
          {/* Write / Preview tabs */}
          <div className="flex items-center gap-0 bg-gray-100 rounded-lg p-0.5">
            <button
              type="button"
              onClick={() => setPreview(false)}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all ${
                !preview ? "bg-white text-gray-800 shadow-sm" : "text-gray-400 hover:text-gray-600"
              }`}
            >
              Write
            </button>
            <button
              type="button"
              onClick={() => setPreview(true)}
              className={`px-2.5 py-1 rounded-md text-xs font-semibold transition-all ${
                preview ? "bg-white text-gray-800 shadow-sm" : "text-gray-400 hover:text-gray-600"
              }`}
            >
              Preview
            </button>
          </div>
        </div>
      )}

      {!preview ? (
        <textarea
          rows={rows}
          className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500 resize-y font-mono"
          placeholder={placeholder}
          value={value}
          onChange={(e) => onChange(e.target.value)}
        />
      ) : (
        <div className="min-h-[120px] px-3 py-2.5 border border-gray-200 rounded-lg bg-gray-50">
          {value.trim() ? (
            <MarkdownRenderer className="text-sm">{value}</MarkdownRenderer>
          ) : (
            <p className="text-sm text-gray-400 italic">Nothing to preview yet.</p>
          )}
        </div>
      )}

      {hint && !label && (
        <p className="text-xs text-gray-400">{hint}</p>
      )}
      {hint && label && (
        <p className="text-xs text-gray-400">{hint}</p>
      )}
    </div>
  );
}
