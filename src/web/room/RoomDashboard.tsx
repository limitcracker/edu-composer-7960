import { useState, useEffect, useCallback, useRef } from "react";
import { api, ApiError } from "../lib/api";
import { useRoomSocket, type StudentWsInfo, type HandEntry } from "../lib/useRoomSocket";
import type { RoomStudent } from "../lib/roomTypes";
import type { Lesson } from "../lib/types";
import { MockStudent } from "./MockStudent";

interface Props {
  roomId: string;
  pin: string;
  teacherToken: string;
  lesson: Lesson;
  onClose: () => void;
  onPushUpdate: () => void;
}

function pct(s: RoomStudent, total: number) {
  return s.finished ? 100 : total > 0 ? Math.round((s.currentIndex / total) * 100) : 0;
}
function barColor(p: number, finished: boolean) {
  if (finished) return "bg-green-500";
  if (p >= 60) return "bg-blue-500";
  if (p >= 30) return "bg-amber-400";
  return "bg-gray-300";
}

export function RoomDashboard({ roomId, pin, teacherToken, lesson, onClose, onPushUpdate }: Props) {
  const [students, setStudents] = useState<RoomStudent[]>([]);
  const [connected, setConnected] = useState(false);
  const [closing, setClosing] = useState(false);
  const [closeError, setCloseError] = useState("");
  const [hands, setHands] = useState<HandEntry[]>([]);
  const [showMock, setShowMock] = useState(false);
  // Track last activity time per student (WS update or join) for the active indicator
  const lastSeenRef = useRef<Map<string, number>>(new Map());
  const total = lesson.activities.length;

  function applyRoomSnapshot(r: Awaited<ReturnType<typeof api.getRoom>>) {
    const now = Date.now();
    r.students.forEach((s) => {
      if (s.active && !lastSeenRef.current.has(s.id)) {
        lastSeenRef.current.set(s.id, now);
      }
    });
    setStudents((prev) => {
      // REST is the source of truth for the list; WS updates are overlaid on top
      // Keep any WS-only fields (active flag from ref) but always merge REST data
      const byId = new Map(prev.map((s) => [s.id, s]));
      r.students.forEach((s) => {
        const existing = byId.get(s.id);
        // If WS gave us a more recent update, keep WS data; otherwise use REST
        const wsSeenAt = lastSeenRef.current.get(s.id) ?? 0;
        const fromJoin = s.joinedAt;
        if (!existing || wsSeenAt <= fromJoin) {
          byId.set(s.id, s);
        }
      });
      // Also add any brand-new students from REST not seen via WS yet
      r.students.forEach((s) => { if (!byId.has(s.id)) byId.set(s.id, s); });
      return Array.from(byId.values());
    });
  }

  // Load immediately + poll every 5s — fast enough to catch joiners without hammering
  useEffect(() => {
    const poll = () => api.getRoom(roomId, teacherToken).then(applyRoomSnapshot).catch(() => {});
    poll();
    const t = setInterval(poll, 5_000);
    return () => clearInterval(t);
  }, [roomId, teacherToken]);

  // Re-evaluate active every 15s based on lastSeenAt (30s window)
  useEffect(() => {
    const t = setInterval(() => {
      const cutoff = Date.now() - 30_000;
      setStudents((prev) =>
        prev.map((s) => ({ ...s, active: (lastSeenRef.current.get(s.id) ?? s.joinedAt) > cutoff }))
      );
    }, 15_000);
    return () => clearInterval(t);
  }, []);

  const handleMsg = useCallback((msg: any) => {
    if (msg.type === "student_update") {
      const su = msg.student as StudentWsInfo;
      lastSeenRef.current.set(su.id, Date.now());
      setStudents((prev) => {
        const idx = prev.findIndex((s) => s.id === su.id);
        if (idx === -1) return [...prev, { ...su }];
        const updated = [...prev];
        updated[idx] = { ...su };
        return updated;
      });
    }
    if (msg.type === "hands_update") {
      setHands(msg.hands as HandEntry[]);
    }
  }, []);

  const { send } = useRoomSocket({
    roomId, role: "teacher", token: teacherToken,
    onMessage: handleMsg,
    onOpen: () => setConnected(true),
    onClose: () => setConnected(false),
  });

  function dismissHand(studentId: string) {
    send({ type: "lower_hand", studentId });
    setHands((prev) => prev.filter((h) => h.studentId !== studentId));
  }

  function dismissAll() {
    hands.forEach((h) => send({ type: "lower_hand", studentId: h.studentId }));
    setHands([]);
  }

  async function handleCloseRoom() {
    setClosing(true);
    setCloseError("");
    try {
      await api.closeRoom(roomId, teacherToken);
    } catch (err) {
      // The room is still open, so say why the close failed and let the teacher
      // try again instead of leaving the button doing nothing.
      setCloseError(
        err instanceof ApiError && err.status >= 400 && err.status < 500
          ? "This browser is no longer authorised to close the room."
          : "Could not close the room. Check the connection and try again."
      );
      setClosing(false);
      return;
    }
    onClose();
  }

  const active = students.filter((s) => s.active);
  const finished = students.filter((s) => s.finished);
  const avgScore = (() => {
    if (!finished.length) return null;
    const avgs = finished.map((s) => {
      const vals = Object.values(s.scores).filter((v) => v !== null) as number[];
      return vals.length ? vals.reduce((a, b) => a + b, 0) / vals.length : 0;
    });
    return Math.round(avgs.reduce((a, b) => a + b, 0) / avgs.length);
  })();

  const groups = students.reduce<Record<string, RoomStudent[]>>((acc, s) => {
    const g = s.group || "—";
    if (!acc[g]) acc[g] = [];
    acc[g].push(s);
    return acc;
  }, {});
  const hasGroups = Object.keys(groups).some((g) => g !== "—");

  return (
    <div className="fixed inset-0 bg-black/50 backdrop-blur-sm flex items-center justify-center z-50 p-4">
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden">

        {/* Header */}
        <div className="px-6 py-5 border-b border-gray-100 flex items-start justify-between gap-4 flex-shrink-0">
          <div>
            <div className="flex items-center gap-2 mb-1">
              <span className={`w-2 h-2 rounded-full ${connected ? "bg-green-500 animate-pulse" : "bg-gray-400"}`} />
              <span className={`text-xs font-semibold uppercase tracking-wider ${connected ? "text-green-600" : "text-gray-500"}`}>
                {connected ? "Live" : "Connecting…"}
              </span>
            </div>
            <h2 className="text-lg font-bold text-gray-900">{lesson.title}</h2>
            <p className="text-xs text-gray-400 mt-0.5">{total} activities</p>
          </div>
          <div className="flex-shrink-0 text-center bg-gray-900 text-white rounded-2xl px-5 py-3 min-w-[120px]">
            <p className="text-[10px] font-bold text-gray-400 uppercase tracking-widest mb-0.5">Room Pin</p>
            <p className="text-4xl font-black tracking-[0.2em] font-mono">{pin}</p>
            <p className="text-[10px] text-gray-500 mt-1">runable.site/join</p>
          </div>
        </div>

        {/* Stats */}
        <div className="grid grid-cols-3 divide-x divide-gray-100 border-b border-gray-100 flex-shrink-0">
          <Stat value={students.length} label="Joined" />
          <Stat value={active.length} label="Active" color="text-blue-600" />
          <Stat value={finished.length} label={`Done${avgScore !== null ? ` · ${avgScore}%` : ""}`} color="text-green-600" />
        </div>

        {/* Raised hands queue */}
        {hands.length > 0 && (
          <div className="flex-shrink-0 bg-amber-50 border-b border-amber-200 px-6 py-4">
            <div className="flex items-center justify-between mb-3">
              <div className="flex items-center gap-2">
                <span className="text-base">✋</span>
                <span className="text-sm font-bold text-amber-800">
                  {hands.length} student{hands.length !== 1 ? "s" : ""} need help
                </span>
              </div>
              <button
                onClick={dismissAll}
                className="text-xs font-semibold text-amber-700 hover:text-amber-900 underline underline-offset-2 transition-colors"
              >
                Dismiss all
              </button>
            </div>
            <div className="flex flex-col gap-2">
              {hands.map((h, i) => (
                <HandRow key={h.studentId} hand={h} position={i + 1} onDismiss={() => dismissHand(h.studentId)} />
              ))}
            </div>
          </div>
        )}

        {/* Student list */}
        <div className="flex-1 overflow-y-auto px-6 py-4">
          {students.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-14 text-center">
              <div className="w-12 h-12 rounded-full bg-gray-100 flex items-center justify-center mb-3">
                <svg className="w-6 h-6 text-gray-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
                </svg>
              </div>
              <p className="text-sm font-semibold text-gray-500">Waiting for students…</p>
              <p className="text-xs text-gray-400 mt-1">
                Share pin <span className="font-black font-mono text-gray-900">{pin}</span>
              </p>
            </div>
          ) : hasGroups ? (
            Object.entries(groups).sort().map(([g, ss]) => (
              <div key={g} className="mb-5">
                <p className="text-xs font-bold text-gray-400 uppercase tracking-widest mb-2">{g}</p>
                <div className="space-y-2">
                  {ss.sort((a, b) => b.currentIndex - a.currentIndex).map((s) => (
                    <StudentRow key={s.id} s={s} total={total} handPosition={hands.findIndex((h) => h.studentId === s.id)} />
                  ))}
                </div>
              </div>
            ))
          ) : (
            <div className="space-y-2">
              {students.sort((a, b) => b.currentIndex - a.currentIndex).map((s) => (
                <StudentRow key={s.id} s={s} total={total} handPosition={hands.findIndex((h) => h.studentId === s.id)} />
              ))}
            </div>
          )}
        </div>

        {closeError && (
          <div className="px-6 py-3 bg-red-50 border-t border-red-200 flex-shrink-0">
            <p className="text-sm text-red-700">{closeError}</p>
          </div>
        )}

        {/* Footer */}
        <div className="px-6 pb-5 pt-4 border-t border-gray-100 flex gap-3 flex-shrink-0">
          <button
            onClick={handleCloseRoom}
            disabled={closing}
            className="flex items-center gap-1.5 px-4 py-2.5 border border-red-200 text-red-600 hover:bg-red-50 font-semibold rounded-xl transition-colors text-sm"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
            Close Room
          </button>
          <button
            onClick={() => setShowMock((v) => !v)}
            className={`flex items-center gap-1.5 px-4 py-2.5 border font-semibold rounded-xl transition-colors text-sm ${
              showMock
                ? "border-amber-300 bg-amber-50 text-amber-700"
                : "border-gray-200 text-gray-600 hover:bg-gray-50"
            }`}
            title="Spawn a mock student to test the room"
          >
            🤖
            {showMock ? "Hide mock" : "Mock"}
          </button>
          <button
            onClick={onPushUpdate}
            className="flex-1 flex items-center justify-center gap-1.5 px-4 py-2.5 bg-blue-600 hover:bg-blue-700 text-white font-bold rounded-xl transition-colors text-sm"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l-4-4m0 0L8 8m4-4v12" />
            </svg>
            Push Update
          </button>
        </div>
      </div>

      {/* Mock student panel */}
      {showMock && (
        <MockStudent pin={pin} onClose={() => setShowMock(false)} />
      )}
    </div>
  );
}

