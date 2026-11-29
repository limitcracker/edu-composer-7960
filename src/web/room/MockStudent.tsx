import { useState, useEffect, useCallback, useRef } from "react";
import { api } from "../lib/api";
import { useRoomSocket, type ServerMsg, type HandEntry } from "../lib/useRoomSocket";
import type { StudentSession } from "../lib/roomTypes";
import type { Lesson, LessonBlock, ActivityBlock } from "../lib/types";
import { registry } from "../activities/registry";
import { contentRegistry } from "../content/registry";

interface Props {
  pin: string;
  onClose: () => void;
}

type Phase = "joining" | "playing" | "finished" | "closed";

export function MockStudent({ pin, onClose }: Props) {
  const [phase, setPhase] = useState<Phase>("joining");
  const [session, setSession] = useState<(StudentSession & { updatedAt: number }) | null>(null);
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [scores, setScores] = useState<Record<string, number | null>>({});
  const [handRaised, setHandRaised] = useState(false);
  const [cooldownReadyAt, setCooldownReadyAt] = useState<number | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const [minimized, setMinimized] = useState(false);
  const [error, setError] = useState("");

  // Cooldown ticker
  useEffect(() => {
    if (!cooldownReadyAt || Date.now() >= cooldownReadyAt) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [cooldownReadyAt]);

  // Auto-join on mount
  useEffect(() => {
    api.joinRoom(pin, "🤖 Mock Student", "")
      .then((s) => {
        setSession(s);
        setLesson(s.lesson);
        setPhase("playing");
      })
      .catch((e) => setError(e.message ?? "Failed to join"));
  }, [pin]);

  const handleMsg = useCallback((msg: ServerMsg) => {
    if (msg.type === "room_closed") { setPhase("closed"); return; }
    if (msg.type === "lesson_updated") {
      setLesson(msg.lesson as Lesson);
    }
    if (msg.type === "hand_lowered") {
      setHandRaised(false);
    }
    if (msg.type === "hand_cooldown") {
      setCooldownReadyAt(msg.readyAt);
    }
    if (msg.type === "hand_rejected") {
      // The raise was not kept, so drop the hand the button added on send
      setHandRaised(false);
      setError(msg.reason === "full" ? "The hand queue is full. Try again." : "Could not raise your hand. Try again.");
    }
  }, []);

  const { send } = useRoomSocket({
    roomId: session?.roomId ?? "",
    role: "student",
    studentId: session?.studentId,
    onMessage: handleMsg,
  });

  // Heartbeat
  useEffect(() => {
    if (!session) return;
    const t = setInterval(() => api.heartbeat(session.studentId), 15_000);
    return () => clearInterval(t);
  }, [session]);

  // Save progress
  useEffect(() => {
    if (!session) return;
    api.saveProgress(session.studentId, { currentIndex, scores, finished: phase === "finished" });
  }, [currentIndex, scores, phase, session]);

  function toggleHand() {
    if (!session) return;
    if (handRaised) {
      send({ type: "lower_hand", studentId: session.studentId });
      setHandRaised(false);
    } else {
      // A retry replaces the previous rejection: the join error belongs to joining, which is over
      setError("");
      send({ type: "raise_hand", studentId: session.studentId, name: "🤖 Mock Student" });
      setHandRaised(true);
    }
  }

  function handleComplete(score: number | null) {
    if (!lesson) return;
    const block = lesson.activities[currentIndex];
    if (block?.kind === "activity") {
      setScores((prev) => ({ ...prev, [block.id]: score }));
    }
    if (currentIndex + 1 >= lesson.activities.length) {
      setPhase("finished");
    } else {
      setCurrentIndex((i) => i + 1);
    }
  }

  const secondsLeft = cooldownReadyAt ? Math.max(0, Math.ceil((cooldownReadyAt - now) / 1000)) : 0;
  const isCooling = secondsLeft > 0;

  function fmtCd(s: number) { return s >= 60 ? `${Math.ceil(s / 60)}m` : `${s}s`; }

  const block = lesson?.activities[currentIndex];
  const total = lesson?.activities.length ?? 0;

  return (
    <div className="fixed bottom-4 right-4 z-[60] flex flex-col" style={{ width: 340 }}>
      {/* Title bar */}
      <div className="flex items-center gap-2 bg-gray-900 text-white px-4 py-2.5 rounded-t-2xl select-none">
        <span className="text-base">🤖</span>
        <span className="text-sm font-bold flex-1">Mock Student</span>
        <span className="text-xs text-gray-400 font-mono mr-1">PIN {pin}</span>
        <button
          onClick={() => setMinimized((v) => !v)}
          className="p-1 rounded hover:bg-white/10 transition-colors"
          title={minimized ? "Expand" : "Minimize"}
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5}
              d={minimized ? "M5 15l7-7 7 7" : "M19 9l-7 7-7-7"} />
          </svg>
        </button>
        <button
          onClick={onClose}
          className="p-1 rounded hover:bg-white/10 transition-colors"
          title="Close mock student"
        >
          <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {!minimized && (
        <div className="bg-white border border-gray-200 border-t-0 rounded-b-2xl shadow-2xl flex flex-col overflow-hidden" style={{ maxHeight: 520 }}>

          {/* Status bar */}
          <div className="flex items-center justify-between gap-2 px-4 py-2 bg-gray-50 border-b border-gray-100">
            <div className="flex items-center gap-2">
              {phase === "playing" && block && (
                <span className="text-xs text-gray-500 tabular-nums">{currentIndex + 1} / {total}</span>
              )}
              {phase === "finished" && <span className="text-xs font-bold text-green-600">✓ Finished</span>}
              {phase === "closed" && <span className="text-xs font-bold text-red-500">Room closed</span>}
              {phase === "joining" && <span className="text-xs text-gray-400">Joining…</span>}
            </div>

            {/* Raise hand */}
            {phase === "playing" && (
              isCooling ? (
                <div className="flex items-center gap-1 px-2.5 py-1 bg-gray-100 rounded-lg text-gray-400 text-xs font-bold">
                  <span className="opacity-40">✋</span>
                  <span>Wait {fmtCd(secondsLeft)}</span>
                </div>
              ) : (
                <button
                  onClick={toggleHand}
                  className={`flex items-center gap-1 px-2.5 py-1 rounded-lg text-xs font-bold transition-all ${
                    handRaised
                      ? "bg-amber-400 text-white shadow-sm animate-pulse"
                      : "bg-gray-100 text-gray-500 hover:bg-amber-50 hover:text-amber-600"
                  }`}
                >
                  <span>✋</span>
                  <span>{handRaised ? "Raised" : "Raise"}</span>
                </button>
              )
            )}
          </div>

          {/* Body */}
          <div className="flex-1 overflow-y-auto p-4">
            {error && (
              <div className="text-sm text-red-500 bg-red-50 rounded-xl p-3">{error}</div>
            )}

            {phase === "joining" && !error && (
              <div className="flex items-center justify-center py-8">
                <svg className="w-5 h-5 animate-spin text-blue-500" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
                </svg>
              </div>
            )}

            {phase === "closed" && (
              <div className="text-center py-6 text-sm text-gray-500">Room was closed by teacher.</div>
            )}

            {phase === "finished" && (
              <MockSummary lesson={lesson!} scores={scores} />
            )}

            {phase === "playing" && block && (
              <MockBlockRunner
                key={`${block.id}-${currentIndex}`}
                block={block}
                onComplete={handleComplete}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}

// ── Block runner ──────────────────────────────────────────────────────────────
function MockBlockRunner({ block, onComplete }: { block: LessonBlock; onComplete: (score: number | null) => void }) {
  if (block.kind === "content") {
    const plugin = contentRegistry.get(block.type);
    if (!plugin) return <div className="text-xs text-red-400">Unknown type</div>;
    return (
      <div className="space-y-4">
        <plugin.Viewer config={block.config} />
        <button
          onClick={() => onComplete(null)}
          className="w-full py-2 bg-gray-800 hover:bg-gray-900 text-white text-sm font-bold rounded-xl transition-colors"
        >
          Continue →
        </button>
      </div>
    );
  }
  return <MockActivityRunner block={block as ActivityBlock} onComplete={onComplete} />;
}

function MockActivityRunner({ block, onComplete }: { block: ActivityBlock; onComplete: (score: number | null) => void }) {
  const plugin = registry.get(block.type);
  const [state, setState] = useState(() => plugin?.defaultState() ?? {});
  const [submitted, setSubmitted] = useState(false);

  if (!plugin) return <div className="text-xs text-red-400">Unknown type: {block.type}</div>;

  function handleSubmit() {
    if (!plugin!.isComplete(state) || submitted) return;
    setSubmitted(true);
    const score = plugin!.getScore(block.config, state);
    setTimeout(() => onComplete(score), 900);
  }

  return (
    <div className="space-y-4">
      <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">{block.title || plugin.label}</p>
      <plugin.Player config={block.config} state={state} onChange={setState} submitted={submitted} />
      {!submitted ? (
        <button
          onClick={handleSubmit}
          disabled={!plugin.isComplete(state)}
          className="w-full py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-200 disabled:text-gray-400 text-white text-sm font-bold rounded-xl transition-colors"
        >
          Submit
        </button>
      ) : (
        <p className="text-center text-xs text-gray-400 animate-pulse">Moving on…</p>
      )}
    </div>
  );
}

// ── Summary ───────────────────────────────────────────────────────────────────
function MockSummary({ lesson, scores }: { lesson: Lesson; scores: Record<string, number | null> }) {
  const activityBlocks = lesson.activities.filter((b) => b.kind === "activity") as ActivityBlock[];
  const possible = activityBlocks.reduce((s, b) => s + b.points, 0);
  const earned = activityBlocks.reduce((s, b) => {
    const sc = scores[b.id];
    return s + (sc != null ? (sc / 100) * b.points : 0);
  }, 0);
  const pct = possible > 0 ? Math.round((earned / possible) * 100) : 0;

  return (
    <div className="space-y-3">
      <div className="text-center py-3">
        <p className="text-3xl font-black text-blue-600">{possible > 0 ? `${pct}%` : "✓"}</p>
        <p className="text-xs text-gray-400 mt-0.5">{possible > 0 ? `${Math.round(earned)} / ${possible} pts` : "Lesson complete"}</p>
      </div>
      {activityBlocks.map((b, i) => {
        const sc = scores[b.id];
        const correct = sc === 100;
        return (
          <div key={b.id} className="flex items-center gap-2 text-xs">
            <span className={`w-5 h-5 rounded-full font-bold flex items-center justify-center flex-shrink-0 ${correct ? "bg-green-100 text-green-600" : "bg-red-100 text-red-500"}`}>
              {i + 1}
            </span>
            <span className="flex-1 text-gray-700 truncate">{b.title}</span>
            <span className={`font-bold ${correct ? "text-green-600" : "text-red-500"}`}>
              {sc === 100 ? "✓" : sc === 0 ? "✗" : "–"}
            </span>
          </div>
        );
      })}
    </div>
  );
}
