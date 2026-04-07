import type { EditorProps } from "../../lib/types";
import type { OrderConfig } from "./types";

const MIN = 2;
const MAX = 12;

export function OrderEditor({ config, onChange }: EditorProps<OrderConfig>) {
  function updateItem(i: number, val: string) {
    const next = config.items.map((item, idx) => idx === i ? val : item);
    onChange({ ...config, items: next });
  }

  function addItem() {
    if (config.items.length >= MAX) return;
    onChange({ ...config, items: [...config.items, ""] });
  }

  function removeItem(i: number) {
    if (config.items.length <= MIN) return;
    onChange({ ...config, items: config.items.filter((_, idx) => idx !== i) });
  }

  function moveItem(i: number, dir: -1 | 1) {
    const j = i + dir;
    if (j < 0 || j >= config.items.length) return;
    const next = [...config.items];
    [next[i], next[j]] = [next[j], next[i]];
    onChange({ ...config, items: next });
  }

  return (
    <div className="space-y-4">
      {/* Prompt */}
      <div>
        <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">
          Instruction <span className="normal-case font-normal text-gray-400">(optional)</span>
        </label>
        <input
          type="text"
          className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400"
          placeholder="e.g. Order the steps to compile a program."
          value={config.prompt}
          onChange={(e) => onChange({ ...config, prompt: e.target.value })}
        />
      </div>

      {/* Items — listed in correct order */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
            Items in correct order{" "}
            <span className="normal-case font-normal text-gray-400">
              ({config.items.length}/{MAX})
            </span>
          </label>
        </div>

        <div className="space-y-2">
          {config.items.map((item, i) => (
            <div key={i} className="flex items-center gap-2">
              {/* Position badge */}
              <span className="flex-shrink-0 w-6 h-6 rounded-full bg-gray-100 text-gray-500 text-xs font-bold flex items-center justify-center">
                {i + 1}
              </span>

              {/* Text */}
              <input
                type="text"
                placeholder={`Item ${i + 1}…`}
                value={item}
                onChange={(e) => updateItem(i, e.target.value)}
                className="flex-1 px-2 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400"
              />

              {/* Move up/down */}
              <span className="flex flex-col gap-0.5">
                <button
                  onClick={() => moveItem(i, -1)}
                  disabled={i === 0}
                  className="text-gray-300 hover:text-gray-600 disabled:opacity-20 text-xs leading-none"
                >▲</button>
                <button
                  onClick={() => moveItem(i, 1)}
                  disabled={i === config.items.length - 1}
                  className="text-gray-300 hover:text-gray-600 disabled:opacity-20 text-xs leading-none"
                >▼</button>
              </span>

              {/* Remove */}
              <button
                onClick={() => removeItem(i)}
                disabled={config.items.length <= MIN}
                className="text-gray-300 hover:text-red-400 disabled:opacity-20 text-lg leading-none transition-colors"
              >×</button>
            </div>
          ))}
        </div>

        <button
          onClick={addItem}
          disabled={config.items.length >= MAX}
          className="mt-3 w-full py-2 text-sm text-indigo-600 border border-dashed border-indigo-300 rounded-lg hover:bg-indigo-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          + Add item
        </button>
      </div>

      <p className="text-xs text-gray-400">
        Enter items in the <span className="font-semibold">correct</span> order — students will see them shuffled.
      </p>
    </div>
  );
}
