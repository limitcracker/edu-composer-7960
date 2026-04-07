import { useState } from "react";
import { useLessonStore } from "../useLesson";
import { ActivityRunner } from "./ActivityRunner";
import { registry } from "../activities/registry";
import { contentRegistry } from "../content/registry";
import type { LessonBlock, ActivityBlock } from "../lib/types";

interface Props {
  onBack: () => void;
}

interface BlockScore {
  blockId: string;
  title: string;
  score: number | null;
  points: number;
}

// ── Shared score summary ───────────────────────────────────────────────────────
function ScoreSummary({ scores, onBack, onRetry }: { scores: BlockScore[]; onBack: () => void; onRetry: () => void }) {
  const totalPossible = scores.reduce((sum, s) => sum + s.points, 0);
  const totalEarned = scores.reduce((sum, s) => {
    if (s.score === null) return sum;
    return sum + (s.score / 100) * s.points;
  }, 0);
  const pct = totalPossible > 0 ? Math.round((totalEarned / totalPossible) * 100) : 0;
  const grade = pct >= 90 ? "Excellent!" : pct >= 70 ? "Good job!" : pct >= 50 ? "Keep practicing." : "Needs improvement.";
  const gradeColor = pct >= 90 ? "text-green-600" : pct >= 70 ? "text-blue-600" : pct >= 50 ? "text-amber-600" : "text-red-500";

  return (
    <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
      <div className="w-full max-w-lg bg-white rounded-2xl shadow-xl overflow-hidden">
        <div className="px-8 py-8 border-b border-gray-100 text-center">
          {totalPossible > 0 ? (
            <>
              <div className={`text-5xl font-black ${gradeColor} mb-1`}>{pct}%</div>
              <div className={`text-lg font-bold ${gradeColor}`}>{grade}</div>
              <div className="text-sm text-gray-400 mt-1">{Math.round(totalEarned)} / {totalPossible} points</div>
            </>
          ) : (
            <>
              <div className="text-5xl mb-2">✓</div>
              <div className="text-lg font-bold text-gray-700">Lesson complete!</div>
              <div className="text-sm text-gray-400 mt-1">No graded activities</div>
            </>
          )}
        </div>
        {scores.length > 0 && (
          <div className="px-8 py-6 space-y-3">
            <h3 className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-3">Breakdown</h3>
            {scores.map((s, i) => {
              const earned = s.score === null ? 0 : (s.score / 100) * s.points;
              const correct = s.score === 100;
              return (
                <div key={s.blockId} className="flex items-center gap-3">
                  <span className={`flex-shrink-0 w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center ${correct ? "bg-green-100 text-green-600" : "bg-red-100 text-red-500"}`}>
                    {i + 1}
                  </span>
                  <span className="flex-1 text-sm text-gray-700 truncate">{s.title}</span>
                  <span className={`text-sm font-semibold ${correct ? "text-green-600" : "text-red-500"}`}>
                    {Math.round(earned)} / {s.points}
                  </span>
                </div>
              );
            })}
          </div>
        )}
        <div className="px-8 pb-8 flex gap-3">
          <button onClick={onBack} className="flex-1 py-2.5 px-4 border border-gray-200 text-gray-700 font-semibold rounded-xl hover:bg-gray-50 transition-colors text-sm">
            ← Back to Editor
          </button>
          <button onClick={onRetry} className="flex-1 py-2.5 px-4 bg-blue-600 hover:bg-blue-700 text-white font-semibold rounded-xl transition-colors text-sm">
            Try Again
          </button>
        </div>
      </div>
    </div>
  );
}

// ── Shared top bar ─────────────────────────────────────────────────────────────
function TopBar({ title, current, total, onBack }: { title: string; current?: number; total: number; onBack: () => void }) {
  return (
    <header className="bg-white border-b border-gray-200 shadow-sm flex-shrink-0">
      <div className="max-w-2xl mx-auto px-6 py-4 flex items-center justify-between">
        <button onClick={onBack} className="flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-800 transition-colors font-medium">
          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
          </svg>
          Editor
        </button>
        <h1 className="text-sm font-bold text-gray-800 truncate max-w-xs">{title}</h1>
        <span className="text-xs text-gray-400 font-medium">
          {current !== undefined ? `${current} / ${total}` : `${total} block${total !== 1 ? "s" : ""}`}
        </span>
      </div>
      {current !== undefined && (
        <div className="h-1 bg-gray-100">
          <div className="h-1 bg-blue-500 transition-all duration-500" style={{ width: `${((current - 1) / total) * 100}%` }} />
        </div>
      )}
    </header>
  );
}

function blockCategoryLabel(block: LessonBlock) {
  if (block.kind === "activity") return registry.get(block.type)?.category ?? "Activity";
  return contentRegistry.get(block.type)?.category ?? "Content";
}