// ── Hand queue row ────────────────────────────────────────────────────────────
function HandRow({ hand, position, onDismiss }: { hand: HandEntry; position: number; onDismiss: () => void }) {
  return (
    <div className="flex items-center gap-3 bg-white border border-amber-200 rounded-xl px-4 py-2.5 shadow-sm">
      {/* Position bubble */}
      <span className="w-7 h-7 rounded-full bg-amber-400 text-white text-xs font-black flex items-center justify-center flex-shrink-0">
        {position}
      </span>
      <span className="text-sm font-semibold text-gray-800 flex-1">{hand.name}</span>
      <button
        onClick={onDismiss}
        className="flex items-center gap-1 px-2.5 py-1 bg-amber-100 hover:bg-amber-200 text-amber-800 text-xs font-bold rounded-lg transition-colors"
      >
        <svg className="w-3 h-3" fill="none" stroke="currentColor" viewBox="0 0 24 24">
          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M5 13l4 4L19 7" />
        </svg>
        Done
      </button>
    </div>
  );
}

// ── Student list row ──────────────────────────────────────────────────────────
function StudentRow({ s, total, handPosition }: { s: RoomStudent; total: number; handPosition: number }) {
  const p = pct(s, total);
  const scoreVals = Object.values(s.scores).filter((v) => v !== null) as number[];
  const avg = scoreVals.length ? Math.round(scoreVals.reduce((a, b) => a + b, 0) / scoreVals.length) : null;
  const hasHand = handPosition >= 0;

  return (
    <div className={`flex items-center gap-3 px-4 py-3 rounded-xl border transition-all ${
      hasHand ? "border-amber-300 bg-amber-50" : s.active ? "border-gray-200 bg-white" : "border-gray-100 bg-gray-50 opacity-50"
    }`}>
      <div className="relative w-8 h-8 flex-shrink-0">
        <div className="w-8 h-8 rounded-full bg-blue-100 text-blue-700 text-sm font-black flex items-center justify-center">
          {s.name.charAt(0).toUpperCase()}
        </div>
        {/* Hand position bubble overlaid on avatar */}
        {hasHand && (
          <span className="absolute -top-1 -right-1 w-4 h-4 rounded-full bg-amber-400 text-white text-[9px] font-black flex items-center justify-center">
            {handPosition + 1}
          </span>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <div className="flex items-center gap-1.5 flex-wrap">
          <span className="text-sm font-semibold text-gray-800 truncate">{s.name}</span>
          {s.group && <span className="text-xs text-gray-400 bg-gray-100 px-1.5 py-0.5 rounded font-medium">{s.group}</span>}
          {s.finished && <span className="text-xs bg-green-100 text-green-700 px-1.5 py-0.5 rounded font-bold">Done</span>}
          {!s.active && <span className="text-xs text-gray-400">(away)</span>}
          {hasHand && <span className="text-xs bg-amber-100 text-amber-700 px-1.5 py-0.5 rounded font-bold">✋ #{handPosition + 1}</span>}
        </div>
        <div className="mt-1.5 flex items-center gap-2">
          <div className="flex-1 h-1.5 bg-gray-100 rounded-full overflow-hidden">
            <div className={`h-full rounded-full transition-all duration-300 ${barColor(p, s.finished)}`} style={{ width: `${p}%` }} />
          </div>
          <span className="text-xs text-gray-400 flex-shrink-0 tabular-nums">
            {s.finished ? "✓" : `${s.currentIndex}/${total}`}
          </span>
        </div>
      </div>
      {avg !== null && (
        <span className={`text-sm font-black flex-shrink-0 tabular-nums ${avg >= 70 ? "text-green-600" : avg >= 40 ? "text-amber-500" : "text-red-500"}`}>
          {avg}%
        </span>
      )}
    </div>
  );
}

function Stat({ value, label, color = "text-gray-900" }: { value: number | string; label: string; color?: string }) {
  return (
    <div className="px-5 py-4 text-center">
      <p className={`text-2xl font-black ${color}`}>{value}</p>
      <p className="text-xs text-gray-400 mt-0.5">{label}</p>
    </div>
  );
}
