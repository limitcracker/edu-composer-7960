import { Hono } from "hono";
import { cors } from "hono/cors";
import { drizzle } from "drizzle-orm/d1";
import { eq } from "drizzle-orm";
import { rooms, students } from "./database/schema";
import { generateRouter } from "./generate";
export { RoomDO } from "./RoomDO";

type Env = {
  DB: D1Database;
  ROOM_DO: DurableObjectNamespace;
  AI_GATEWAY_BASE_URL: string;
  AI_GATEWAY_API_KEY: string;
};

const app = new Hono<{ Bindings: Env }>().basePath("api");

app.use(cors({ origin: "*", allowHeaders: ["Content-Type", "Upgrade", "Connection"] }));

// ── helpers ───────────────────────────────────────────────────────────────────
const uid = () => crypto.randomUUID();
const now = () => Date.now();
function makePin(): string {
  return String(Math.floor(1000 + Math.random() * 9000));
}
const db = (c: { env: Env }) => drizzle(c.env.DB);

const LOOKAHEAD = 3; // how many activities ahead of current to expose

/** Slice a lesson's activities to only what the student should see so far */
function sliceLesson(lesson: any, upToIndex: number): any {
  const activities: unknown[] = lesson.activities ?? [];
  const exposed = Math.min(upToIndex + LOOKAHEAD, activities.length);
  return {
    ...lesson,
    activities: activities.slice(0, exposed),
    _totalCount: activities.length, // let the client know the real total
  };
}

// Get or create a DO stub for a room
function getRoomDO(env: Env, roomId: string) {
  const id = env.ROOM_DO.idFromName(roomId);
  return env.ROOM_DO.get(id);
}

async function broadcastLesson(env: Env, roomId: string, lesson: unknown, updatedAt: number) {
  try {
    const stub = getRoomDO(env, roomId);
    await stub.fetch("https://do/broadcast", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ lesson, updatedAt }),
    });
  } catch { /* DO not yet created is fine */ }
}

async function broadcastStudentUpdate(env: Env, roomId: string, student: unknown) {
  try {
    const stub = getRoomDO(env, roomId);
    await stub.fetch("https://do/student-update", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(student),
    });
  } catch { /* ignore */ }
}

// ── WebSocket upgrade — proxied through Hono to DO ────────────────────────────
// GET /api/ws/:roomId?role=teacher|student&studentId=...
app.get("/ws/:roomId", async (c) => {
  const { roomId } = c.req.param();
  const role = c.req.query("role") ?? "student";
  const studentId = c.req.query("studentId") ?? "";
  const stub = getRoomDO(c.env, roomId);
  const url = `https://do/ws?role=${role}&studentId=${encodeURIComponent(studentId)}`;
  return stub.fetch(new Request(url, { headers: c.req.raw.headers }));
});

// ── TEACHER: create room ───────────────────────────────────────────────────────
app.post("/rooms", async (c) => {
  const body = await c.req.json<{ lesson: { title?: string; [k: string]: unknown } }>();
  let pin = makePin();
  const d = db(c);
  for (let i = 0; i < 20; i++) {
    const existing = await d.select().from(rooms).where(eq(rooms.pin, pin)).get();
    if (!existing) break;
    pin = makePin();
  }
  const id = uid();
  await d.insert(rooms).values({
    id, pin,
    lessonTitle: body.lesson.title ?? "Untitled Lesson",
    lessonJson: JSON.stringify(body.lesson),
    publishedAt: now(), updatedAt: now(), isActive: true,
  });
  return c.json({ id, pin });
});

// ── TEACHER: update room (push update) ───────────────────────────────────────
app.patch("/rooms/:id", async (c) => {
  const { id } = c.req.param();
  const body = await c.req.json<{ lesson: { title?: string }; resetStudents?: boolean }>();
  const d = db(c);
  const ts = now();
  await d.update(rooms).set({
    lessonJson: JSON.stringify(body.lesson),
    lessonTitle: body.lesson.title ?? "Untitled Lesson",
    updatedAt: ts,
  }).where(eq(rooms.id, id));

  if (body.resetStudents) {
    await d.update(students)
      .set({ currentIndex: 0, scores: "{}", finished: false })
      .where(eq(students.roomId, id));
  }

  // Push via WebSocket
  await broadcastLesson(c.env, id, body.lesson, ts);
  return c.json({ ok: true, updatedAt: ts });
});

// ── TEACHER: close room ────────────────────────────────────────────────────────
app.delete("/rooms/:id", async (c) => {
  const { id } = c.req.param();
  await db(c).update(rooms).set({ isActive: false }).where(eq(rooms.id, id));
  let closeError: string | null = null;
  try {
    const stub = getRoomDO(c.env, id);
    const res = await stub.fetch("https://do/close", { method: "POST" });
    // A failed clear leaves the session stored, so a later wake would accept
    // hand raises again: the teacher must hear it and close the room again.
    if (!res.ok) closeError = await res.text();
  } catch (e) {
    closeError = e instanceof Error ? e.message : "The live session could not be reached";
  }
  if (closeError) {
    return c.json({ ok: false, error: `The room is closed, but its live session state was not cleared: ${closeError} Close the room again to retry.` }, 502);
  }
  return c.json({ ok: true });
});

