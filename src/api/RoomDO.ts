import { DurableObject } from "cloudflare:workers";

// ── Message types ─────────────────────────────────────────────────────────────

export type ServerMsg =
  | { type: "lesson_updated"; lesson: unknown; updatedAt: number }
  | { type: "room_closed" }
  | { type: "student_update"; student: StudentInfo }
  | { type: "welcome"; role: "teacher" | "student" }
  | { type: "hands_update"; hands: HandEntry[] }
  | { type: "hand_lowered" }
  | { type: "hand_rejected"; reason: "full" | "invalid" | "unavailable" } // this raise was not accepted. "unavailable": the room could not store it
  | { type: "hand_cooldown"; readyAt: number; raiseCount: number } // student must wait
  | { type: "pong" };

export type ClientMsg =
  | { type: "ping" }
  | { type: "identify"; role: "teacher" | "student"; studentId?: string }
  | { type: "raise_hand"; studentId: string; name: string }
  | { type: "lower_hand"; studentId: string };  // teacher dismisses

export interface HandEntry {
  studentId: string;
  name: string;
  raisedAt: number; // ms timestamp — determines queue order
}

interface StudentInfo {
  id: string;
  name: string;
  group: string;
  currentIndex: number;
  scores: Record<string, number | null>;
  finished: boolean;
  active: boolean;
}

// Stored on the socket itself, so it survives hibernation with the socket
interface ConnAttachment {
  role: "teacher" | "student";
  studentId?: string;
}

interface CooldownInfo {
  raiseCount: number;  // how many times this student has raised their hand
  loweredAt: number;   // timestamp when teacher last dismissed them
}

// Hibernation discards the instance, so the hand queue and cooldowns live here
interface PersistedState {
  hands: HandEntry[];
  cooldowns: Record<string, CooldownInfo>;
  // Set once the teacher closes the room, so a late frame cannot rebuild the queue
  closed?: boolean;
}

const STATE_KEY = "room-state";

// A peer can close between the frame arriving and the reply going out, and that
// close is a normal race, not a room error.
function sendTo(ws: WebSocket, data: string) {
  try { ws.send(data); } catch { /* socket already gone */ }
}

// One room state is stored as a single value with a fixed size limit, so bound
// every part a client can grow. Worst case stays well below the limit.
const MAX_STUDENT_ID_LEN = 64;
const MAX_NAME_LEN = 60;
const MAX_HANDS = 200;
const MAX_COOLDOWNS = 400;

// Cooldown: 15s * 2^(raiseCount - 1)  — 15s, 30s, 60s, 120s, …
function cooldownMs(raiseCount: number): number {
  return 15_000 * Math.pow(2, raiseCount - 1);
}

function cooldownReadyAt(info: CooldownInfo): number {
  return info.loweredAt + cooldownMs(info.raiseCount);
}

// An ended cooldown no longer holds its student back, but it still holds the
// raise count that decides their next wait (15s, 30s, 60s, …), so keep it while
// the map has room. At the bound, drop the oldest ended entries to make room.
// An entry that has not ended is never dropped: that would skip a wait the
// student still owes. When every entry is still running, a new dismissal is not
// recorded instead.
function makeRoomForCooldown(
  cooldowns: Map<string, CooldownInfo>,
  now: number,
): Map<string, CooldownInfo> {
  const kept = new Map(cooldowns);
  if (kept.size < MAX_COOLDOWNS) return kept;
  const oldestEndedFirst = [...kept].sort((a, b) => cooldownReadyAt(a[1]) - cooldownReadyAt(b[1]));
  for (const [studentId, info] of oldestEndedFirst) {
    if (kept.size < MAX_COOLDOWNS) break;
    if (now >= cooldownReadyAt(info)) kept.delete(studentId);
  }
  return kept;
}

export class RoomDO extends DurableObject {
  private hands: HandEntry[] = [];
  private cooldowns = new Map<string, CooldownInfo>(); // keyed by studentId
  private closed = false;

  constructor(ctx: DurableObjectState, env: Cloudflare.Env) {
    super(ctx, env);
    // Block the first event until the stored queue is back, so a wake does not
    // answer a teacher with an empty hand list.
    ctx.blockConcurrencyWhile(async () => {
      const saved = await ctx.storage.get<PersistedState>(STATE_KEY);
      if (!saved) return;
      this.hands = saved.hands ?? [];
      this.cooldowns = new Map(Object.entries(saved.cooldowns ?? {}));
      this.closed = saved.closed ?? false;
    });
  }

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    // ── WebSocket upgrade ────────────────────────────────────────────────────
    if (url.pathname === "/ws") {
      if (request.headers.get("Upgrade") !== "websocket") {
        return new Response("Expected WebSocket", { status: 426 });
      }
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair) as [WebSocket, WebSocket];

