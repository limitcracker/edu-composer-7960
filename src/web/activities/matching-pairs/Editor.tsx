import type { EditorProps } from "../../lib/types";
import type { MatchingPairsConfig, Pair } from "./types";

const MIN_PAIRS = 2;
const MAX_PAIRS = 8;

export function MatchingPairsEditor({ config, onChange }: EditorProps<MatchingPairsConfig>) {
  function updatePair(i: number, side: keyof Pair, value: string) {
    const next = config.pairs.map((p, idx) => idx === i ? { ...p, [side]: value } : p);
    onChange({ ...config, pairs: next });
  }

  function addPair() {
    if (config.pairs.length >= MAX_PAIRS) return;
    onChange({ ...config, pairs: [...config.pairs, { left: "", right: "" }] });
  }

  function removePair(i: number) {
    if (config.pairs.length <= MIN_PAIRS) return;
    onChange({ ...config, pairs: config.pairs.filter((_, idx) => idx !== i) });
  }

  return (
    <div className="space-y-4">
      {/* Optional prompt */}
      <div>
        <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1.5">
          Instruction <span className="normal-case font-normal text-gray-400">(optional)</span>
        </label>
        <input
          type="text"
          className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
          placeholder="e.g. Match each concept to its definition."
          value={config.prompt}
          onChange={(e) => onChange({ ...config, prompt: e.target.value })}
        />
      </div>

      {/* Pairs */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
            Pairs <span className="normal-case font-normal text-gray-400">({config.pairs.length}/{MAX_PAIRS})</span>
          </label>
          {/* Column headers */}
        </div>

        {/* Header row */}
        <div className="grid grid-cols-[1fr_1fr_28px] gap-2 mb-1 px-1">
          <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Left (term)</span>
          <span className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Right (match)</span>
          <span />
        </div>

        <div className="space-y-2">
          {config.pairs.map((pair, i) => (
            <div key={i} className="grid grid-cols-[1fr_1fr_28px] gap-2 items-center group">
              <input
                type="text"
                className="px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                placeholder={`Term ${i + 1}`}
                value={pair.left}
                onChange={(e) => updatePair(i, "left", e.target.value)}
              />
              <input
                type="text"
                className="px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 bg-white"
                placeholder={`Match ${i + 1}`}
                value={pair.right}
                onChange={(e) => updatePair(i, "right", e.target.value)}
              />
              <button
                onClick={() => removePair(i)}
                disabled={config.pairs.length <= MIN_PAIRS}
                className="w-7 h-7 flex items-center justify-center rounded-lg text-gray-300 hover:text-red-400 hover:bg-red-50 disabled:opacity-30 disabled:cursor-not-allowed transition-colors"
                title="Remove pair"
              >
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
          ))}
        </div>

        {config.pairs.length < MAX_PAIRS && (
          <button
            onClick={addPair}
            className="mt-3 w-full py-2 border-2 border-dashed border-gray-200 hover:border-blue-300 hover:bg-blue-50 text-sm text-gray-400 hover:text-blue-600 rounded-lg transition-colors font-medium"
          >
            + Add pair
          </button>
        )}
      </div>
    </div>
  );
}
