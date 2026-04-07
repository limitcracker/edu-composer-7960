import { useMemo, useRef, useCallback } from "react";
import type { PlayerProps } from "../../lib/types";
import type { CrosswordConfig, CrosswordState } from "./types";
import { computeLayout, scoreCrossword } from "./types";

export function CrosswordPlayer({
  config,
  state,
  onChange,
  submitted,
}: PlayerProps<CrosswordConfig, CrosswordState>) {
  const layout = useMemo(() => computeLayout(config.words), [config.words]);
  const cells = state.cells ?? {};
  const inputRefs = useRef<Record<string, HTMLInputElement | null>>({});

  // Build a set of valid cell keys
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

  // Cell number map
  const cellNumbers = useMemo(() => {
    const map: Record<string, number> = {};
    for (const p of layout.placed) {
      map[`${p.row},${p.col}`] = p.number;
    }
    return map;
  }, [layout]);

  // Word correctness map (post-submit)
  const wordCorrectness = useMemo(() => {
    if (!submitted) return {};
    const map: Record<string, boolean> = {};
    for (const p of layout.placed) {
      const dr = p.direction === "down" ? 1 : 0;
      const dc = p.direction === "across" ? 1 : 0;
      let ok = true;
      for (let i = 0; i < p.word.length; i++) {
        const key = `${p.row + dr * i},${p.col + dc * i}`;
        if ((cells[key] ?? "").toUpperCase() !== p.word[i]) { ok = false; break; }
      }
      // Mark every cell of this word
      for (let i = 0; i < p.word.length; i++) {
        const key = `${p.row + dr * i},${p.col + dc * i}`;
        map[key] = ok; // may be overwritten to false by another word sharing the cell
      }
    }
    return map;
  }, [submitted, cells, layout]);

  const setCell = useCallback((key: string, val: string) => {
    const letter = val.replace(/[^a-zA-Z]/g, "").slice(-1).toUpperCase();
    onChange({ ...state, cells: { ...cells, [key]: letter } });
  }, [state, cells, onChange]);

  function focusNext(key: string, dir: "across" | "down" | null) {
    // Try to advance along current word direction
    if (!dir) return;
    const [r, c] = key.split(",").map(Number);
    const nr = r + (dir === "down" ? 1 : 0);
    const nc = c + (dir === "across" ? 1 : 0);
    const nk = `${nr},${nc}`;
    if (validCells.has(nk)) inputRefs.current[nk]?.focus();
  }

  function focusPrev(key: string, dir: "across" | "down" | null) {
    if (!dir) return;
    const [r, c] = key.split(",").map(Number);
    const nr = r - (dir === "down" ? 1 : 0);
    const nc = c - (dir === "across" ? 1 : 0);
    const nk = `${nr},${nc}`;
    if (validCells.has(nk)) inputRefs.current[nk]?.focus();
  }

  // Determine which word a cell primarily belongs to for navigation
  const cellDirection = useMemo(() => {
    const map: Record<string, "across" | "down"> = {};
    for (const p of layout.placed) {
      const dr = p.direction === "down" ? 1 : 0;
      const dc = p.direction === "across" ? 1 : 0;
      for (let i = 0; i < p.word.length; i++) {
        const key = `${p.row + dr * i},${p.col + dc * i}`;
        // Prefer across for shared cells (can be overridden)
        if (!map[key] || p.direction === "across") map[key] = p.direction;
      }
    }
    return map;
  }, [layout]);

  const { correct, total } = submitted ? scoreCrossword(layout, cells) : { correct: 0, total: 0 };

  if (layout.placed.length === 0) {
    return (
      <p className="text-sm text-gray-400 italic">No words placed yet — add words in the editor.</p>
    );
  }

  const CELL = 36; // px per cell

  return (
    <div className="space-y-6">
      {config.title && (
        <h2 className="text-lg font-bold text-gray-900">{config.title}</h2>
      )}

      {/* Grid */}
      <div className="overflow-x-auto">
        <div
          className="relative inline-grid bg-gray-200 gap-px border border-gray-300"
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
              const val = cells[key] ?? "";
              const dir = cellDirection[key] ?? "across";

              if (!isActive) {
                return (
                  <div
                    key={key}
                    className="bg-gray-800"
                    style={{ width: CELL, height: CELL }}
                  />
                );
              }

              const correctness = submitted ? wordCorrectness[key] : null;

              return (
                <div
                  key={key}
                  className={`relative flex items-center justify-center ${
                    submitted
                      ? correctness
                        ? "bg-green-100"
                        : "bg-red-100"
                      : "bg-white"
                  }`}
                  style={{ width: CELL, height: CELL }}
                >
                  {num && (
                    <span className="absolute top-0.5 left-0.5 text-[9px] font-bold text-gray-500 leading-none select-none">
                      {num}
                    </span>
                  )}
                  <input
                    ref={(el) => { inputRefs.current[key] = el; }}
                    type="text"
                    maxLength={1}
                    disabled={submitted}
                    value={val}
                    onChange={(e) => {
                      setCell(key, e.target.value);
                      if (e.target.value) focusNext(key, dir);
                    }}
                    onKeyDown={(e) => {
                      if (e.key === "Backspace" && !val) {
                        focusPrev(key, dir);
                      }
                      if (e.key === "ArrowRight") focusNext(key, "across");
                      if (e.key === "ArrowLeft") focusPrev(key, "across");
                      if (e.key === "ArrowDown") focusNext(key, "down");
                      if (e.key === "ArrowUp") focusPrev(key, "down");
                    }}
                    className={`w-full h-full text-center text-sm font-bold uppercase bg-transparent outline-none caret-transparent cursor-pointer select-none ${
                      submitted
                        ? correctness
                          ? "text-green-700"
                          : "text-red-600"
                        : "text-gray-900 focus:bg-indigo-50"
                    }`}
                    autoComplete="off"
                    spellCheck={false}
                  />
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Post-submit banner */}
      {submitted && (
        <div className={`px-4 py-3 rounded-xl border text-sm font-semibold ${
          correct === total
            ? "bg-green-50 border-green-200 text-green-800"
            : "bg-amber-50 border-amber-200 text-amber-800"
        }`}>
          {correct === total
            ? `✓ Perfect — all ${total} word${total !== 1 ? "s" : ""} correct!`
            : `${correct} of ${total} word${total !== 1 ? "s" : ""} correct`}
        </div>
      )}

      {/* Clues */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-6">
        {(["across", "down"] as const).map((dir) => {
          const clues = layout.placed.filter((p) => p.direction === dir);
          if (clues.length === 0) return null;
          return (
            <div key={dir}>
              <h3 className="text-xs font-bold uppercase tracking-widest text-gray-400 mb-2">
                {dir === "across" ? "Across" : "Down"}
              </h3>
              <ol className="space-y-1">
                {clues.map((p) => {
                  // Check word correctness
                  const dr = p.direction === "down" ? 1 : 0;
                  const dc = p.direction === "across" ? 1 : 0;
                  let ok: boolean | null = null;
                  if (submitted) {
                    ok = true;
                    for (let i = 0; i < p.word.length; i++) {
                      const k = `${p.row + dr * i},${p.col + dc * i}`;
                      if ((cells[k] ?? "").toUpperCase() !== p.word[i]) { ok = false; break; }
                    }
                  }
                  return (
                    <li
                      key={`${p.number}-${dir}`}
                      className="flex gap-2 text-sm"
                      onClick={() => inputRefs.current[`${p.row},${p.col}`]?.focus()}
                    >
                      <span className="font-bold text-gray-500 w-5 flex-shrink-0 cursor-pointer">{p.number}.</span>
                      <span className={`cursor-pointer ${submitted ? ok ? "text-green-700" : "text-red-600" : "text-gray-700 hover:text-indigo-600"}`}>
                        {p.clue}
                        {submitted && !ok && (
                          <span className="ml-1 font-semibold text-green-600">({p.word})</span>
                        )}
                      </span>
                    </li>
                  );
                })}
              </ol>
            </div>
          );
        })}
      </div>
    </div>
  );
}
