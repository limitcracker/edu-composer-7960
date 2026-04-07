import { useRef, useEffect } from "react";
import type { PlayerProps } from "../../lib/types";
import type { FillBlanksConfig, FillBlanksState } from "./types";
import { parseSegments, countBlanks } from "./types";
import { MarkdownRenderer } from "../../lib/markdown";

export function FillBlanksPlayer({
  config,
  state,
  onChange,
  submitted,
}: PlayerProps<FillBlanksConfig, FillBlanksState>) {
  const segments = parseSegments(config.text);
  const inputRefs = useRef<(HTMLInputElement | null)[]>([]);

  // Initialize answers array to match blank count so isComplete works correctly
  useEffect(() => {
    const n = countBlanks(config.text);
    if ((state.answers ?? []).length !== n) {
      const current = state.answers ?? [];
      const next = Array.from({ length: n }, (_, i) => current[i] ?? "");
      onChange({ ...state, answers: next });
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [config.text]);

  function setAnswer(index: number, value: string) {
    const next = [...(state.answers ?? [])];
    next[index] = value;
    onChange({ ...state, answers: next });
  }

  function isCorrect(blankIndex: number, answer: string): boolean {
    const seg = segments.filter((s) => s.kind === "blank")[blankIndex];
    if (!seg || seg.kind !== "blank") return false;
    const expected = seg.answer;
    if (config.caseSensitive) return answer.trim() === expected.trim();
    return answer.trim().toLowerCase() === expected.trim().toLowerCase();
  }

  // Group segments into "lines" split on explicit \n in text segments,
  // preserving blanks in their correct position
  // Actually: render everything inline — markdown handles paragraphs for text parts
  // We interleave rendered markdown runs with input boxes

  return (
    <div className="space-y-5">
      {/* Rendered text with inline inputs */}
      <div className="text-base leading-loose text-gray-800">
        <SegmentedText
          segments={segments}
          answers={state.answers ?? []}
          submitted={submitted}
          caseSensitive={config.caseSensitive}
          inputRefs={inputRefs}
          onAnswer={setAnswer}
          isCorrectFn={isCorrect}
        />
      </div>

      {/* After submit: per-blank result summary */}
      {submitted && (
        <BlanksSummary
          segments={segments}
          answers={state.answers ?? []}
          isCorrectFn={isCorrect}
        />
      )}
    </div>
  );
}

// ── Segmented renderer ────────────────────────────────────────────────────────

function SegmentedText({
  segments,
  answers,
  submitted,
  caseSensitive: _cs,
  inputRefs,
  onAnswer,
  isCorrectFn,
}: {
  segments: ReturnType<typeof parseSegments>;
  answers: string[];
  submitted: boolean;
  caseSensitive: boolean;
  inputRefs: React.MutableRefObject<(HTMLInputElement | null)[]>;
  onAnswer: (i: number, v: string) => void;
  isCorrectFn: (i: number, v: string) => boolean;
}) {
  // We need to interleave markdown text blocks with inline inputs.
  // Strategy: collect consecutive text segments, render as a markdown block,
  // then insert an input for each blank — all within a single flex-wrap container.
  const nodes: React.ReactNode[] = [];
  let i = 0;
  while (i < segments.length) {
    const seg = segments[i];
    if (seg.kind === "text") {
      // Render markdown inline (strip surrounding <p> tags so it flows)
      nodes.push(
        <span key={`t${i}`} className="inline [&_.md-prose]:inline [&_.md-prose_p]:inline [&_.md-prose_p]:m-0">
          <MarkdownRenderer className="inline [&>p]:inline [&>p]:m-0">{seg.value}</MarkdownRenderer>
        </span>
      );
      i++;
    } else {
      // Blank input
      const idx = seg.index;
      const val = answers[idx] ?? "";
      const correct = submitted ? isCorrectFn(idx, val) : null;
      const width = Math.max(80, (seg.answer.length + 2) * 10);

      nodes.push(
        <span key={`b${idx}`} className="inline-flex items-center mx-1 align-baseline">
          <input
            ref={(el) => { inputRefs.current[idx] = el; }}
            type="text"
            disabled={submitted}
            value={val}
            onChange={(e) => onAnswer(idx, e.target.value)}
            onKeyDown={(e) => {
              // Tab or Enter → focus next blank
              if (e.key === "Tab" || e.key === "Enter") {
                e.preventDefault();
                const next = inputRefs.current[idx + 1];
                if (next) next.focus();
              }
            }}
            style={{ width }}
            className={`inline-block text-sm text-center rounded-lg border-2 px-2 py-0.5 transition-colors outline-none
              ${submitted
                ? correct
                  ? "border-green-400 bg-green-50 text-green-800 font-semibold"
                  : "border-red-400 bg-red-50 text-red-700 font-semibold"
                : "border-blue-300 bg-white focus:border-blue-500 focus:ring-2 focus:ring-blue-200"
              }`}
            placeholder={`(${idx + 1})`}
            autoComplete="off"
            spellCheck={false}
          />
          {submitted && !correct && (
            <span className="ml-1 text-xs font-semibold text-green-600 whitespace-nowrap">
              → {seg.answer}
            </span>
          )}
        </span>
      );
      i++;
    }
  }

  return <span className="leading-[2.4]">{nodes}</span>;
}

// ── Post-submit summary ───────────────────────────────────────────────────────

function BlanksSummary({
  segments,
  answers,
  isCorrectFn,
}: {
  segments: ReturnType<typeof parseSegments>;
  answers: string[];
  isCorrectFn: (i: number, v: string) => boolean;
}) {
  const blanks = segments.filter((s) => s.kind === "blank");
  if (blanks.length === 0) return null;
  const correct = blanks.filter((s) => s.kind === "blank" && isCorrectFn(s.index, answers[s.index] ?? "")).length;
  const allCorrect = correct === blanks.length;

  return (
    <div className={`px-4 py-3 rounded-xl border text-sm font-medium ${
      allCorrect
        ? "bg-green-50 border-green-200 text-green-800"
        : "bg-amber-50 border-amber-200 text-amber-800"
    }`}>
      {allCorrect
        ? `✓ Perfect — all ${blanks.length} blank${blanks.length !== 1 ? "s" : ""} correct!`
        : `${correct} of ${blanks.length} correct`
      }
    </div>
  );
}
