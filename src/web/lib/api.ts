import type { Lesson } from "./types";
import type { RoomState, StudentSession } from "./roomTypes";

const BASE = "/api";

export const api = {
  // ── Teacher ─────────────────────────────────────────────────────────────────
  async publishRoom(lesson: Lesson): Promise<{ id: string; pin: string }> {
    const r = await fetch(`${BASE}/rooms`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lesson }),
    });
    if (!r.ok) throw new Error(await r.text());
    return r.json();
  },

  async updateRoom(id: string, lesson: Lesson, resetStudents: boolean): Promise<{ updatedAt: number }> {
    const r = await fetch(`${BASE}/rooms/${id}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lesson, resetStudents }),
    });
    if (!r.ok) throw new Error(await r.text());
    return r.json();
  },

  async closeRoom(id: string): Promise<void> {
    await fetch(`${BASE}/rooms/${id}`, { method: "DELETE" });
  },

  async listRooms(): Promise<{ id: string; pin: string; lessonTitle: string; publishedAt: number; updatedAt: number }[]> {
    const r = await fetch(`${BASE}/rooms`);
    if (!r.ok) throw new Error(await r.text());
    return r.json();
  },

  async getRoom(id: string): Promise<RoomState> {
    const r = await fetch(`${BASE}/rooms/${id}`);
    if (!r.ok) throw new Error(await r.text());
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

  async fetchActivities(studentId: string, from: number, to?: number): Promise<{
    activities: unknown[];
    from: number;
    totalCount: number;
    updatedAt: number;
  }> {
    const query = new URLSearchParams({ from: String(from) });
    if (to !== undefined) query.set("to", String(to));
    const r = await fetch(`${BASE}/student/${studentId}/activities?${query}`);
    if (!r.ok) throw new Error(await r.text());
    return r.json();
  },
};