// ── TEACHER: list active rooms ────────────────────────────────────────────────
app.get("/rooms", async (c) => {
  const all = await db(c).select().from(rooms).all();
  return c.json(all.filter((r) => r.isActive).map((r) => ({
    id: r.id, pin: r.pin, lessonTitle: r.lessonTitle,
    publishedAt: r.publishedAt, updatedAt: r.updatedAt,
  })));
});

// ── TEACHER: room dashboard data ──────────────────────────────────────────────
app.get("/rooms/:id", async (c) => {
  const { id } = c.req.param();
  const d = db(c);
  const room = await d.select().from(rooms).where(eq(rooms.id, id)).get();
  if (!room) return c.json({ error: "not found" }, 404);

  const cutoff = now() - 30_000;
  const all = await d.select().from(students).where(eq(students.roomId, id)).all();
  return c.json({
    id: room.id, pin: room.pin,
    lessonTitle: room.lessonTitle,
    lesson: JSON.parse(room.lessonJson),
    publishedAt: room.publishedAt, updatedAt: room.updatedAt, isActive: room.isActive,
    students: all.map((s) => ({
      id: s.id, name: s.name, group: s.group,
      currentIndex: s.currentIndex,
      scores: JSON.parse(s.scores),
      finished: s.finished,
      active: s.lastSeenAt > cutoff,
      joinedAt: s.joinedAt,
    })),
  });
});

// ── STUDENT: join by pin ───────────────────────────────────────────────────────
app.post("/join", async (c) => {
  const body = await c.req.json<{ pin: string; name: string; group: string }>();
  const d = db(c);
  const room = await d.select().from(rooms).where(eq(rooms.pin, body.pin.trim())).get();
  if (!room) return c.json({ error: "Room not found. Check your pin." }, 404);
  if (!room.isActive) return c.json({ error: "This room has been closed by your teacher." }, 403);

  const studentId = uid();
  await d.insert(students).values({
    id: studentId, roomId: room.id,
    name: body.name.trim(),
    group: (body.group ?? "").trim(),
    currentIndex: 0, scores: "{}",
    joinedAt: now(), lastSeenAt: now(), finished: false,
  });

  const fullLesson = JSON.parse(room.lessonJson);

  // Notify teacher dashboard immediately so student appears without waiting for first saveProgress
  await broadcastStudentUpdate(c.env, room.id, {
    id: studentId, name: body.name.trim(), group: (body.group ?? "").trim(),
    currentIndex: 0, scores: {}, finished: false,
    active: true, joinedAt: now(),
  });

  return c.json({
    studentId, roomId: room.id,
    lesson: sliceLesson(fullLesson, 0),
    updatedAt: room.updatedAt,
  });
});

// ── STUDENT: save progress + notify teacher via WS ────────────────────────────
app.patch("/student/:studentId/progress", async (c) => {
  const { studentId } = c.req.param();
  const body = await c.req.json<{
    currentIndex: number;
    scores: Record<string, number | null>;
    finished: boolean;
  }>();
  const d = db(c);
  const ts = now();
  await d.update(students).set({
    currentIndex: body.currentIndex,
    scores: JSON.stringify(body.scores),
    finished: body.finished,
    lastSeenAt: ts,
  }).where(eq(students.id, studentId));

  // Push live update to teacher dashboard via DO
  const student = await d.select().from(students).where(eq(students.id, studentId)).get();
  if (student) {
    await broadcastStudentUpdate(c.env, student.roomId, {
      id: student.id, name: student.name, group: student.group,
      currentIndex: body.currentIndex,
      scores: body.scores, finished: body.finished,
      active: true, joinedAt: student.joinedAt,
    });
  }

  return c.json({ ok: true });
});

// ── STUDENT: heartbeat (keep lastSeenAt fresh) ────────────────────────────────
app.post("/student/:studentId/heartbeat", async (c) => {
  const { studentId } = c.req.param();
  await db(c).update(students).set({ lastSeenAt: now() }).where(eq(students.id, studentId));
  return c.json({ ok: true });
});

// ── STUDENT: fetch next activity slice ────────────────────────────────────────
// Called when student reaches a block within LOOKAHEAD of the loaded boundary.
// Returns only the newly unlocked activities (delta), not the full list.
app.get("/student/:studentId/activities", async (c) => {
  const { studentId } = c.req.param();
  const from = parseInt(c.req.query("from") ?? "0", 10);
  const d = db(c);
  const student = await d.select().from(students).where(eq(students.id, studentId)).get();
  if (!student) return c.json({ error: "not found" }, 404);
  const room = await d.select().from(rooms).where(eq(rooms.id, student.roomId)).get();
  if (!room) return c.json({ error: "not found" }, 404);

  const fullLesson = JSON.parse(room.lessonJson);
  const activities: unknown[] = fullLesson.activities ?? [];
  const upTo = Math.min(from + LOOKAHEAD, activities.length);
  const newSlice = activities.slice(from, upTo); // only the delta

  return c.json({
    activities: newSlice,
    from,
    totalCount: activities.length,
    updatedAt: room.updatedAt,
  });
});

app.get("/ping", (c) => c.json({ pong: true }));

app.route("/", generateRouter);

export default app;
