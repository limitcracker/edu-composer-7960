import { useState, useEffect, useCallback, useRef } from "react";
import { api } from "../lib/api";
import { useRoomSocket, type ServerMsg } from "../lib/useRoomSocket";
import { enqueueProgress, flushQueue } from "../lib/offlineQueue";
import type { StudentSession } from "../lib/roomTypes";
import type { Lesson, LessonBlock, ActivityBlock } from "../lib/types";
import { registry } from "../activities/registry";
import { contentRegistry } from "../content/registry";

const LOOKAHEAD = 3; // must match server constant

interface Props {
  session: StudentSession & { updatedAt: number };
  onLeave: () => void;
}

type Banner = { text: string; color: string };

export function StudentPlayer({ session, onLeave }: Props) {
  const [lesson, setLesson] = useState<Lesson>(session.lesson);
  const [updatedAt, setUpdatedAt] = useState(session.updatedAt);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [scores, setScores] = useState<Record<string, number | null>>({});
  const [finished, setFinished] = useState(false);
  const [banner, setBanner] = useState<Banner | null>(null);
  const [roomClosed, setRoomClosed] = useState(false);
  const [isOffline, setIsOffline] = useState(false);
  const [pendingHandRaise, setPendingHandRaise] = useState(false);
  const [handRaised, setHandRaised] = useState(false);
  const [cooldownReadyAt, setCooldownReadyAt] = useState<number | null>(null);
  const bannerTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const fetchingRef = useRef(false);
  // Revision of the lesson the loaded list belongs to; a response from another
  // revision carries activities the teacher already replaced.
  const revisionRef = useRef<number | undefined>(session.updatedAt);
  const isOfflineRef = useRef(false);
  const hasConnectedRef = useRef(false);

  const totalCount = lesson._totalCount ?? lesson.activities.length;
  const loadedCount = lesson.activities.length;
  const flow = lesson.flow ?? "step-by-step";

  useEffect(() => {
    const t = setInterval(() => api.heartbeat(session.studentId), 15_000);
    return () => clearInterval(t);
  }, [session.studentId]);

  useEffect(() => { isOfflineRef.current = isOffline; }, [isOffline]);

  useEffect(() => {
    api.saveProgress(session.studentId, { currentIndex, scores, finished })
      .catch(() => {
        enqueueProgress(session.studentId, { currentIndex, scores, finished });
      });
  }, [currentIndex, scores, finished, session.studentId]);

  // Element k of activities is lesson block k; the array is indexed by absolute
  // position, never relative to the loaded window.
  const reloadPrefix = useCallback((incomingLesson: Lesson | null, announcedAt?: number) => {
    // Reads can resolve out of order when pushes overlap: an older revision
    // must not replace a newer one.
    api.fetchActivities(session.studentId, 0, currentIndex + LOOKAHEAD)
      .then((data) => {
        if (revisionRef.current !== undefined && data.updatedAt < revisionRef.current) return;
        revisionRef.current = data.updatedAt;
        setLesson((prev) => ({
          ...(incomingLesson ?? prev),
          activities: data.activities as LessonBlock[],
          _totalCount: data.totalCount,
        }));
        setUpdatedAt(data.updatedAt);
      })
      .catch(() => {
        if (!incomingLesson) return;
        if (announcedAt !== undefined && revisionRef.current !== undefined && announcedAt < revisionRef.current) return;
        setLesson(incomingLesson);
      });
  }, [currentIndex, session.studentId]);

  // Lazy-load more activities as student approaches the loaded boundary
  useEffect(() => {
    if (fetchingRef.current) return;
    if (loadedCount >= totalCount) return;
    if (currentIndex + LOOKAHEAD < loadedCount) return;

    fetchingRef.current = true;
    api.fetchActivities(session.studentId, loadedCount)
      .then((data) => {
        if (data.activities.length === 0) return;
        // The revision is read at resolution: a refresh may have replaced the
        // list while this delta was in flight, so the delta can belong to a
        // revision the teacher already replaced.
        if (revisionRef.current !== undefined && data.updatedAt !== revisionRef.current) {
          reloadPrefix(null);
          return;
        }
        revisionRef.current = data.updatedAt;
        setLesson((prev) => {
          if (data.from !== prev.activities.length) return prev;
          return {
            ...prev,
            activities: [...prev.activities, ...(data.activities as LessonBlock[])],
            _totalCount: data.totalCount,
          };
        });
        setUpdatedAt(data.updatedAt);
      })
      .catch(() => {})
      .finally(() => { fetchingRef.current = false; });
  }, [currentIndex, loadedCount, totalCount, session.studentId, reloadPrefix]);

  function showBanner(text: string, color: string) {
    if (bannerTimer.current) clearTimeout(bannerTimer.current);
    setBanner({ text, color });
    bannerTimer.current = setTimeout(() => setBanner(null), 4000);
  }

  const handleMsg = useCallback((msg: ServerMsg) => {
    if (msg.type === "room_closed") { setRoomClosed(true); return; }
    if (msg.type === "hand_lowered") {
      setHandRaised(false);
      showBanner("✓ Your teacher is on their way!", "bg-green-600");
      return;
    }
    if (msg.type === "hand_cooldown") { setCooldownReadyAt(msg.readyAt); return; }
    if (msg.type === "lesson_updated") {
      reloadPrefix(msg.lesson as Lesson, msg.updatedAt);
      showBanner("✓ Lesson updated by your teacher", "bg-blue-600");
    }
  }, [reloadPrefix]);

  const { send, connected: wsConnected } = useRoomSocket({
    roomId: session.roomId,
    role: "student",
    studentId: session.studentId,
    onMessage: handleMsg,
    onOpen: () => {
      hasConnectedRef.current = true;
      setIsOffline(false);
      flushQueue(session.studentId, api.saveProgress.bind(api)).catch(() => {});
    },
    onClose: () => {
      if (hasConnectedRef.current) setIsOffline(true);
    },
  });

  useEffect(() => {
    if (wsConnected && pendingHandRaise) {
      send({ type: "raise_hand", studentId: session.studentId, name: session.name });
      setPendingHandRaise(false);
    }
  }, [wsConnected, pendingHandRaise, send, session.studentId, session.name]);

  function toggleHand() {
    if (handRaised) {
      send({ type: "lower_hand", studentId: session.studentId });
      setHandRaised(false);
      setPendingHandRaise(false);
    } else {
      if (!wsConnected) {
        setPendingHandRaise(true);
        setHandRaised(true);
        showBanner("Hand will be raised when reconnected", "bg-amber-500");
      } else {
        send({ type: "raise_hand", studentId: session.studentId, name: session.name });
        setHandRaised(true);
      }
    }
  }

  // ── Room closed ──────────────────────────────────────────────────────────────
  if (roomClosed) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
        <div className="text-center max-w-xs">
          <div className="w-16 h-16 rounded-2xl bg-gray-200 flex items-center justify-center mx-auto mb-4">
            <svg className="w-8 h-8 text-gray-500" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z" />
            </svg>
          </div>
          <h2 className="text-xl font-bold text-gray-800">Room Closed</h2>
          <p className="text-sm text-gray-500 mt-1">Your teacher has ended the session.</p>
          <button onClick={onLeave} className="mt-5 px-6 py-2.5 bg-blue-600 text-white rounded-xl text-sm font-bold hover:bg-blue-700 transition-colors">
            Back to Home
          </button>
        </div>
      </div>
    );
  }

  const activities = lesson.activities.filter((b) => !b.hidden);

  // ── Finished ──────────────────────────────────────────────────────────────
  if (finished) {
    const activityBlocks = activities.filter((b) => b.kind === "activity") as ActivityBlock[];
    const possible = activityBlocks.reduce((s, b) => s + b.points, 0);
    const earned = activityBlocks.reduce((s, b) => {
      const sc = scores[b.id];
      return s + (sc != null ? (sc / 100) * b.points : 0);
    }, 0);
    const pct = possible > 0 ? Math.round((earned / possible) * 100) : 0;
    const grade = pct >= 90 ? "Excellent!" : pct >= 70 ? "Good job!" : pct >= 50 ? "Keep practicing." : "Needs improvement.";
    const gc = pct >= 90 ? "text-green-600" : pct >= 70 ? "text-blue-600" : pct >= 50 ? "text-amber-500" : "text-red-500";

    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-white rounded-2xl shadow-xl overflow-hidden">
          <div className="px-8 py-8 border-b border-gray-100 text-center">
            {possible > 0 ? (
              <>
                <div className={`text-5xl font-black mb-1 ${gc}`}>{pct}%</div>
                <div className={`text-lg font-bold ${gc}`}>{grade}</div>
                <p className="text-sm text-gray-400 mt-1">{Math.round(earned)} / {possible} points</p>
              </>
            ) : (
              <>
                <div className="text-5xl mb-2">✓</div>
                <div className="text-lg font-bold text-gray-700">Lesson complete!</div>
              </>
            )}
          </div>
          {activityBlocks.length > 0 && (
            <div className="px-8 py-6 space-y-3">
              {activityBlocks.map((b, i) => {
                const sc = scores[b.id];
                const e = sc != null ? Math.round((sc / 100) * b.points) : 0;
                return (
                  <div key={b.id} className="flex items-center gap-3">
                    <span className={`w-6 h-6 rounded-full text-xs font-bold flex items-center justify-center flex-shrink-0 ${sc === 100 ? "bg-green-100 text-green-600" : "bg-red-100 text-red-500"}`}>{i + 1}</span>
                    <span className="flex-1 text-sm text-gray-700 truncate">{b.title}</span>
                    <span className={`text-sm font-bold ${sc === 100 ? "text-green-600" : "text-red-500"}`}>{e}/{b.points}</span>
                  </div>
                );
              })}
            </div>
          )}
          <div className="px-8 pb-8">
            <button onClick={onLeave} className="w-full py-3 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl text-sm transition-colors">
              Leave Room
            </button>
          </div>
        </div>
      </div>
    );
  }

  // Shared top banners (offline / transient)
  const bannerBar = (
    <>
      {isOffline && (
        <div className="fixed top-0 inset-x-0 z-50 py-2.5 text-center text-sm font-semibold text-white bg-amber-500 flex items-center justify-center gap-2">
          <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
          </svg>
          You're offline — keep going, progress saves locally
        </div>
      )}
      {banner && (
        <div className={`fixed inset-x-0 z-50 py-3 text-center text-sm font-semibold text-white transition-all ${banner.color} ${isOffline ? "top-10" : "top-0"}`}>
          {banner.text}
        </div>
      )}
    </>
  );

  // Shared connection dot
  const connDot = isOffline
    ? <span className="w-1.5 h-1.5 rounded-full bg-amber-400 animate-pulse" title="Offline — reconnecting…" />
    : <span className={`w-1.5 h-1.5 rounded-full ${wsConnected ? "bg-green-500" : "bg-gray-300 animate-pulse"}`} title={wsConnected ? "Live" : "Connecting…"} />;

  // ── All-at-once layout ────────────────────────────────────────────────────
  if (flow === "all-at-once") {
    const doneCount = activities.filter((b) =>
      b.kind === "content" ? currentIndex > activities.indexOf(b) : scores[b.id] !== undefined
    ).length;

    return (
      <div className="min-h-screen bg-gray-50 flex flex-col">
        {bannerBar}

        {/* Sticky header */}
        <header className="sticky top-0 z-40 bg-white border-b border-gray-200 shadow-sm">
          <div className="max-w-xl mx-auto px-6 py-4 flex items-center justify-between">
            <div>
              <p className="text-xs text-gray-400">{session.name}{session.group ? ` · ${session.group}` : ""}</p>
              <p className="text-sm font-bold text-gray-800">{lesson.title}</p>
            </div>
            <div className="flex items-center gap-3">
              <RaiseHandButton raised={handRaised} cooldownReadyAt={cooldownReadyAt} onToggle={toggleHand} />
              {connDot}
              {/* Compact done/total counter */}
              <AllAtOnceCounter done={doneCount} total={totalCount} />
            </div>
          </div>
          {/* Thin fill bar */}
          <div className="h-1 bg-gray-100">
            <div className="h-1 bg-blue-500 transition-all duration-500" style={{ width: `${(doneCount / Math.max(totalCount, 1)) * 100}%` }} />
          </div>
        </header>

        {/* All blocks rendered at once */}
        <main className="flex-1 px-6 py-8">
          <div className="max-w-xl mx-auto space-y-5">
            {activities.map((block, idx) => {
              const isDone = block.kind === "content"
                ? currentIndex > idx
                : scores[block.id] !== undefined;
              return (
                <div key={block.id} className="relative">
                  {/* Step number badge */}
                  <div className="flex items-center gap-2 mb-2">
                    <span className={`w-6 h-6 rounded-full text-xs font-black flex items-center justify-center flex-shrink-0 transition-colors ${
                      isDone ? "bg-green-500 text-white" : "bg-gray-200 text-gray-500"
                    }`}>{idx + 1}</span>
                    <span className="text-xs text-gray-400 font-medium">
                      {block.kind === "activity" ? `${(block as ActivityBlock).points} pts` : "Content"}
                    </span>
                    {isDone && <span className="text-xs font-semibold text-green-600">✓ Done</span>}
                  </div>
                  <BlockRunnerLive
                    key={`${block.id}-${updatedAt}`}
                    block={block}
                    forceSubmitted={isDone}
                    onComplete={(score) => {
                      if (block.kind === "activity") {
                        setScores((prev) => ({ ...prev, [block.id]: score }));
                      }
                      // Advance currentIndex to track content blocks
                      setCurrentIndex((prev) => Math.max(prev, idx + 1));
                      // Check if all done
                      const newScores = block.kind === "activity"
                        ? { ...scores, [block.id]: score }
                        : scores;
                      const allDone = activities.every((b) =>
                        b.kind === "content" || newScores[b.id] !== undefined
                      );
                      if (allDone) setFinished(true);
                    }}
                  />
                </div>
              );
            })}
          </div>
        </main>
      </div>
    );
  }

  // ── Step-by-step layout ───────────────────────────────────────────────────
  const block = activities[currentIndex];

  // Block not loaded yet
  if (!block && currentIndex < totalCount) {
    return (
      <div className="min-h-screen bg-gray-50 flex items-center justify-center">
        <div className="text-center space-y-3">
          <svg className="w-8 h-8 animate-spin text-blue-500 mx-auto" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
          </svg>
          <p className="text-sm text-gray-500">Loading next activity…</p>
        </div>
      </div>
    );
  }

  if (!block) return null;

  const remaining = totalCount - currentIndex - 1;

  return (
    <div className="min-h-screen bg-gray-50 flex flex-col">
      {bannerBar}

      {/* Top bar */}
      <header className="bg-white border-b border-gray-200 shadow-sm flex-shrink-0">
        <div className="max-w-xl mx-auto px-6 py-4 flex items-center justify-between">
          <div>
            <p className="text-xs text-gray-400">{session.name}{session.group ? ` · ${session.group}` : ""}</p>
            <p className="text-sm font-bold text-gray-800">{lesson.title}</p>
          </div>
          <div className="flex items-center gap-3">
            <RaiseHandButton raised={handRaised} cooldownReadyAt={cooldownReadyAt} onToggle={toggleHand} />
            {connDot}
          </div>
        </div>

        {/* Step indicator */}
        <StepIndicator current={currentIndex} total={totalCount} scores={scores} activities={activities} remaining={remaining} />
      </header>

      {/* Block */}
      <main className="flex-1 flex items-start justify-center px-6 py-10">
        <div className="w-full max-w-xl">
          <BlockRunnerLive
            key={`${block.id}-${updatedAt}`}
            block={block}
            onComplete={(score) => {
              if (block.kind === "activity") {
                setScores((prev) => ({ ...prev, [block.id]: score }));
              }
              const nextIndex = currentIndex + 1;
              if (nextIndex >= totalCount) setFinished(true);
              else setCurrentIndex(nextIndex);
            }}
          />
        </div>
      </main>
    </div>
  );
}

