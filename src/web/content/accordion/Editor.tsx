import type { EditorProps } from "../../lib/types";
import type { AccordionConfig, AccordionItem } from "./types";
import { MarkdownEditor } from "../../lib/markdown";

const MIN = 1;
const MAX = 12;

export function AccordionEditor({ config, onChange }: EditorProps<AccordionConfig>) {
  function updateItem(i: number, patch: Partial<AccordionItem>) {
    const next = config.items.map((item, idx) => idx === i ? { ...item, ...patch } : item);
    onChange({ ...config, items: next });
  }

  function addItem() {
    if (config.items.length >= MAX) return;
    onChange({ ...config, items: [...config.items, { title: "", body: "" }] });
  }

  function removeItem(i: number) {
    if (config.items.length <= MIN) return;
    onChange({ ...config, items: config.items.filter((_, idx) => idx !== i) });
  }

  function moveItem(i: number, dir: -1 | 1) {
    const items = [...config.items];
    const j = i + dir;
    if (j < 0 || j >= items.length) return;
    [items[i], items[j]] = [items[j], items[i]];
    onChange({ ...config, items });
  }

  return (
    <div className="space-y-4">
      {/* Optional heading */}
      <div>
        <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">
          Section heading <span className="normal-case font-normal text-gray-400">(optional)</span>
        </label>
        <input
          type="text"
          className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
          placeholder="e.g. Key Concepts"
          value={config.heading}
          onChange={(e) => onChange({ ...config, heading: e.target.value })}
        />
      </div>

      {/* Items */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
            Items <span className="normal-case font-normal text-gray-400">({config.items.length}/{MAX})</span>
          </label>
        </div>

        <div className="space-y-3">
          {config.items.map((item, i) => (
            <div key={i} className="border border-gray-200 rounded-xl overflow-hidden">
              {/* Item header bar */}
              <div className="flex items-center gap-2 px-3 py-2 bg-gray-50 border-b border-gray-200">
                <span className="text-xs font-bold text-gray-400 flex-shrink-0 w-5 text-center">{i + 1}</span>
                <input
                  type="text"
                  className="flex-1 px-2 py-1 text-sm font-semibold bg-white border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-purple-500"
                  placeholder="Panel title…"
                  value={item.title}
                  onChange={(e) => updateItem(i, { title: e.target.value })}
                />
                {/* Move up/down */}
                <button
                  onClick={() => moveItem(i, -1)}
                  disabled={i === 0}
                  className="p-1 rounded text-gray-300 hover:text-gray-600 disabled:opacity-20 transition-colors"
                  title="Move up"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 15l7-7 7 7" />
                  </svg>
                </button>
                <button
                  onClick={() => moveItem(i, 1)}
                  disabled={i === config.items.length - 1}
                  className="p-1 rounded text-gray-300 hover:text-gray-600 disabled:opacity-20 transition-colors"
                  title="Move down"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M19 9l-7 7-7-7" />
                  </svg>
                </button>
                <button
                  onClick={() => removeItem(i)}
                  disabled={config.items.length <= MIN}
                  className="p-1 rounded text-gray-300 hover:text-red-400 disabled:opacity-20 transition-colors"
                  title="Remove"
                >
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                </button>
              </div>

              {/* Body */}
              <div className="p-3">
                <MarkdownEditor
                  value={item.body}
                  onChange={(v) => updateItem(i, { body: v })}
                  placeholder="Panel content — markdown supported…"
                  rows={4}
                />
              </div>
            </div>
          ))}
        </div>

        {config.items.length < MAX && (
          <button
            onClick={addItem}
            className="mt-3 w-full py-2 border-2 border-dashed border-gray-200 hover:border-purple-300 hover:bg-purple-50 text-sm text-gray-400 hover:text-purple-600 rounded-lg transition-colors font-medium"
          >
            + Add panel
          </button>
        )}
      </div>

      {/* Allow multiple toggle */}
      <div className="flex items-center justify-between py-3 px-4 bg-gray-50 rounded-lg border border-gray-200">
        <div>
          <p className="text-sm font-medium text-gray-700">Allow multiple open</p>
          <p className="text-xs text-gray-400 mt-0.5">Students can expand more than one panel at a time</p>
        </div>
        <button
          onClick={() => onChange({ ...config, allowMultiple: !config.allowMultiple })}
          className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${config.allowMultiple ? "bg-purple-500" : "bg-gray-300"}`}
        >
          <span className={`inline-block h-4 w-4 transform rounded-full bg-white shadow-sm transition-transform ${config.allowMultiple ? "translate-x-6" : "translate-x-1"}`} />
        </button>
      </div>
    </div>
  );
}
