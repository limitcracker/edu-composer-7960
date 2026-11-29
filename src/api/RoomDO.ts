import { DurableObject } from "cloudflare:workers";

// ── Message types ─────────────────────────────────────────────────────────────

export type ServerMsg =
  | { type: "lesson_updated"; lesson: unknown; updatedAt: number }
  | { type: "room_closed" }
  | { type: "student_update"; student: StudentInfo }
  | { type: "welcome"; role: "teacher" | "student" }
  | { type: "hands_update"; hands: HandEntry[] }
  | { type: "hand_lowered" }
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
}

const STATE_KEY = "room-state";

// Cooldown: 15s * 2^(raiseCount - 1)  — 15s, 30s, 60s, 120s, …
function cooldownMs(raiseCount: number): number {
  return 15_000 * Math.pow(2, raiseCount - 1);
}

export class RoomDO extends DurableObject {
  private hands: HandEntry[] = [];
  private cooldowns = new Map<string, CooldownInfo>(); // keyed by studentId

  constructor(ctx: DurableObjectState, env: Cloudflare.Env) {
    super(ctx, env);
    // Block the first event until the stored queue is back, so a wake does not
    // answer a teacher with an empty hand list.
    ctx.blockConcurrencyWhile(async () => {
      const saved = await ctx.storage.get<PersistedState>(STATE_KEY);
      if (!saved) return;
      this.hands = saved.hands ?? [];
      this.cooldowns = new Map(Object.entries(saved.cooldowns ?? {}));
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
      msg = JSON.parse(typeof message === "string" ? message : "") as ClientMsg;
    } catch {
      return; // malformed frame
    }

    if (msg.type === "ping") {
      ws.send(JSON.stringify({ type: "pong" } satisfies ServerMsg));
      return;
    }

    // Student raises hand
    if (msg.type === "raise_hand") {
      const now = Date.now();
      const info = this.cooldowns.get(msg.studentId);

      // Check if still in cooldown from previous raise
      if (info) {
        const readyAt = info.loweredAt + cooldownMs(info.raiseCount);
        if (now < readyAt) {
          // Still cooling — bounce back with readyAt so client can show countdown
          ws.send(JSON.stringify({ type: "hand_cooldown", readyAt, raiseCount: info.raiseCount } satisfies ServerMsg));
          return;
        }
      }

      // Accept the raise — deduplicate
      if (!this.hands.some((h) => h.studentId === msg.studentId)) {
        const hands = [...this.hands, { studentId: msg.studentId, name: msg.name, raisedAt: now }]
          .sort((a, b) => a.raisedAt - b.raisedAt);
        // Store first, so a failed write leaves memory equal to storage
        if (!(await this.save(hands, this.cooldowns))) return;
        this.hands = hands;
      }
      this.broadcast(JSON.stringify({ type: "hands_update", hands: this.hands } satisfies ServerMsg), "teacher");
      return;
    }

    // Teacher lowers a student's hand
    if (msg.type === "lower_hand") {
      const now = Date.now();
      const prev = this.cooldowns.get(msg.studentId);
      const newCount = (prev?.raiseCount ?? 0) + 1;
      const cooldowns = new Map(this.cooldowns);
      // Record dismissal — next raise will be subject to cooldown
      cooldowns.set(msg.studentId, { raiseCount: newCount, loweredAt: now });

      const hands = this.hands.filter((h) => h.studentId !== msg.studentId);
      if (!(await this.save(hands, cooldowns))) return;
      this.hands = hands;
      this.cooldowns = cooldowns;

      // Tell student: hand lowered + how long until they can raise again
      const readyAt = now + cooldownMs(newCount);
      this.sendToStudent(msg.studentId, JSON.stringify({ type: "hand_lowered" } satisfies ServerMsg));
      this.sendToStudent(msg.studentId, JSON.stringify({ type: "hand_cooldown", readyAt, raiseCount: newCount } satisfies ServerMsg));
      this.broadcast(JSON.stringify({ type: "hands_update", hands: this.hands } satisfies ServerMsg), "teacher");
      return;
    }
  }

  // False when the write fails: the caller then leaves memory as stored, and no
  // socket hears about a change that was not kept.
  private async save(hands: HandEntry[], cooldowns: Map<string, CooldownInfo>): Promise<boolean> {
    try {
      await this.ctx.storage.put(STATE_KEY, {
        hands,
        cooldowns: Object.fromEntries(cooldowns),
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
        try { ws.send(data); } catch { /* socket already gone */ }
      }
    }
  }

  private sendToStudent(studentId: string, data: string) {
    for (const { ws, meta } of this.peers()) {
      if (meta.studentId === studentId) {
        try { ws.send(data); } catch { /* socket already gone */ }
      }
    }
  }
}
