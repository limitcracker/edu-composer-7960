import { useState } from "react";
import type { LessonBlock, ActivityBlock } from "../lib/types";
import { registry } from "../activities/registry";
import { contentRegistry } from "../content/registry";

interface Props {
  block: LessonBlock;
  onComplete: (score: number | null) => void;
}

export function ActivityRunner({ block, onComplete }: Props) {
  // ── Content block ────────────────────────────────────────────────────────
  if (block.kind === "content") {
    const plugin = contentRegistry.get(block.type);
    if (!plugin) {
      return <div className="text-red-500 text-sm">Unknown content type: {block.type}</div>;
    }
    return (
      <div className="space-y-6">
        <plugin.Viewer config={block.config} />
        <button
          onClick={() => onComplete(null)}
          className="w-full py-3 px-4 bg-gray-800 hover:bg-gray-900 text-white font-semibold rounded-xl transition-colors shadow-sm"
        >
          Continue →
        </button>
      </div>
    );
  }

  // ── Activity block ───────────────────────────────────────────────────────
  return <ActivityBlockRunner block={block as ActivityBlock} onComplete={onComplete} />;
}

function ActivityBlockRunner({ block, onComplete }: { block: ActivityBlock; onComplete: (score: number | null) => void }) {
  const plugin = registry.get(block.type);
  const [state, setState] = useState(() => plugin?.defaultState() ?? {});
  const [submitted, setSubmitted] = useState(false);

  if (!plugin) {
    return <div className="text-red-500 text-sm">Unknown activity type: {block.type}</div>;
  }

  const canSubmit = plugin.isComplete(state);

  function handleSubmit() {
    if (!canSubmit || submitted) return;
    setSubmitted(true);
    const score = plugin!.getScore(block.config, state);
    setTimeout(() => onComplete(score), 1200);
  }

  return (
    <div className="space-y-6">
      <div className="flex items-start gap-3">
        <div className="flex-1 min-w-0">
          <h2 className="text-lg font-bold text-gray-900">{block.title || plugin.label}</h2>
          <p className="text-xs text-gray-400 mt-0.5">{block.points} points</p>
        </div>
      </div>

      <plugin.Player
        config={block.config}
        state={state}
        onChange={setState}
        submitted={submitted}
      />

      {!submitted && (
        <button
          onClick={handleSubmit}
          disabled={!canSubmit}
          className="w-full py-3 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed text-white font-semibold rounded-xl transition-colors shadow-sm"
        >
          Submit Answer
        </button>
      )}
      {submitted && (
        <div className="text-center text-sm text-gray-400 animate-pulse">Moving to next…</div>
      )}
    </div>
  );
}
