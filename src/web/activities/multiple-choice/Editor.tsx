import type { EditorProps } from "../../lib/types";
import type { MultipleChoiceConfig } from "./types";
import { MarkdownEditor } from "../../lib/markdown";

export function Editor({ config, onChange }: EditorProps<MultipleChoiceConfig>) {
  const update = (partial: Partial<MultipleChoiceConfig>) => onChange({ ...config, ...partial });

  return (
    <div className="space-y-5">
      {/* Question — markdown supported */}
      <MarkdownEditor
        label="Question"
        value={config.question}
        onChange={(v) => update({ question: v })}
        placeholder="Enter your question here… **bold**, `code`, *italic* supported"
        rows={3}
        hint="Markdown supported — use **bold**, `code`, *italic*, etc."
      />

      {/* Options */}
      <div>
        <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">
          Answer Options
        </label>
        <div className="space-y-2">
          {config.options.map((opt, i) => (
            <div key={i} className="flex items-center gap-2">
              <div
                onClick={() => update({ correctIndex: i })}
                className={`w-4 h-4 rounded-full border-2 flex-shrink-0 flex items-center justify-center transition-all cursor-pointer ${
                  config.correctIndex === i
                    ? "border-green-500 bg-green-500"
                    : "border-gray-300 hover:border-green-400"
                }`}
              >
                {config.correctIndex === i && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
              </div>
              <input
                type="text"
                className="flex-1 px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent bg-white"
                placeholder={`Option ${i + 1}`}
                value={opt}
                onChange={(e) => {
                  const newOpts = [...config.options];
                  newOpts[i] = e.target.value;
                  update({ options: newOpts });
                }}
              />
              {config.correctIndex === i && (
                <span className="text-xs text-green-600 font-semibold whitespace-nowrap">✓ Correct</span>
              )}
            </div>
          ))}
        </div>
        <p className="mt-1.5 text-xs text-gray-400">Click the circle to mark the correct answer.</p>
      </div>

      {/* Shuffle */}
      <div className="flex items-center justify-between py-3 px-4 bg-gray-50 rounded-lg border border-gray-200">
        <div>
          <p className="text-sm font-medium text-gray-700">Shuffle options</p>
          <p className="text-xs text-gray-400 mt-0.5">Randomize order for each student</p>
        </div>
        <button
          onClick={() => update({ shuffle: !config.shuffle })}
          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${
            config.shuffle ? "bg-blue-500" : "bg-gray-300"
          }`}
        >
          <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${
            config.shuffle ? "translate-x-6" : "translate-x-1"
          }`} />
        </button>
      </div>
    </div>
  );
}
