import { useMemo } from "react";
import type { EditorProps } from "../../lib/types";
import type { CrosswordConfig, CrosswordWord } from "./types";
import { computeLayout } from "./types";

const MAX_WORDS = 20;

export function CrosswordEditor({ config, onChange }: EditorProps<CrosswordConfig>) {
  const layout = useMemo(() => computeLayout(config.words), [config.words]);

  function updateWord(i: number, patch: Partial<CrosswordWord>) {
    const next = config.words.map((w, idx) => idx === i ? { ...w, ...patch } : w);
    onChange({ ...config, words: next });
  }

  function addWord() {
    if (config.words.length >= MAX_WORDS) return;
    onChange({ ...config, words: [...config.words, { word: "", clue: "" }] });
  }

  function removeWord(i: number) {
    onChange({ ...config, words: config.words.filter((_, idx) => idx !== i) });
  }

  const unplaced = config.words.filter(
    (w) => w.word.trim() && !layout.placed.find((p) => p.word === w.word.toUpperCase().replace(/[^A-Z]/g, ""))
  );

  return (
    <div className="space-y-4">
      {/* Title */}
      <div>
        <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wider mb-1">
          Puzzle title <span className="normal-case font-normal text-gray-400">(optional)</span>
        </label>
        <input
          type="text"
          className="w-full px-3 py-2 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400"
          placeholder="e.g. Python Keywords"
          value={config.title}
          onChange={(e) => onChange({ ...config, title: e.target.value })}
        />
      </div>

      {/* Word list */}
      <div>
        <div className="flex items-center justify-between mb-2">
          <label className="text-xs font-semibold text-gray-500 uppercase tracking-wider">
            Words <span className="normal-case font-normal text-gray-400">({config.words.length}/{MAX_WORDS})</span>
          </label>
          <span className="text-xs text-gray-400">{layout.placed.length} placed</span>
        </div>

        <div className="space-y-2">
          {config.words.map((w, i) => (
            <div key={i} className="flex gap-2 items-start">
              {/* Word */}
              <input
                type="text"
                placeholder="WORD"
                value={w.word}
                onChange={(e) => updateWord(i, { word: e.target.value.toUpperCase().replace(/[^A-Z]/g, "") })}
                className="w-24 px-2 py-1.5 text-sm font-mono uppercase border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400"
                maxLength={15}
              />
              {/* Clue */}
              <input
                type="text"
                placeholder="Clue…"
                value={w.clue}
                onChange={(e) => updateWord(i, { clue: e.target.value })}
                className="flex-1 px-2 py-1.5 text-sm border border-gray-200 rounded-lg focus:outline-none focus:ring-2 focus:ring-indigo-400"
              />
              {/* Remove */}
              <button
                onClick={() => removeWord(i)}
                className="mt-1 text-gray-300 hover:text-red-400 transition-colors text-lg leading-none flex-shrink-0"
              >
                ×
              </button>
            </div>
          ))}
        </div>

        <button
          onClick={addWord}
          disabled={config.words.length >= MAX_WORDS}
          className="mt-3 w-full py-2 text-sm text-indigo-600 border border-dashed border-indigo-300 rounded-lg hover:bg-indigo-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
        >
          + Add word
        </button>
      </div>

      {/* Warnings */}
      {unplaced.length > 0 && (
        <div className="text-xs text-amber-700 bg-amber-50 border border-amber-200 rounded-lg px-3 py-2">
          {unplaced.length} word{unplaced.length !== 1 ? "s" : ""} couldn't be placed:{" "}
          {unplaced.map((w) => w.word).join(", ")}. They need at least one letter in common with the rest.
        </div>
      )}

      {/* Mini preview */}
      {layout.placed.length > 0 && (
        <div className="space-y-1">
          <p className="text-xs font-semibold text-gray-400 uppercase tracking-wider">Layout preview</p>
          <CrosswordMiniPreview layout={layout} />
        </div>
      )}
    </div>
  );
}

// ── Mini grid preview (editor only) ──────────────────────────────────────────

function CrosswordMiniPreview({ layout }: { layout: ReturnType<typeof computeLayout> }) {
  const validCells = useMemo(() => {
    const set = new Set<string>();
    for (const p of layout.placed) {
      const dr = p.direction === "down" ? 1 : 0;
      const dc = p.direction === "across" ? 1 : 0;
      for (let i = 0; i < p.word.length; i++) {
        set.add(`${p.row + dr * i},${p.col + dc * i}`);
      }
    }
    return set;
  }, [layout]);

  const cellNumbers = useMemo(() => {
    const map: Record<string, number> = {};
    for (const p of layout.placed) map[`${p.row},${p.col}`] = p.number;
    return map;
  }, [layout]);

  const CELL = 20;

  return (
    <div className="overflow-x-auto">
      <div
        className="inline-grid bg-gray-300 gap-px border border-gray-300"
        style={{
          gridTemplateColumns: `repeat(${layout.cols}, ${CELL}px)`,
          gridTemplateRows: `repeat(${layout.rows}, ${CELL}px)`,
        }}
      >
        {Array.from({ length: layout.rows }, (_, r) =>
          Array.from({ length: layout.cols }, (_, c) => {
            const key = `${r},${c}`;
            const isActive = validCells.has(key);
            const num = cellNumbers[key];
            return (
              <div
                key={key}
                className={`relative ${isActive ? "bg-white" : "bg-gray-700"}`}
                style={{ width: CELL, height: CELL }}
              >
                {num && (
                  <span className="absolute top-0 left-0 text-[6px] font-bold text-gray-500 leading-none">
                    {num}
                  </span>
                )}
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
