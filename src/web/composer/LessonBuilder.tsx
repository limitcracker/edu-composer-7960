import { useState, useEffect } from "react";
import { GutenbergCanvas } from "./GutenbergCanvas";
import { useLessonStore } from "../useLesson";
import { PublishModal } from "../room/PublishModal";
import { RoomDashboard } from "../room/RoomDashboard";
import { AISettingsModal } from "./AISettingsModal";
import { exportLesson, openFilePicker, parseImport } from "../lib/lessonIO";
import { api, ApiError } from "../lib/api";
import { clearRoomFromStorage, discardLegacyRoom, loadRoomFromStorage, saveRoomToStorage } from "../lib/roomStorage";


interface Props {
  onPreview: () => void;
  onBack: () => void;
}

export function LessonBuilder({ onPreview, onBack }: Props) {
  const { lesson, setTitle, setFlow, importLesson } = useLessonStore();
  const [notice, setNotice] = useState("");

  const [showPublish, setShowPublish] = useState(false);
  const [showAISettings, setShowAISettings] = useState(false);
  const [roomId, setRoomId] = useState<string | null>(null);
  const [roomPin, setRoomPin] = useState<string | null>(null);
  const [roomToken, setRoomToken] = useState<string | null>(null);
  const [showDashboard, setShowDashboard] = useState(false);

  const isPublished = Boolean(roomId);

  // On mount, restore any previously active room from localStorage
  useEffect(() => {
    const stored = loadRoomFromStorage();
    if (!stored) return;
    if (!stored.teacherToken) {
      // The home page discards such a room on mount, so this covers a builder
      // opened without that effect having run.
      void discardLegacyRoom(stored).then(setNotice);
      return;
    }
    // Verify it still exists on the server before restoring
    const token = stored.teacherToken;
    api.getRoom(stored.id, token)
      .then((r) => {
        if (r.isActive) {
          setRoomId(stored.id);
          setRoomPin(stored.pin);
          setRoomToken(token);
        } else {
          clearRoomFromStorage();
        }
      })
      .catch((err) => {
        // A failed lookup says nothing about the token, so the saved room stays
        // and can be restored when the server answers again. Only a definite
        // rejection or a missing room means the credential is no longer usable.
        if (err instanceof ApiError && (err.status === 403 || err.status === 404)) {
          clearRoomFromStorage();
          setNotice("The saved room is no longer available. Publish again to get a room you can manage.");
        } else {
          setNotice("Could not reach the room service. The saved room is kept and will load when the connection returns.");
        }
      });
  }, []);

  function handlePublished(id: string, pin: string, teacherToken?: string) {
    const token = teacherToken ?? roomToken;
    if (!token) return;
    setRoomId(id);
    setRoomPin(pin);
    setRoomToken(token);
    saveRoomToStorage(id, pin, token);
    setShowPublish(false);
    setShowDashboard(true);
  }

  function handleCloseRoom() {
    setShowDashboard(false);
    setRoomId(null);
    setRoomPin(null);
    setRoomToken(null);
    clearRoomFromStorage();
  }

  return (
    <div className="flex h-screen flex-col bg-gray-50 overflow-hidden">
      {/* ── Top bar ── */}
      <header className="flex items-center gap-4 px-6 py-3.5 bg-white border-b border-gray-200 shadow-sm flex-shrink-0 z-10">
        <div className="flex items-center gap-2 flex-1 min-w-0">
          <svg className="w-5 h-5 text-blue-600 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
          </svg>
          <button onClick={onBack} className="flex-shrink-0 p-1.5 rounded-lg hover:bg-gray-100 text-gray-400 hover:text-gray-600 transition-colors" title="Back to home">
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 19l-7-7 7-7" />
            </svg>
          </button>
          <span className="text-xs font-bold text-gray-400 uppercase tracking-widest flex-shrink-0">Lesson</span>
          <input
            className="flex-1 min-w-0 text-lg font-bold text-gray-900 bg-transparent border-none outline-none focus:ring-0 truncate placeholder-gray-300"
            value={lesson.title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Untitled Lesson"
          />
        </div>

        <div className="flex items-center gap-2 flex-shrink-0">
          <span className="text-xs text-gray-400 font-medium">
            {lesson.activities.length} block{lesson.activities.length !== 1 ? "s" : ""}
          </span>

          {/* Flow toggle */}
          <div className="flex items-center gap-0.5 bg-gray-100 rounded-lg p-0.5">
            <button
              onClick={() => setFlow("step-by-step")}
              title="Step-by-step: one block at a time"
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-all ${
                lesson.flow === "step-by-step"
                  ? "bg-white text-gray-800 shadow-sm"
                  : "text-gray-400 hover:text-gray-600"
              }`}
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 5l7 7-7 7" />
              </svg>
              Step
            </button>
            <button
              onClick={() => setFlow("all-at-once")}
              title="All at once: scroll through all blocks"
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-md text-xs font-semibold transition-all ${
                lesson.flow === "all-at-once"
                  ? "bg-white text-gray-800 shadow-sm"
                  : "text-gray-400 hover:text-gray-600"
              }`}
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 10h16M4 14h16M4 18h16" />
              </svg>
              All
            </button>
          </div>

          {/* Export */}
          <button
            onClick={() => exportLesson(lesson)}
            title="Export lesson as JSON"
            className="flex items-center gap-1.5 px-3 py-2 border border-gray-200 text-gray-600 hover:bg-gray-50 text-sm font-semibold rounded-lg transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-4l-4 4m0 0l-4-4m4 4V4" />
            </svg>
            Export
          </button>

          {/* Import */}
          <button
            onClick={async () => {
              setNotice("");
              try {
                const raw = await openFilePicker();
                const result = parseImport(raw);
                if (!result.ok) { setNotice(result.error); return; }
                importLesson(result.lesson);
              } catch { /* user cancelled */ }
            }}
            title="Import lesson from JSON"
            className="flex items-center gap-1.5 px-3 py-2 border border-gray-200 text-gray-600 hover:bg-gray-50 text-sm font-semibold rounded-lg transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1m-4-8l4-4m0 0l4 4m-4-4v12" />
            </svg>
            Import
          </button>

          {/* AI Settings */}
          <button
            onClick={() => setShowAISettings(true)}
            title="AI Settings — configure your own key/model"
            className="flex items-center gap-1.5 px-3 py-2 border border-gray-200 text-purple-600 hover:bg-purple-50 hover:border-purple-200 text-sm font-semibold rounded-lg transition-colors"
          >
            <span className="text-base leading-none">✦</span>
            AI
          </button>

          {/* Preview */}
          <button
            onClick={onPreview}
            disabled={lesson.activities.length === 0}
            className="flex items-center gap-1.5 px-3 py-2 border border-gray-200 text-gray-600 hover:bg-gray-50 disabled:opacity-40 disabled:cursor-not-allowed text-sm font-semibold rounded-lg transition-colors"
          >
            <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M14.752 11.168l-3.197-2.132A1 1 0 0010 9.87v4.263a1 1 0 001.555.832l3.197-2.132a1 1 0 000-1.664z" />
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
            </svg>
            Preview
          </button>

          {/* Publish / Room button */}
          {isPublished ? (
            <button
              onClick={() => setShowDashboard(true)}
              className="flex items-center gap-1.5 px-3 py-2 bg-green-600 hover:bg-green-700 text-white text-sm font-bold rounded-lg transition-colors shadow-sm"
            >
              <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
              Room {roomPin}
            </button>
          ) : (
            <button
              onClick={() => setShowPublish(true)}
              disabled={lesson.activities.length === 0}
              className="flex items-center gap-1.5 px-3 py-2 bg-blue-600 hover:bg-blue-700 disabled:bg-gray-200 disabled:text-gray-400 disabled:cursor-not-allowed text-white text-sm font-bold rounded-lg transition-colors shadow-sm"
            >
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 3h4a2 2 0 012 2v14a2 2 0 01-2 2h-4M10 17l5-5-5-5M15 12H3" />
              </svg>
              Publish
            </button>
          )}
        </div>
      </header>

      {/* ── Canvas ── */}
      <div className="flex-1 overflow-hidden">
        <GutenbergCanvas />
      </div>

      {/* ── Import error toast ── */}
      {notice && (
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 z-50 flex items-center gap-3 bg-red-600 text-white text-sm font-semibold px-4 py-3 rounded-xl shadow-lg">
          <svg className="w-4 h-4 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z" />
          </svg>
          {notice}
          <button onClick={() => setNotice("")} className="ml-1 hover:opacity-70">✕</button>
        </div>
      )}

      {/* ── Modals ── */}
      {showAISettings && <AISettingsModal onClose={() => setShowAISettings(false)} />}

      {showPublish && (
        <PublishModal
          lesson={lesson}
          existingRoomId={roomId ?? undefined}
          existingPin={roomPin ?? undefined}
          existingRoomToken={roomToken ?? undefined}
          onPublished={handlePublished}
          onClose={() => setShowPublish(false)}
        />
      )}

      {showDashboard && roomId && roomPin && roomToken && (
        <RoomDashboard
          roomId={roomId}
          pin={roomPin}
          teacherToken={roomToken}
          lesson={lesson}
          onClose={handleCloseRoom}
          onPushUpdate={() => {
            setShowDashboard(false);
            setShowPublish(true);
          }}
        />
      )}
    </div>
  );
}
