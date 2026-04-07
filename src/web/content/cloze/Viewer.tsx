import { useState, useRef, useEffect, useMemo } from "react";
import { createPortal } from "react-dom";
import type { ViewerProps } from "../../lib/types";
import type { ClozeConfig } from "./types";
import { parseSegments } from "../../activities/fill-blanks/types";

function shuffle<T>(arr: T[]): T[] {
  const a = [...arr];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

// Each blank gets: all answers + all distractors, shuffled
function buildOptions(answers: string[], distractors: string[]): string[][] {
  const pool = [...answers, ...distractors];
  return answers.map(() => shuffle(pool));
}

interface DropdownBlankProps {
  index: number;
  answer: string;
  options: string[];
  selected: string | null;
  onSelect: (val: string) => void;
}

function DropdownBlank({ index, answer, options, selected, onSelect }: DropdownBlankProps) {
  const [open, setOpen] = useState(false);
  const [coords, setCoords] = useState<{ top: number; left: number } | null>(null);
  const anchorRef = useRef<HTMLButtonElement>(null);

  const isCorrect = selected?.trim().toLowerCase() === answer.trim().toLowerCase();
  const hasSelection = selected !== null;

  useEffect(() => {
    if (!open) return;
    function handler(e: MouseEvent) {
      const dropdown = document.getElementById(`cloze-dd-${index}`);
      const anchor = anchorRef.current;
      if (
        anchor && !anchor.contains(e.target as Node) &&
        !(dropdown && dropdown.contains(e.target as Node))
      ) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handler);
    return () => document.removeEventListener("mousedown", handler);
  }, [open, index]);

  function toggle() {
    if (!anchorRef.current) return;
    const rect = anchorRef.current.getBoundingClientRect();
    setCoords({ top: rect.bottom + 4, left: rect.left });
    setOpen((v) => !v);
  }

  function pick(val: string) {
    onSelect(val);
    setOpen(false);
  }

  const minW = `${Math.max(answer.length * 0.75 + 2, 5)}em`;

  return (
    <>
      <button
        ref={anchorRef}
        onClick={toggle}
        className={`inline-flex items-center gap-1 mx-0.5 px-2 py-0.5 rounded border align-middle text-sm font-medium transition-colors cursor-pointer ${
          !hasSelection
            ? "bg-gray-50 dark:bg-gray-800 border-dashed border-gray-300 dark:border-gray-600 text-gray-400 dark:text-gray-500"
            : isCorrect
            ? "bg-green-50 dark:bg-green-900/30 border-green-400 text-green-800 dark:text-green-300"
            : "bg-red-50 dark:bg-red-900/30 border-red-400 text-red-700 dark:text-red-300"
        }`}
        style={{ minWidth: minW }}
      >
        <span className="flex-1 text-left">{selected ?? "choose…"}</span>
        <span className="text-xs opacity-50">▾</span>
      </button>

      {open && coords && createPortal(
        <div
          id={`cloze-dd-${index}`}
          className="fixed z-[9999] bg-white dark:bg-gray-900 rounded-xl shadow-2xl border border-gray-200 dark:border-gray-700 py-1 min-w-[140px]"
          style={{ top: coords.top, left: coords.left }}
        >
          {options.map((opt) => (
            <button
              key={opt}
              onMouseDown={(e) => { e.preventDefault(); pick(opt); }}
              className={`w-full text-left px-4 py-2.5 text-sm transition-colors hover:bg-indigo-50 dark:hover:bg-indigo-900/30 ${
                opt === selected
                  ? "text-indigo-700 dark:text-indigo-300 font-semibold bg-indigo-50 dark:bg-indigo-900/20"
                  : "text-gray-800 dark:text-gray-200"
              }`}
            >
              {opt}
            </button>
          ))}
        </div>,
        document.body
      )}
    </>
  );
}

export function ClozeViewer({ config }: ViewerProps<ClozeConfig>) {
  const { text, distractors = [], caption } = config;
  const segments = useMemo(() => parseSegments(text), [text]);
  const [selections, setSelections] = useState<Record<number, string>>({});

  const allAnswers = useMemo(
    () => segments.filter((s) => s.kind === "blank").map((s) => (s as { kind: "blank"; answer: string }).answer),
    [segments]
  );
  const optionSets = useMemo(() => buildOptions(allAnswers, distractors), [allAnswers, distractors]);

  useEffect(() => { setSelections({}); }, [text]);

  return (
    <div className="cloze-viewer space-y-3">
      <div className="leading-relaxed text-base text-gray-800 dark:text-gray-200 whitespace-pre-wrap">
        {segments.map((seg) => {
          if (seg.kind === "text") {
            return <span key={`t-${seg.value}`}>{seg.value}</span>;
          }
          const { index, answer } = seg;
          return (
            <DropdownBlank
              key={`b-${index}`}
              index={index}
              answer={answer}
              options={optionSets[index] ?? [answer]}
              selected={selections[index] ?? null}
              onSelect={(val) => setSelections((p) => ({ ...p, [index]: val }))}
            />
          );
        })}
      </div>
      {caption && (
        <p className="text-sm text-gray-500 dark:text-gray-400 italic">{caption}</p>
      )}
    </div>
  );
}
