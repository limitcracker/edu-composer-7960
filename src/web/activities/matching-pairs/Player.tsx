import { useEffect } from "react";
import type { PlayerProps } from "../../lib/types";
import type { MatchingPairsConfig, MatchingPairsState } from "./types";

export function MatchingPairsPlayer({
  config,
  state,
  onChange,
  submitted,
}: PlayerProps<MatchingPairsConfig, MatchingPairsState>) {
  const pairs = config.pairs;

  // Initialise shuffled right order on first render
  useEffect(() => {
    if (state.rightOrder && state.rightOrder.length === pairs.length) return;
    const order = pairs.map((_, i) => i).sort(() => Math.random() - 0.5);
    onChange({ ...state, rightOrder: order, matches: {}, selected: null });
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pairs.length]);

  const rightOrder: number[] = state.rightOrder?.length === pairs.length
    ? state.rightOrder
    : pairs.map((_, i) => i);

  const matches: Record<number, number | null> = state.matches ?? {};
  const selected: number | null = state.selected ?? null;

  // Which right indices are already used
  const usedRight = new Set(Object.values(matches).filter((v) => v !== null) as number[]);

  function pickLeft(leftIdx: number) {
    if (submitted) return;
    if (selected === leftIdx) {
      // deselect
      onChange({ ...state, selected: null });
    } else {
      onChange({ ...state, selected: leftIdx });
    }
  }

  function pickRight(rightIdx: number) {
    if (submitted) return;
    if (selected === null) return;

    // If this right is already matched to someone, unlink it first
    const prevLeft = Object.entries(matches).find(([, v]) => v === rightIdx);

    const next = { ...matches };
    if (prevLeft) delete next[Number(prevLeft[0])];
    next[selected] = rightIdx;

    onChange({ ...state, matches: next, selected: null });
  }

  function clearMatch(leftIdx: number) {
    if (submitted) return;
    const next = { ...matches };
    delete next[leftIdx];
    onChange({ ...state, matches: next, selected: null });
  }

  const correctCount = pairs.filter((_, i) => matches[i] === i).length;
  const allMatched = Object.keys(matches).length === pairs.length;

  return (
    <div className="space-y-5">
      {config.prompt && (
        <p className="text-base font-medium text-gray-800">{config.prompt}</p>
      )}

      {/* Two-column layout */}
      <div className="grid grid-cols-2 gap-3">
        {/* Left column — terms (fixed order) */}
        <div className="space-y-2">
          <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">Terms</p>
          {pairs.map((pair, leftIdx) => {
            const matchedRightIdx = matches[leftIdx] ?? null;
            const isSelected = selected === leftIdx;
            const isMatched = matchedRightIdx !== null;
            const isCorrect = submitted && matchedRightIdx === leftIdx;
            const isWrong   = submitted && isMatched && matchedRightIdx !== leftIdx;

            return (
              <button
                key={leftIdx}
                onClick={() => isMatched && !submitted ? clearMatch(leftIdx) : pickLeft(leftIdx)}
                disabled={submitted}
                className={`w-full text-left px-3 py-2.5 rounded-xl border-2 text-sm font-medium transition-all
                  ${submitted
                    ? isCorrect
                      ? "border-green-400 bg-green-50 text-green-800"
                      : isWrong
                      ? "border-red-400 bg-red-50 text-red-700"
                      : "border-gray-200 bg-gray-50 text-gray-500"
                    : isSelected
                    ? "border-blue-500 bg-blue-50 text-blue-800 shadow-sm"
                    : isMatched
                    ? "border-indigo-300 bg-indigo-50 text-indigo-800"
                    : "border-gray-200 bg-white text-gray-700 hover:border-gray-300 hover:bg-gray-50"
                  }`}
              >
                <span className="flex items-center gap-2">
                  {/* Status icon */}
                  {submitted && isCorrect && <CheckIcon />}
                  {submitted && isWrong   && <XIcon />}
                  {!submitted && isSelected && <span className="w-2 h-2 rounded-full bg-blue-500 flex-shrink-0" />}
                  {!submitted && isMatched && !isSelected && <span className="w-2 h-2 rounded-full bg-indigo-400 flex-shrink-0" />}
                  <span className="truncate">{pair.left}</span>
                </span>
              </button>
            );
          })}
        </div>

        {/* Right column — shuffled matches */}
        <div className="space-y-2">
          <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-1">Matches</p>
          {rightOrder.map((realIdx) => {
            const pair = pairs[realIdx];
            const isUsed = usedRight.has(realIdx);
            // Which left is this connected to?
            const connectedLeft = Object.entries(matches).find(([, v]) => v === realIdx);
            const connectedLeftIdx = connectedLeft ? Number(connectedLeft[0]) : null;
            const isCorrect = submitted && connectedLeftIdx === realIdx;
            const isWrong   = submitted && isUsed && connectedLeftIdx !== realIdx;
            const canReceive = selected !== null && !submitted;

            return (
              <button
                key={realIdx}
                onClick={() => pickRight(realIdx)}
                disabled={submitted || selected === null}
                className={`w-full text-left px-3 py-2.5 rounded-xl border-2 text-sm font-medium transition-all
                  ${submitted
                    ? isCorrect
                      ? "border-green-400 bg-green-50 text-green-800"
                      : isWrong
                      ? "border-red-400 bg-red-50 text-red-700"
                      : "border-gray-200 bg-gray-50 text-gray-500"
                    : isUsed
                    ? "border-indigo-300 bg-indigo-50 text-indigo-800"
                    : canReceive
                    ? "border-blue-300 bg-blue-50 text-blue-700 hover:border-blue-500 hover:bg-blue-100"
                    : "border-gray-200 bg-white text-gray-700"
                  }`}
              >
                <span className="flex items-center gap-2">
                  {submitted && isCorrect && <CheckIcon />}
                  {submitted && isWrong   && <XIcon />}
                  {!submitted && isUsed && <span className="w-2 h-2 rounded-full bg-indigo-400 flex-shrink-0" />}
                  <span className="truncate">{pair.right}</span>
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Connection lines hint (when something is selected) */}
      {!submitted && selected !== null && (
        <p className="text-xs text-blue-600 text-center animate-pulse">
          Now pick a match on the right →
        </p>
      )}

      {/* Post-submit summary */}
      {submitted && (
        <div className={`px-4 py-3 rounded-xl border text-sm font-medium ${
          correctCount === pairs.length
            ? "bg-green-50 border-green-200 text-green-800"
            : "bg-amber-50 border-amber-200 text-amber-800"
        }`}>
          {correctCount === pairs.length
            ? `✓ Perfect — all ${pairs.length} pairs matched correctly!`
            : `${correctCount} of ${pairs.length} pairs correct`}
          {/* Show correct answers for wrong ones */}
          {correctCount < pairs.length && (
            <ul className="mt-2 space-y-1 text-xs font-normal">
              {pairs.map((pair, i) => {
                if (matches[i] === i) return null;
                return (
                  <li key={i} className="text-amber-700">
                    <span className="font-semibold">{pair.left}</span> → {pair.right}
                  </li>
                );
              })}
            </ul>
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
