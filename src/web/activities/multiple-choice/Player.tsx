import { useEffect, useState } from "react";
import type { PlayerProps } from "../../lib/types";
import type { MultipleChoiceConfig, MultipleChoiceState } from "./types";
import { MarkdownRenderer } from "../../lib/markdown";

export function Player({
  config,
  state,
  onChange,
  submitted,
}: PlayerProps<MultipleChoiceConfig, MultipleChoiceState>) {
  const [order, setOrder] = useState<number[]>([]);

  useEffect(() => {
    if (config.shuffle && (!state.shuffledOrder || state.shuffledOrder.length !== config.options.length)) {
      const indices = config.options.map((_, i) => i);
      const shuffled = [...indices].sort(() => Math.random() - 0.5);
      setOrder(shuffled);
      onChange({ ...state, shuffledOrder: shuffled });
    } else if (state.shuffledOrder && state.shuffledOrder.length === config.options.length) {
      setOrder(state.shuffledOrder);
    } else {
      setOrder(config.options.map((_, i) => i));
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const displayOrder = order.length === config.options.length ? order : config.options.map((_, i) => i);

  const handleSelect = (realIndex: number) => {
    if (submitted) return;
    onChange({ ...state, selectedIndex: realIndex });
  };

  return (
    <div className="space-y-4">
      {config.question ? (
        <MarkdownRenderer className="text-base font-medium text-gray-800">{config.question}</MarkdownRenderer>
      ) : (
        <p className="text-base text-gray-400 italic">No question set</p>
      )}
      <div className="space-y-2">
        {displayOrder.map((realIndex) => {
          const option = config.options[realIndex];
          const isSelected = state.selectedIndex === realIndex;
          const isCorrect = realIndex === config.correctIndex;

          let optionClass =
            "flex items-center gap-3 px-4 py-3 rounded-lg border-2 cursor-pointer transition-all duration-150 ";

          if (!submitted) {
            optionClass += isSelected
              ? "border-blue-500 bg-blue-50 text-blue-800"
              : "border-gray-200 bg-white hover:border-gray-300 hover:bg-gray-50 text-gray-700";
          } else {
            if (isCorrect) {
              optionClass += "border-green-500 bg-green-50 text-green-800";
            } else if (isSelected && !isCorrect) {
              optionClass += "border-red-400 bg-red-50 text-red-700";
            } else {
              optionClass += "border-gray-200 bg-white text-gray-500 opacity-60";
            }
          }

          return (
            <label key={realIndex} className={optionClass} onClick={() => handleSelect(realIndex)}>
              <div
                className={`w-4 h-4 rounded-full border-2 flex-shrink-0 flex items-center justify-center transition-all ${
                  isSelected ? "border-current bg-current" : "border-gray-300 bg-white"
                }`}
              >
                {isSelected && <div className="w-1.5 h-1.5 rounded-full bg-white" />}
              </div>
              <span className="text-sm">{option || <em className="text-gray-400">Empty option</em>}</span>
              {submitted && isCorrect && (
                <span className="ml-auto text-xs font-semibold text-green-600 flex items-center gap-1">
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M5 13l4 4L19 7" />
                  </svg>
                  Correct
                </span>
              )}
              {submitted && isSelected && !isCorrect && (
                <span className="ml-auto text-xs font-semibold text-red-500 flex items-center gap-1">
                  <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={3} d="M6 18L18 6M6 6l12 12" />
                  </svg>
                  Wrong
                </span>
              )}
            </label>
          );
        })}
      </div>
      {submitted && (
        <div
          className={`mt-3 px-4 py-3 rounded-lg text-sm font-medium ${
            state.selectedIndex === config.correctIndex
              ? "bg-green-100 text-green-700 border border-green-200"
              : "bg-red-50 text-red-700 border border-red-200"
          }`}
        >
          {state.selectedIndex === config.correctIndex
            ? "✓ Correct! Well done."
            : `✗ Incorrect. The correct answer was: "${config.options[config.correctIndex]}"`}
        </div>
      )}
    </div>
  );
}
