import { useState, useEffect } from "react";
import { LessonBuilder } from "../composer/LessonBuilder";
import { LessonPlayer } from "../player/LessonPlayer";
import { JoinRoom } from "../room/JoinRoom";
import { StudentPlayer } from "../room/StudentPlayer";
import { api } from "../lib/api";
import { clearRoomFromStorage, discardLegacyRoom, loadRoomFromStorage } from "../lib/roomStorage";
import type { StudentSession } from "../lib/roomTypes";

type View = "home" | "builder" | "preview" | "join" | "play";

export default function Index() {
  const [view, setView] = useState<View>("home");
  const [session, setSession] = useState<(StudentSession & { updatedAt: number }) | null>(null);
  // Active room banner on home page
  const [activeRoom, setActiveRoom] = useState<{ id: string; pin: string; title: string } | null>(null);

  useEffect(() => {
    if (view !== "home") return;
    const stored = loadRoomFromStorage();
    if (!stored) return;
    if (!stored.teacherToken) {
      // A room saved before teacher tokens existed has no owner, so it can
      // never be controlled again. Close it instead of leaving it live.
      void discardLegacyRoom(stored);
      setActiveRoom(null);
      return;
    }
    api.getRoom(stored.id, stored.teacherToken).then((r) => {
      if (r.isActive) setActiveRoom({ id: stored.id, pin: stored.pin, title: r.lessonTitle });
      else { clearRoomFromStorage(); setActiveRoom(null); }
    }).catch(() => {});
  }, [view]);

  if (view === "preview") {
    return <LessonPlayer onBack={() => setView("builder")} />;
  }

  if (view === "builder") {
    return (
      <LessonBuilder
        onPreview={() => setView("preview")}
        onBack={() => setView("home")}
      />
    );
  }

  if (view === "join") {
    if (session) {
      return <StudentPlayer session={session} onLeave={() => { setSession(null); setView("home"); }} />;
    }
    return (
      <JoinRoom
        onJoined={(s) => { setSession(s); setView("play"); }}
        onBack={() => setView("home")}
      />
    );
  }

  if (view === "play" && session) {
    return <StudentPlayer session={session} onLeave={() => { setSession(null); setView("home"); }} />;
  }

  // ── Landing ──────────────────────────────────────────────────────────────────
  return (
    <div className="min-h-screen bg-gradient-to-br from-slate-50 via-blue-50 to-indigo-100 flex flex-col items-center justify-center p-6">
      {/* Logo */}
      <div className="mb-10 text-center">
        <div className="w-16 h-16 rounded-2xl bg-blue-600 flex items-center justify-center mx-auto mb-4 shadow-lg shadow-blue-200">
          <svg className="w-9 h-9 text-white" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.8}
              d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
          </svg>
        </div>
        <h1 className="text-3xl font-black text-gray-900 tracking-tight">EduComposer</h1>
        <p className="text-gray-500 mt-1 text-sm">Interactive lesson builder for CS teachers</p>
      </div>

      {/* Active room banner — shown if teacher has a live room and comes back to home */}
      {activeRoom && (
        <div className="w-full max-w-lg mb-5">
          <div className="flex items-center gap-3 bg-green-50 border-2 border-green-200 rounded-2xl px-5 py-4">
            <span className="w-2.5 h-2.5 rounded-full bg-green-500 animate-pulse flex-shrink-0" />
            <div className="flex-1 min-w-0">
              <p className="text-sm font-bold text-green-900 truncate">{activeRoom.title}</p>
              <p className="text-xs text-green-600 mt-0.5">Room <span className="font-black font-mono">{activeRoom.pin}</span> is still live</p>
            </div>
            <button
              onClick={() => setView("builder")}
              className="flex-shrink-0 px-4 py-2 bg-green-600 hover:bg-green-700 text-white text-xs font-bold rounded-xl transition-colors"
            >
              Rejoin →
            </button>
          </div>
        </div>
      )}

      {/* Role cards */}
      <div className="flex flex-col sm:flex-row gap-4 w-full max-w-lg">
        {/* Teacher */}
        <button
          onClick={() => setView("builder")}
          className="flex-1 group bg-white hover:bg-blue-600 border-2 border-gray-200 hover:border-blue-600 rounded-2xl p-7 text-left transition-all duration-200 shadow-sm hover:shadow-xl hover:shadow-blue-200 cursor-pointer"
        >
          <div className="w-12 h-12 rounded-xl bg-blue-100 group-hover:bg-blue-500 flex items-center justify-center mb-4 transition-colors">
            <svg className="w-6 h-6 text-blue-600 group-hover:text-white transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
            </svg>
          </div>
          <p className="text-lg font-black text-gray-900 group-hover:text-white transition-colors">I'm a Teacher</p>
          <p className="text-sm text-gray-500 group-hover:text-blue-100 mt-1 transition-colors">Build lessons, publish to a room, track students live</p>
        </button>

        {/* Student */}
        <button
          onClick={() => setView("join")}
          className="flex-1 group bg-white hover:bg-indigo-600 border-2 border-gray-200 hover:border-indigo-600 rounded-2xl p-7 text-left transition-all duration-200 shadow-sm hover:shadow-xl hover:shadow-indigo-200 cursor-pointer"
        >
          <div className="w-12 h-12 rounded-xl bg-indigo-100 group-hover:bg-indigo-500 flex items-center justify-center mb-4 transition-colors">
            <svg className="w-6 h-6 text-indigo-600 group-hover:text-white transition-colors" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2}
                d="M12 4.354a4 4 0 110 5.292M15 21H3v-1a6 6 0 0112 0v1zm0 0h6v-1a6 6 0 00-9-5.197M13 7a4 4 0 11-8 0 4 4 0 018 0z" />
            </svg>
          </div>
          <p className="text-lg font-black text-gray-900 group-hover:text-white transition-colors">I'm a Student</p>
          <p className="text-sm text-gray-500 group-hover:text-indigo-100 mt-1 transition-colors">Enter a room pin to join your teacher's lesson</p>
        </button>
      </div>
    </div>
  );
}
