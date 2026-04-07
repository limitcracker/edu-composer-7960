import { useState, useRef } from "react";
import type { EditorProps } from "../../lib/types";
import type { ClozeConfig } from "./types";
import { ClozeViewer } from "./Viewer";
import { countBlanks } from "../../activities/fill-blanks/types";

type Tab = "write" | "preview";

const PLACEHOLDER_TEXT = `The capital of France is {{Paris}} and the Eiffel Tower was completed in {{1889}}.\n\nWater boils at {{100}}°C at sea level and freezes at {{0}}°C.`;

export function ClozeEditor({ config, onChange }: EditorProps<ClozeConfig>) {
  const [tab, setTab] = useState<Tab>("write");
  const [newDistractor, setNewDistractor] = useState("");
  const taRef = useRef<HTMLTextAreaElement>(null);

  const blankCount = countBlanks(config.text);
  const distractors = config.distractors ?? [];

  function insertBlank() {
    const ta = taRef.current;
    if (!ta) return;
    const start = ta.selectionStart;
    const end = ta.selectionEnd;
    const selected = config.text.slice(start, end);
    const blank = selected ? `{{${selected}}}` : "{{answer}}";
    const next = config.text.slice(0, start) + blank + config.text.slice(end);
    onChange({ ...config, text: next });
    requestAnimationFrame(() => {
      ta.focus();
      const pos = start + blank.length;
      ta.setSelectionRange(pos, pos);
    });
  }

  function addDistractor() {
    const val = newDistractor.trim();
    if (!val || distractors.includes(val)) return;
    onChange({ ...config, distractors: [...distractors, val] });
    setNewDistractor("");
  }

  function removeDistractor(i: number) {
    onChange({ ...config, distractors: distractors.filter((_, idx) => idx !== i) });
  }

  return (
    <div className="space-y-4">
      {/* Tabs */}
      <div className="flex gap-1 border-b border-gray-200 dark:border-gray-700">
        {(["write", "preview"] as Tab[]).map((t) => (
          <button
            key={t}
            onClick={() => setTab(t)}
            className={`px-4 py-2 text-sm font-medium capitalize transition-colors rounded-t ${
              tab === t
                ? "border-b-2 border-indigo-500 text-indigo-600 dark:text-indigo-400"
                : "text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-200"
            }`}
          >
            {t}
          </button>
        ))}
      </div>

      {tab === "write" ? (
        <div className="space-y-4">
          {/* Toolbar */}
          <div className="flex items-center gap-2">
            <button
              onClick={insertBlank}
              className="px-3 py-1.5 text-xs font-medium rounded border border-indigo-300 dark:border-indigo-600 text-indigo-700 dark:text-indigo-300 bg-indigo-50 dark:bg-indigo-900/30 hover:bg-indigo-100 dark:hover:bg-indigo-900/60 transition-colors"
            >
              + Insert blank
            </button>
            <span className="text-xs text-gray-400 dark:text-gray-500">
              or type <code className="bg-gray-100 dark:bg-gray-800 px-1 rounded">{"{{answer}}"}</code>
            </span>
            {blankCount > 0 && (
              <span className="ml-auto text-xs text-gray-500 dark:text-gray-400">
                {blankCount} blank{blankCount !== 1 ? "s" : ""}
              </span>
            )}
          </div>

          {/* Textarea */}
          <textarea
            ref={taRef}
            className="w-full min-h-[160px] p-3 rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-200 text-sm font-mono resize-y focus:outline-none focus:ring-2 focus:ring-indigo-400"
            placeholder={PLACEHOLDER_TEXT}
            value={config.text}
            onChange={(e) => onChange({ ...config, text: e.target.value })}
          />

          {/* Distractors */}
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <p className="text-xs font-medium text-gray-600 dark:text-gray-400 uppercase tracking-wide">
                Extra distractors
              </p>
              <p className="text-xs text-gray-400 dark:text-gray-500">
                Added to every blank's dropdown
              </p>
            </div>

            {/* Existing distractors */}
            {distractors.length > 0 && (
              <div className="flex flex-wrap gap-2">
                {distractors.map((d, i) => (
                  <span
                    key={i}
                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium bg-amber-50 dark:bg-amber-900/20 text-amber-800 dark:text-amber-300 border border-amber-200 dark:border-amber-700"
                  >
                    {d}
                    <button
                      onClick={() => removeDistractor(i)}
                      className="text-amber-400 hover:text-amber-700 dark:hover:text-amber-200 leading-none"
                    >
                      ×
                    </button>
                  </span>
                ))}
              </div>
            )}

            {/* Add new distractor */}
            <div className="flex gap-2">
              <input
                type="text"
                placeholder="e.g. Berlin, 42, while…"
                value={newDistractor}
                onChange={(e) => setNewDistractor(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && addDistractor()}
                className="flex-1 px-3 py-2 rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm text-gray-800 dark:text-gray-200 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-400"
              />
              <button
                onClick={addDistractor}
                disabled={!newDistractor.trim()}
                className="px-3 py-2 text-xs font-medium rounded border border-gray-300 dark:border-gray-600 text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
              >
                Add
              </button>
            </div>
          </div>

          {/* Caption */}
          <input
            type="text"
            placeholder="Caption (optional)"
            value={config.caption}
            onChange={(e) => onChange({ ...config, caption: e.target.value })}
            className="w-full px-3 py-2 rounded border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-800 text-sm text-gray-800 dark:text-gray-200 placeholder-gray-400 focus:outline-none focus:ring-2 focus:ring-indigo-400"
          />
        </div>
      ) : (
        <div className="rounded border border-gray-200 dark:border-gray-700 p-4 bg-white dark:bg-gray-900 min-h-[120px]">
          {config.text.trim() ? (
            <ClozeViewer config={config} />
          ) : (
            <p className="text-sm text-gray-400 dark:text-gray-500 italic">
              Nothing to preview yet — add some text with blanks.
            </p>
          )}
        </div>
      )}
    </div>
  );
}
