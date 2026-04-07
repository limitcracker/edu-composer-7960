import { useEffect, useRef, useState } from "react";
import type { PlayerProps } from "../../lib/types";
import type { OrderConfig, OrderState } from "./types";
import { shuffleOrder, scoreOrder } from "./types";

export function OrderPlayer({
  config,
  state,
  onChange,
  submitted,
}: PlayerProps<OrderConfig, OrderState>) {
  const items = config.items;
  const arrangement: number[] = state.arrangement?.length === items.length
    ? state.arrangement
    : items.map((_, i) => i);

  // Initialise shuffled on mount
  useEffect(() => {
    if (!state.arrangement || state.arrangement.length !== items.length) {
      onChange({ arrangement: shuffleOrder(items.length) });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [items.length]);

  // ── Drag state ──────────────────────────────────────────────────────────────
  const [dragIdx, setDragIdx] = useState<number | null>(null);   // position being dragged
  const [overIdx, setOverIdx] = useState<number | null>(null);   // position being hovered
  const dragNode = useRef<HTMLDivElement | null>(null);

  function move(from: number, to: number) {
    if (from === to) return;
    const next = [...arrangement];
    const [item] = next.splice(from, 1);
    next.splice(to, 0, item);
    onChange({ arrangement: next });
  }

  function onDragStart(e: React.DragEvent, idx: number) {
    setDragIdx(idx);
    e.dataTransfer.effectAllowed = "move";
  }

  function onDragOver(e: React.DragEvent, idx: number) {
    e.preventDefault();
    e.dataTransfer.dropEffect = "move";
    setOverIdx(idx);
  }

  function onDrop(e: React.DragEvent, idx: number) {
    e.preventDefault();
    if (dragIdx !== null && dragIdx !== idx) move(dragIdx, idx);
    setDragIdx(null);
    setOverIdx(null);
  }

  function onDragEnd() {
    setDragIdx(null);
    setOverIdx(null);
  }

  // ── Move buttons (for touch / accessibility) ────────────────────────────────
  function moveUp(idx: number) { if (idx > 0) move(idx, idx - 1); }
  function moveDown(idx: number) { if (idx < arrangement.length - 1) move(idx, idx + 1); }

  const score = submitted ? scoreOrder(config, state) : null;
  const allCorrect = score === 100;

  return (
    <div className="space-y-4">
      {config.prompt && (
        <p className="text-base font-medium text-gray-800">{config.prompt}</p>
      )}

      {!submitted && (
        <p className="text-xs text-gray-400">Drag items or use ↑↓ to reorder.</p>
      )}

      <ol className="space-y-2">
        {arrangement.map((itemIdx, pos) => {
          const text = items[itemIdx];
          const isCorrect = submitted && itemIdx === pos;
          const isWrong   = submitted && itemIdx !== pos;
          const isDragging = dragIdx === pos;
          const isOver    = overIdx === pos && dragIdx !== null && dragIdx !== pos;

          return (
            <li
              key={itemIdx}
              ref={pos === 0 ? dragNode : undefined}
              draggable={!submitted}
              onDragStart={(e) => onDragStart(e, pos)}
              onDragOver={(e) => onDragOver(e, pos)}
              onDrop={(e) => onDrop(e, pos)}
              onDragEnd={onDragEnd}
              className={`flex items-center gap-3 px-3 py-2.5 rounded-xl border-2 text-sm font-medium transition-all select-none
                ${submitted
                  ? isCorrect
                    ? "border-green-400 bg-green-50 text-green-800"
                    : "border-red-300 bg-red-50 text-red-700"
                  : isDragging
                  ? "border-indigo-400 bg-indigo-50 opacity-50 cursor-grabbing"
                  : isOver
                  ? "border-blue-400 bg-blue-50 scale-[1.02]"
                  : "border-gray-200 bg-white text-gray-800 hover:border-gray-300 cursor-grab"
                }`}
            >
              {/* Position number */}
              <span className={`flex-shrink-0 w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center ${
                submitted
                  ? isCorrect ? "bg-green-200 text-green-800" : "bg-red-200 text-red-700"
                  : "bg-gray-100 text-gray-500"
              }`}>
                {pos + 1}
              </span>

              {/* Drag handle */}
              {!submitted && (
                <span className="text-gray-300 flex-shrink-0 text-base leading-none">⠿</span>
              )}

              {/* Text */}
              <span className="flex-1">{text}</span>

              {/* Correct answer hint */}
              {submitted && isWrong && (
                <span className="text-xs text-green-700 font-semibold flex-shrink-0">
                  #{arrangement.indexOf(pos) + 1 || "?"} correct
                </span>
              )}

              {/* Submit icon */}
              {submitted && isCorrect && <CheckIcon />}
              {submitted && isWrong   && <XIcon />}

              {/* Move buttons */}
              {!submitted && (
                <span className="flex flex-col gap-0.5 flex-shrink-0">
                  <button
                    onClick={() => moveUp(pos)}
                    disabled={pos === 0}
                    className="text-gray-300 hover:text-gray-600 disabled:opacity-20 text-xs leading-none"
                  >▲</button>
                  <button
                    onClick={() => moveDown(pos)}
                    disabled={pos === arrangement.length - 1}
                    className="text-gray-300 hover:text-gray-600 disabled:opacity-20 text-xs leading-none"
                  >▼</button>
                </span>
              )}
            </li>
          );
        })}
      </ol>

      {/* Post-submit summary */}
      {submitted && (
        <div className={`px-4 py-3 rounded-xl border text-sm font-medium ${
          allCorrect
            ? "bg-green-50 border-green-200 text-green-800"
            : "bg-amber-50 border-amber-200 text-amber-800"
        }`}>
          {allCorrect
            ? `✓ Perfect order!`
            : `${arrangement.filter((v, i) => v === i).length} of ${items.length} items in the right position.`
          }
          {!allCorrect && (
            <div className="mt-2 space-y-1 text-xs font-normal">
              <p className="font-semibold text-amber-700">Correct order:</p>
              {items.map((item, i) => (
                <p key={i} className="text-amber-700">{i + 1}. {item}</p>
              ))}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

function CheckIcon() {
  return (
    <svg className="w-4 h-4 text-green-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
    </svg>
  );
}

function XIcon() {
  return (
    <svg className="w-4 h-4 text-red-500 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
    </svg>
  );
}
