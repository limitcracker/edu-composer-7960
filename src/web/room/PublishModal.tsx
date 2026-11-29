import { useState } from "react";
import { api } from "../lib/api";
import type { Lesson } from "../lib/types";
import { Modal } from "../components/Modal";

interface Props {
  lesson: Lesson;
  existingRoomId?: string;
  existingPin?: string;
  existingRoomToken?: string;
  onPublished: (roomId: string, pin: string, teacherToken?: string) => void;
  onClose: () => void;
}

export function PublishModal({ lesson, existingRoomId, existingPin, existingRoomToken, onPublished, onClose }: Props) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [resetStudents, setResetStudents] = useState(false);
  const isUpdate = Boolean(existingRoomId);

  async function handlePublish() {
    setLoading(true);
    setError("");
    try {
      if (isUpdate && existingRoomId) {
        await api.updateRoom(existingRoomId, existingRoomToken!, lesson, resetStudents);
        onPublished(existingRoomId, existingPin!, existingRoomToken);
      } else {
        const { id, pin, teacherToken } = await api.publishRoom(lesson);
        onPublished(id, pin, teacherToken);
      }
    } catch (e: any) {
      setError(e.message ?? "Something went wrong");
      setLoading(false);
    }
  }

  return (
    <Modal onClose={onClose}>
      <div className="bg-white rounded-2xl shadow-2xl w-full max-w-md overflow-hidden">
        {/* Header */}
        <div className="px-6 py-5 border-b border-gray-100">
          <h2 className="text-lg font-bold text-gray-900">
            {isUpdate ? "Update Live Room" : "Publish to Room"}
          </h2>
          <p className="text-sm text-gray-500 mt-0.5">
            {isUpdate
              ? "Push updated lesson content to students already in the room."
              : "Create a live room students can join with a 4-digit pin."}
          </p>
        </div>

        <div className="px-6 py-5 space-y-4">
          {/* Lesson summary */}
          <div className="flex items-center gap-3 p-3 rounded-xl bg-blue-50 border border-blue-100">
            <div className="w-9 h-9 rounded-lg bg-blue-100 flex items-center justify-center flex-shrink-0">
              <svg className="w-5 h-5 text-blue-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6.253v13m0-13C10.832 5.477 9.246 5 7.5 5S4.168 5.477 3 6.253v13C4.168 18.477 5.754 18 7.5 18s3.332.477 4.5 1.253m0-13C13.168 5.477 14.754 5 16.5 5c1.747 0 3.332.477 4.5 1.253v13C19.832 18.477 18.247 18 16.5 18c-1.746 0-3.332.477-4.5 1.253" />
              </svg>
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-gray-800 truncate">{lesson.title || "Untitled Lesson"}</p>
              <p className="text-xs text-blue-600 mt-0.5">{lesson.activities.length} activities</p>
            </div>
          </div>

          {/* Update options */}
          {isUpdate && (
            <div className="space-y-2">
              <p className="text-xs font-semibold text-gray-500 uppercase tracking-wider">Update behaviour</p>
              <label className="flex items-start gap-3 p-3 rounded-xl border-2 cursor-pointer transition-colors border-gray-200 hover:border-gray-300">
                <input
                  type="radio"
                  name="reset"
                  checked={!resetStudents}
                  onChange={() => setResetStudents(false)}
                  className="mt-0.5"
                />
                <div>
                  <p className="text-sm font-medium text-gray-800">Soft update</p>
                  <p className="text-xs text-gray-500 mt-0.5">Students get new content; keep their current position and answers.</p>
                </div>
              </label>
              <label className="flex items-start gap-3 p-3 rounded-xl border-2 cursor-pointer transition-colors border-gray-200 hover:border-gray-300">
                <input
                  type="radio"
                  name="reset"
                  checked={resetStudents}
                  onChange={() => setResetStudents(true)}
                  className="mt-0.5"
                />
                <div>
                  <p className="text-sm font-medium text-gray-800">Hard reset</p>
                  <p className="text-xs text-gray-500 mt-0.5">Reset all students to activity 1 and clear all scores.</p>
                </div>
              </label>
            </div>
          )}

          {error && (
            <p className="text-sm text-red-500 bg-red-50 px-3 py-2 rounded-lg">{error}</p>
          )}
        </div>

        {/* Footer */}
        <div className="px-6 pb-5 flex gap-3">
          <button
            onClick={onClose}
            className="flex-1 py-2.5 px-4 border border-gray-200 text-gray-700 font-semibold rounded-xl hover:bg-gray-50 transition-colors text-sm"
          >
            Cancel
          </button>
          <button
            onClick={handlePublish}
            disabled={loading}
            className="flex-1 py-2.5 px-4 bg-blue-600 hover:bg-blue-700 disabled:bg-blue-400 text-white font-semibold rounded-xl transition-colors text-sm flex items-center justify-center gap-2"
          >
            {loading ? (
              <svg className="w-4 h-4 animate-spin" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"/>
                <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"/>
              </svg>
            ) : (
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 3h4a2 2 0 012 2v14a2 2 0 01-2 2h-4M10 17l5-5-5-5M15 12H3" />
              </svg>
            )}
            {loading ? "Publishing…" : isUpdate ? "Push Update" : "Publish"}
          </button>
        </div>
      </div>
    </Modal>
  );
}
