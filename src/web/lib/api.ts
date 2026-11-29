import type { Lesson } from "./types";
import type { RoomState, StudentSession } from "./roomTypes";

const BASE = "/api";

// Carries the HTTP status so a caller can tell a definite rejection from a
// lookup that failed for a reason unrelated to the credential.
export class ApiError extends Error {
  constructor(message: string, readonly status: number) {
    super(message);
  }
}

// Teacher routes are authorised by the token issued once when the room is
// created; a browser cannot show a header on a WebSocket, so the socket hook
// passes the same token in the query string.
function teacherHeaders(teacherToken: string): HeadersInit {
  return { "Content-Type": "application/json", Authorization: `Bearer ${teacherToken}` };
}

export const api = {
  // ── Teacher ─────────────────────────────────────────────────────────────────
  async publishRoom(lesson: Lesson): Promise<{ id: string; pin: string; teacherToken: string }> {
    const r = await fetch(`${BASE}/rooms`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lesson }),
    });
    if (!r.ok) throw new Error(await r.text());
    return r.json();
  },

  async updateRoom(id: string, teacherToken: string, lesson: Lesson, resetStudents: boolean): Promise<{ updatedAt: number }> {
    const r = await fetch(`${BASE}/rooms/${id}`, {
      method: "PATCH",
      headers: teacherHeaders(teacherToken),
      body: JSON.stringify({ lesson, resetStudents }),
    });
    if (!r.ok) throw new Error(await r.text());
    return r.json();
  },

  async closeRoom(id: string, teacherToken: string): Promise<void> {
    const r = await fetch(`${BASE}/rooms/${id}`, { method: "DELETE", headers: teacherHeaders(teacherToken) });
    if (!r.ok) throw new ApiError(`closeRoom failed: ${r.status}`, r.status);
  },

  // A room published before teacher tokens existed has no owner, so closing it
  // takes no credential. A room that has an owner answers 403 and stays open.
  async retireRoom(id: string): Promise<void> {
    const r = await fetch(`${BASE}/rooms/${id}`, { method: "DELETE" });
    if (!r.ok && r.status !== 403) throw new ApiError(`retireRoom failed: ${r.status}`, r.status);
  },

  async getRoom(id: string, teacherToken: string): Promise<RoomState> {
    const r = await fetch(`${BASE}/rooms/${id}`, { headers: teacherHeaders(teacherToken) });
    if (!r.ok) throw new ApiError(await r.text(), r.status);
    return r.json();
  },

  // ── Student ──────────────────────────────────────────────────────────────────
  async joinRoom(pin: string, name: string, group: string): Promise<StudentSession & { updatedAt: number }> {
    const r = await fetch(`${BASE}/join`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ pin, name, group }),
    });
    if (!r.ok) {
      const err = await r.json().catch(() => ({ error: "Failed to join" }));
      throw new Error((err as any).error ?? "Failed to join");
    }
    const data = await r.json();
    return { ...data, name, group };
  },

  async saveProgress(studentId: string, data: {
    currentIndex: number;
    scores: Record<string, number | null>;
    finished: boolean;
  }): Promise<void> {
    const r = await fetch(`${BASE}/student/${studentId}/progress`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    });
    if (!r.ok) throw new Error(`saveProgress failed: ${r.status}`);
  },

  async heartbeat(studentId: string): Promise<void> {
    await fetch(`${BASE}/student/${studentId}/heartbeat`, { method: "POST" })
      .catch(() => { /* fire and forget */ });
  },

  async fetchActivities(studentId: string, from: number): Promise<{
    activities: unknown[];
    from: number;
    totalCount: number;
    updatedAt: number;
  }> {
    const r = await fetch(`${BASE}/student/${studentId}/activities?from=${from}`);
    if (!r.ok) throw new Error(await r.text());
    return r.json();
  },
};