// ── Step indicator (step-by-step mode) ───────────────────────────────────────
function StepIndicator({ current, total, scores, activities, remaining }: {
  current: number;
  total: number;
  scores: Record<string, number | null>;
  activities: LessonBlock[];
  remaining: number;
}) {
  const MAX_PIPS = 20; // beyond this, switch to text-only to avoid overflow

  return (
    <div className="max-w-xl mx-auto px-6 pb-3">
      {/* Text row */}
      <div className="flex items-center justify-between mb-2">
        <span className="text-xs font-semibold text-gray-500">
          Step <span className="text-gray-800 font-black">{current + 1}</span> of <span className="text-gray-800 font-black">{total}</span>
        </span>
        <span className="text-xs text-gray-400">
          {remaining > 0 ? `${remaining} left` : "Last one!"}
        </span>
      </div>

      {/* Pip track — only render if total is manageable */}
      {total <= MAX_PIPS ? (
        <div className="flex items-center gap-1">
          {Array.from({ length: total }).map((_, i) => {
            const block = activities[i];
            const isDone = i < current;
            const isCurrent = i === current;
            const isActivity = block?.kind === "activity";
            const score = isActivity ? scores[(block as ActivityBlock).id] : undefined;
            const correct = score === 100;

            return (
              <div
                key={i}
                className={`flex-1 h-2 rounded-full transition-all duration-300 ${
                  isDone
                    ? correct === false && score !== undefined
                      ? "bg-red-400"      // answered wrong
                      : "bg-green-500"    // done (correct or content)
                    : isCurrent
                    ? "bg-blue-500"       // current
                    : "bg-gray-200"       // upcoming
                }`}
              />
            );
          })}
        </div>
      ) : (
        /* Fallback: smooth fill bar for long lessons */
        <div className="h-2 bg-gray-100 rounded-full overflow-hidden">
          <div
            className="h-full bg-blue-500 rounded-full transition-all duration-500"
            style={{ width: `${((current) / Math.max(total - 1, 1)) * 100}%` }}
          />
        </div>
      )}
    </div>
  );
}