// ── Step-by-step player ────────────────────────────────────────────────────────
function StepPlayer({ onBack }: Props) {
  const lesson = useLessonStore((s) => s.lesson);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [scores, setScores] = useState<BlockScore[]>([]);
  const [finished, setFinished] = useState(false);

  const blocks = lesson.activities.filter((b) => !b.hidden);
  const currentBlock = blocks[currentIndex];

  function handleComplete(score: number | null) {
    if (currentBlock.kind === "activity") {
      setScores((prev) => [...prev, {
        blockId: currentBlock.id,
        title: currentBlock.title ?? currentBlock.type,
        score,
        points: (currentBlock as ActivityBlock).points,
      }]);
    }
    if (currentIndex + 1 >= blocks.length) setFinished(true);
    else setCurrentIndex((i) => i + 1);
  }

  if (finished) return <ScoreSummary scores={scores} onBack={onBack} onRetry={() => { setCurrentIndex(0); setScores([]); setFinished(false); }} />;
  if (!currentBlock) return null;

  const isContent = currentBlock.kind === "content";
  const categoryLabel = blockCategoryLabel(currentBlock);

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <TopBar title={lesson.title} current={currentIndex + 1} total={blocks.length} onBack={onBack} />
      <main className="flex-1 flex items-start justify-center px-6 py-10">
        <div className="w-full max-w-xl bg-white rounded-2xl shadow-sm border border-gray-200 p-8">
          <div className="flex items-center gap-2 mb-6">
            <span className={`text-xs font-bold px-2 py-0.5 rounded-md ${isContent ? "bg-rose-100 text-rose-700" : "bg-blue-100 text-blue-700"}`}>
              {categoryLabel}
            </span>
            {!isContent && (currentBlock as ActivityBlock).required && (
              <span className="text-xs font-semibold text-red-500">Required</span>
            )}
          </div>
          <ActivityRunner key={currentBlock.id} block={currentBlock} onComplete={handleComplete} />
        </div>
      </main>
    </div>
  );
}

// ── All-at-once player ─────────────────────────────────────────────────────────
function AllAtOncePlayer({ onBack }: Props) {
  const lesson = useLessonStore((s) => s.lesson);
  const blocks = lesson.activities.filter((b) => !b.hidden);

  // Track which activity blocks have been submitted and their scores
  const [submitted, setSubmitted] = useState<Record<string, { score: number | null }>>({});
  const [finished, setFinished] = useState(false);

  const activityBlocks = blocks.filter((b) => b.kind === "activity") as ActivityBlock[];
  const doneCount = activityBlocks.filter((b) => submitted[b.id] !== undefined).length;
  const allDone = doneCount === activityBlocks.length;
  const progressPct = activityBlocks.length > 0 ? (doneCount / activityBlocks.length) * 100 : 100;

  function handleComplete(blockId: string, score: number | null) {
    setSubmitted((prev) => ({ ...prev, [blockId]: { score } }));
  }

  if (finished) {
    const scores: BlockScore[] = activityBlocks
      .filter((b) => submitted[b.id] !== undefined)
      .map((b) => ({
        blockId: b.id,
        title: b.title ?? b.type,
        score: submitted[b.id].score,
        points: b.points,
      }));
    return <ScoreSummary scores={scores} onBack={onBack} onRetry={() => { setSubmitted({}); setFinished(false); }} />;
  }

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      <TopBar title={lesson.title} total={blocks.length} onBack={onBack} />

      {/* Sticky progress bar */}
      {activityBlocks.length > 0 && (
        <div className="sticky top-0 z-20 bg-white border-b border-gray-100 shadow-sm">
          <div className="max-w-xl mx-auto px-6 py-2.5 flex items-center gap-4">
            <div className="flex-1 h-2 bg-gray-100 rounded-full overflow-hidden">
              <div
                className="h-2 bg-blue-500 rounded-full transition-all duration-500"
                style={{ width: `${progressPct}%` }}
              />
            </div>
            <span className="text-xs font-semibold text-gray-500 whitespace-nowrap tabular-nums">
              {doneCount} / {activityBlocks.length} answered
            </span>
          </div>
        </div>
      )}

      <main className="flex-1 px-6 py-10">
        <div className="max-w-xl mx-auto space-y-6">
          {blocks.map((block) => {
            const isContent = block.kind === "content";
            const categoryLabel = blockCategoryLabel(block);
            const isDone = !isContent && submitted[block.id] !== undefined;

            return (
              <div
                key={block.id}
                className={`bg-white rounded-2xl shadow-sm border p-8 transition-all ${
                  isDone ? "border-green-200 opacity-70" : "border-gray-200"
                }`}
              >
                <div className="flex items-center gap-2 mb-6">
                  <span className={`text-xs font-bold px-2 py-0.5 rounded-md ${isContent ? "bg-rose-100 text-rose-700" : "bg-blue-100 text-blue-700"}`}>
                    {categoryLabel}
                  </span>
                  {!isContent && (block as ActivityBlock).required && (
                    <span className="text-xs font-semibold text-red-500">Required</span>
                  )}
                  {isDone && (
                    <span className="ml-auto text-xs font-semibold text-green-600 flex items-center gap-1">
                      <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
                      </svg>
                      Done
                    </span>
                  )}
                </div>
                <ActivityRunner
                  key={block.id}
                  block={block}
                  onComplete={(score) => {
                    if (!isContent) handleComplete(block.id, score);
                    // content blocks: no-op for scoring, just ignore
                  }}
                />
              </div>
            );
          })}

          {/* Submit all / finish */}
          {activityBlocks.length > 0 && (
            <button
              onClick={() => setFinished(true)}
              disabled={!allDone}
              className="w-full py-3.5 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed text-white font-bold rounded-xl transition-colors shadow-sm text-sm"
            >
              {allDone ? "See Results →" : `Answer all activities to continue (${Object.keys(submitted).length}/${activityBlocks.length} done)`}
            </button>
          )}
          {activityBlocks.length === 0 && (
            <button onClick={() => setFinished(true)} className="w-full py-3.5 px-4 bg-gray-800 hover:bg-gray-900 text-white font-bold rounded-xl transition-colors shadow-sm text-sm">
              Finish →
            </button>
          )}
        </div>
      </main>
    </div>
  );
}

// ── Root ───────────────────────────────────────────────────────────────────────
export function LessonPlayer({ onBack }: Props) {
  const flow = useLessonStore((s) => s.lesson.flow ?? "step-by-step");
  if (flow === "all-at-once") return <AllAtOncePlayer onBack={onBack} />;
  return <StepPlayer onBack={onBack} />;
}