      const role = (url.searchParams.get("role") ?? "student") as "teacher" | "student";
      const studentId = url.searchParams.get("studentId") ?? undefined;
      this.ctx.acceptWebSocket(server);
      server.serializeAttachment({ role, studentId } satisfies ConnAttachment);

      server.send(JSON.stringify({ type: "welcome", role } satisfies ServerMsg));
      // A late connection must learn the room ended, or it waits for a session
      // that will not come back after a reconnect
      if (this.closed) {
        server.send(JSON.stringify({ type: "room_closed" } satisfies ServerMsg));
        return new Response(null, { status: 101, webSocket: client });
      }
      // Send current hands state immediately to new teacher connections
      if (role === "teacher") {
        server.send(JSON.stringify({ type: "hands_update", hands: this.hands } satisfies ServerMsg));
      }

      return new Response(null, { status: 101, webSocket: client });
    }

    // ── Broadcast lesson update ──────────────────────────────────────────────
    if (url.pathname === "/broadcast" && request.method === "POST") {
      const body = await request.json<{ lesson: unknown; updatedAt: number }>();
      this.broadcast(JSON.stringify({ type: "lesson_updated", lesson: body.lesson, updatedAt: body.updatedAt } satisfies ServerMsg), "student");
      return new Response("ok");
    }

    // ── Close room ───────────────────────────────────────────────────────────
    if (url.pathname === "/close" && request.method === "POST") {
      this.broadcast(JSON.stringify({ type: "room_closed" } satisfies ServerMsg), null);
      // The session is over: drop the queue and cooldowns and keep only the
      // marker, so the stored value stays small and no late frame restores it.
      this.closed = true;
      this.hands = [];
      this.cooldowns = new Map();
      if (!(await this.save(this.hands, this.cooldowns))) {
        // The queue is still stored for this room, so do not report success
        return new Response("Room closed, but its stored state could not be cleared", { status: 500 });
      }
      return new Response("ok");
    }

    // ── Student progress update ──────────────────────────────────────────────
    if (url.pathname === "/student-update" && request.method === "POST") {
      const student = await request.json<StudentInfo>();
      this.broadcast(JSON.stringify({ type: "student_update", student } satisfies ServerMsg), "teacher");
      return new Response("ok");
    }

    // ── Stats ────────────────────────────────────────────────────────────────
    if (url.pathname === "/stats") {
      const conns = this.peers().map((p) => p.meta);
      const teachers = conns.filter((c) => c.role === "teacher").length;
      const students = conns.filter((c) => c.role === "student").length;
      return Response.json({ teachers, students });
    }

    return new Response("Not found", { status: 404 });
  }

  async webSocketMessage(ws: WebSocket, message: string | ArrayBuffer) {
    let msg: ClientMsg;
    try {
      // `null`, a number or a string all parse, so check the shape before use
      const parsed: unknown = JSON.parse(typeof message === "string" ? message : "");
      if (!parsed || typeof parsed !== "object") return; // malformed frame
      msg = parsed as ClientMsg;
    } catch {
      return; // malformed frame
    }

    if (msg.type === "ping") {
      sendTo(ws, JSON.stringify({ type: "pong" } satisfies ServerMsg));
      return;
    }

    // A closed room keeps no queue, so a late frame must not rebuild one. The
    // sender still hears that the room ended, so its optimistic hand clears.
    if (this.closed) {
      sendTo(ws, JSON.stringify({ type: "room_closed" } satisfies ServerMsg));
      return;
    }

    // Student raises hand
    if (msg.type === "raise_hand") {
      const studentId = typeof msg.studentId === "string" ? msg.studentId : "";
      if (!studentId || studentId.length > MAX_STUDENT_ID_LEN) {
        this.rejectHand(ws, "invalid");
        return;
      }
      const now = Date.now();
      const info = this.cooldowns.get(studentId);

      // Check if still in cooldown from previous raise
      if (info) {
        const readyAt = cooldownReadyAt(info);
        if (now < readyAt) {
          // Still cooling — bounce back with readyAt so client can show countdown
          sendTo(ws, JSON.stringify({ type: "hand_cooldown", readyAt, raiseCount: info.raiseCount } satisfies ServerMsg));
          return;
        }
      }

      // Accept the raise — deduplicate
      if (!this.hands.some((h) => h.studentId === studentId)) {
        if (this.hands.length >= MAX_HANDS) {
          this.rejectHand(ws, "full");
          return;
        }
        const name = (typeof msg.name === "string" ? msg.name : "").slice(0, MAX_NAME_LEN);
        const hands = [...this.hands, { studentId, name, raisedAt: now }]
          .sort((a, b) => a.raisedAt - b.raisedAt);
        // Store first, so a failed write leaves memory equal to storage
        if (!(await this.save(hands, this.cooldowns))) {
          // Not a capacity problem: the queue has room, the write failed
          this.rejectHand(ws, "unavailable");
          return;
        }
        this.hands = hands;
      }
      this.broadcast(JSON.stringify({ type: "hands_update", hands: this.hands } satisfies ServerMsg), "teacher");
      return;
    }

    // Teacher lowers a student's hand
    if (msg.type === "lower_hand") {
      const studentId = typeof msg.studentId === "string" ? msg.studentId : "";
      if (!studentId || studentId.length > MAX_STUDENT_ID_LEN) return;

      const now = Date.now();
      const prev = this.cooldowns.get(studentId);
      const newCount = (prev?.raiseCount ?? 0) + 1;
      // Record dismissal — next raise will be subject to cooldown. Overwriting an
      // entry the student already has needs no room, so no other history is lost.
      const cooldowns = this.cooldowns.has(studentId)
        ? new Map(this.cooldowns)
        : makeRoomForCooldown(this.cooldowns, now);
      if (cooldowns.size < MAX_COOLDOWNS || cooldowns.has(studentId)) {
        cooldowns.set(studentId, { raiseCount: newCount, loweredAt: now });
      }

      const hands = this.hands.filter((h) => h.studentId !== studentId);
      if (!(await this.save(hands, cooldowns))) {
        // The queue is unchanged: send it back so the teacher's optimistic
        // dismissal does not stay on screen.
        this.broadcast(JSON.stringify({ type: "hands_update", hands: this.hands } satisfies ServerMsg), "teacher");
        return;
      }
      this.hands = hands;
      this.cooldowns = cooldowns;

      // Tell student: hand lowered + how long until they can raise again. Say
      // nothing about a wait when the room had no room to record it.
      this.sendToStudent(studentId, JSON.stringify({ type: "hand_lowered" } satisfies ServerMsg));
      const recorded = cooldowns.get(studentId);
      if (recorded) {
        this.sendToStudent(
          studentId,
          JSON.stringify({ type: "hand_cooldown", readyAt: cooldownReadyAt(recorded), raiseCount: recorded.raiseCount } satisfies ServerMsg),
        );
      }
      this.broadcast(JSON.stringify({ type: "hands_update", hands: this.hands } satisfies ServerMsg), "teacher");
      return;
    }
  }

  // Tells the student their raise was not accepted, so the optimistic hand on
  // screen does not outlive the request.
  private rejectHand(ws: WebSocket, reason: "full" | "invalid" | "unavailable") {
    sendTo(ws, JSON.stringify({ type: "hand_rejected", reason } satisfies ServerMsg));
  }

  // False when the write fails: the caller then leaves memory as stored, and no
  // socket hears about a change that was not kept.
  private async save(hands: HandEntry[], cooldowns: Map<string, CooldownInfo>): Promise<boolean> {
    try {
      await this.ctx.storage.put(STATE_KEY, {
        hands,
        cooldowns: Object.fromEntries(cooldowns),
        closed: this.closed,
      } satisfies PersistedState);
      return true;
    } catch (error) {
      console.error("RoomDO could not store the hand state", error);
      return false;
    }
  }

  // Hibernation keeps the sockets in the runtime, not in instance fields, so the
  // live sockets and the role stored on each one are the only source of truth.
  private peers(): { ws: WebSocket; meta: ConnAttachment }[] {
    return this.ctx.getWebSockets().map((ws) => ({
      ws,
      meta: (ws.deserializeAttachment() as ConnAttachment | null) ?? { role: "student" },
    }));
  }

  private broadcast(data: string, toRole: "teacher" | "student" | null) {
    for (const { ws, meta } of this.peers()) {
      if (toRole === null || meta.role === toRole) {
        sendTo(ws, data);
      }
    }
  }

  private sendToStudent(studentId: string, data: string) {
    for (const { ws, meta } of this.peers()) {
      if (meta.studentId === studentId) {
        sendTo(ws, data);
      }
    }
  }
}