// ── All-at-once counter pill ──────────────────────────────────────────────────
function AllAtOnceCounter({ done, total }: { done: number; total: number }) {
  const pct = total > 0 ? Math.round((done / total) * 100) : 0;
  return (
    <div className="flex items-center gap-1.5 bg-gray-100 rounded-xl px-3 py-1.5">
      <svg className="w-3.5 h-3.5 text-blue-500 flex-shrink-0" viewBox="0 0 24 24" fill="none" stroke="currentColor">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M9 12l2 2 4-4" />
        <circle cx="12" cy="12" r="9" strokeWidth={2} />
      </svg>
      <span className="text-xs font-bold text-gray-700 tabular-nums">{done}/{total}</span>
      <span className="text-xs text-gray-400 tabular-nums">{pct}%</span>
    </div>
  );
}

// ── Raise hand button ─────────────────────────────────────────────────────────
function RaiseHandButton({ raised, cooldownReadyAt, onToggle }: {
  raised: boolean;
  cooldownReadyAt: number | null;
  onToggle: () => void;
}) {
  const [now, setNow] = useState(() => Date.now());

  useEffect(() => {
    if (!cooldownReadyAt || Date.now() >= cooldownReadyAt) return;
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, [cooldownReadyAt]);

  const secondsLeft = cooldownReadyAt ? Math.max(0, Math.ceil((cooldownReadyAt - now) / 1000)) : 0;
  const isCooling = secondsLeft > 0;

  function fmt(s: number) {
    if (s >= 60) return `${Math.ceil(s / 60)}m`;
    return `${s}s`;
  }

  if (isCooling) {
    return (
      <div title={`You can raise your hand again in ${fmt(secondsLeft)}`}
        className="flex items-center gap-1.5 px-3 py-1.5 rounded-xl bg-gray-100 text-gray-400 text-xs font-bold select-none">
        <span className="text-base opacity-40">✋</span>
        <span>Wait {fmt(secondsLeft)}</span>
      </div>
    );
  }

  return (
    <button
      onClick={onToggle}
      title={raised ? "Lower your hand" : "Raise your hand"}
      className={`flex items-center gap-1.5 px-3 py-1.5 rounded-xl text-xs font-bold transition-all ${
        raised
          ? "bg-amber-400 text-white shadow-md shadow-amber-200 scale-105"
          : "bg-gray-100 text-gray-500 hover:bg-amber-50 hover:text-amber-600"
      }`}
    >
      <span className={`text-base ${raised ? "animate-bounce" : ""}`}>✋</span>
      <span>{raised ? "Hand raised" : "Raise hand"}</span>
    </button>
  );
}

// ── Block runner ──────────────────────────────────────────────────────────────
function BlockRunnerLive({ block, onComplete, forceSubmitted }: {
  block: LessonBlock;
  onComplete: (score: number | null) => void;
  forceSubmitted?: boolean;
}) {
  if (block.kind === "content") {
    const plugin = contentRegistry.get(block.type);
    if (!plugin) return <div className="text-red-500 text-sm p-4">Unknown block type: {block.type}</div>;
    return (
      <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8 space-y-6">
        <div className="flex items-center gap-2">
          <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-rose-100 text-rose-700">{plugin.category}</span>
        </div>
        <plugin.Viewer config={block.config} />
        {!forceSubmitted && (
          <button onClick={() => onComplete(null)}
            className="w-full py-3 bg-gray-800 hover:bg-gray-900 text-white font-bold rounded-xl transition-colors">
            Continue →
          </button>
        )}
        {forceSubmitted && (
          <div className="text-center text-sm text-green-600 font-semibold">✓ Completed</div>
        )}
      </div>
    );
  }

  return <ActivityRunnerLive block={block as ActivityBlock} onComplete={onComplete} forceSubmitted={forceSubmitted} />;
}

// ── Activity runner ───────────────────────────────────────────────────────────
const BADGE: Record<string, { bg: string; text: string }> = {
  Quiz:  { bg: "bg-blue-100",  text: "text-blue-700" },
  Code:  { bg: "bg-amber-100", text: "text-amber-700" },
  Game:  { bg: "bg-green-100", text: "text-green-700" },
};

function ActivityRunnerLive({ block, onComplete, forceSubmitted }: {
  block: ActivityBlock;
  onComplete: (score: number | null) => void;
  forceSubmitted?: boolean;
}) {
  const plugin = registry.get(block.type);
  const [state, setState] = useState(() => plugin?.defaultState() ?? {});
  const [submitted, setSubmitted] = useState(forceSubmitted ?? false);

  if (!plugin) return <div className="text-red-500 text-sm p-4">Unknown block type: {block.type}</div>;

  const bd = BADGE[plugin.category] ?? { bg: "bg-gray-100", text: "text-gray-600" };

  function handleSubmit() {
    if (!plugin!.isComplete(state) || submitted) return;
    setSubmitted(true);
    const score = plugin!.getScore(block.config, state);
    setTimeout(() => onComplete(score), 1400);
  }

  return (
    <div className="bg-white rounded-2xl shadow-sm border border-gray-200 p-8 space-y-6">
      <div className="flex items-center gap-2">
        <span className={`text-xs font-bold px-2 py-0.5 rounded-md ${bd.bg} ${bd.text}`}>{plugin.category}</span>
        <span className="text-xs text-gray-400">{block.points} points</span>
      </div>
      <plugin.Player config={block.config} state={state} onChange={setState} submitted={submitted} />
      {!submitted ? (
        <button
          onClick={handleSubmit}
          disabled={!plugin.isComplete(state)}
          className="w-full py-3 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed text-white font-bold rounded-xl transition-colors"
        >
          Submit Answer
        </button>
      ) : (
        <div className="text-center text-sm text-gray-400 animate-pulse">Moving on…</div>
      )}
    </div>
  );
}
