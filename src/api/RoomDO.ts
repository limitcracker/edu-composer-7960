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

interface ConnMeta {
  ws: WebSocket;
  role: "teacher" | "student";
  studentId?: string;
}

interface CooldownInfo {
  raiseCount: number;  // how many times this student has raised their hand
  loweredAt: number;   // timestamp when teacher last dismissed them
}

// Cooldown: 15s * 2^(raiseCount - 1)  — 15s, 30s, 60s, 120s, …
function cooldownMs(raiseCount: number): number {
  return 15_000 * Math.pow(2, raiseCount - 1);
}

// ── Room owner credential ──────────────────────────────
// POST /api/rooms issues a teacher token to the browser that created the room.
// Only its hash is kept here, next to the room, so the token cannot be read back
// from storage and the room row in D1 needs no new column.

const OWNER_KEY = "ownerTokenHash";

async function sha256Hex(value: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return Array.from(new Uint8Array(digest), (b) => b.toString(16).padStart(2, "0")).join("");
}

function hashMatches(presented: string, stored: string): boolean {
  const encoder = new TextEncoder();
  return crypto.subtle.timingSafeEqual(encoder.encode(presented), encoder.encode(stored));
}

export class RoomDO extends DurableObject {
  private conns = new Map<WebSocket, ConnMeta>();
  private hands: HandEntry[] = [];
  private cooldowns = new Map<string, CooldownInfo>(); // keyed by studentId

  async fetch(request: Request): Promise<Response> {
    const url = new URL(request.url);

    // ── WebSocket upgrade ────────────────────────────────────────────────────
    if (url.pathname === "/ws") {
      if (request.headers.get("Upgrade") !== "websocket") {
        return new Response("Expected WebSocket", { status: 426 });
      }
      const pair = new WebSocketPair();
      const [client, server] = Object.values(pair) as [WebSocket, WebSocket];
      this.ctx.acceptWebSocket(server);

      const role = (url.searchParams.get("role") ?? "student") as "teacher" | "student";
      const studentId = url.searchParams.get("studentId") ?? undefined;
      this.conns.set(server, { ws: server, role, studentId });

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

    // ── Store the owner token hash (once, at room creation) ─────────
    if (url.pathname === "/owner" && request.method === "POST") {
      const body = await request.json<{ token?: string }>();
      if (!body.token) return new Response("token required", { status: 400 });
      if (await this.ctx.storage.get<string>(OWNER_KEY)) {
        return new Response("owner already set", { status: 409 });
      }
      await this.ctx.storage.put(OWNER_KEY, await sha256Hex(body.token));
      return new Response("ok");
    }

    // ── Report whether the room has an owner ────────────────────
    // A room created before room tokens existed has none, so no browser can
    // control it and it must not keep accepting students.
    if (url.pathname === "/owner" && request.method === "GET") {
      const configured = Boolean(await this.ctx.storage.get<string>(OWNER_KEY));
      return Response.json({ configured });
    }

    // ── Verify a teacher token ───────────────────────────────────
    if (url.pathname === "/owner/verify" && request.method === "POST") {
      const body = await request.json<{ token?: string }>();
      const stored = await this.ctx.storage.get<string>(OWNER_KEY);
      if (!stored || !body.token) return Response.json({ ok: false });
      return Response.json({ ok: hashMatches(await sha256Hex(body.token), stored) });
    }

    // ── Stats ────────────────────────────────────────────────────────────────
    if (url.pathname === "/stats") {
      const teachers = [...this.conns.values()].filter((c) => c.role === "teacher").length;
      const students = [...this.conns.values()].filter((c) => c.role === "student").length;
      return Response.json({ teachers, students });
    }

    return new Response("Not found", { status: 404 });
  }

  webSocketMessage(ws: WebSocket, message: string | ArrayBuffer) {
    try {
      const msg = JSON.parse(typeof message === "string" ? message : "") as ClientMsg;
      const meta = this.conns.get(ws);

      if (msg.type === "ping") {
        ws.send(JSON.stringify({ type: "pong" } satisfies ServerMsg));
        return;
      }

      // Student raises hand
      if (msg.type === "raise_hand") {
        // The hand belongs to the identity the socket connected with, so a
        // student cannot raise a hand for another student.
        if (meta?.role === "student" && meta.studentId) msg.studentId = meta.studentId;
        const now = Date.now();
        const info = this.cooldowns.get(msg.studentId);

        // Check if still in cooldown from previous raise
        if (info) {
          const cd = cooldownMs(info.raiseCount);
          const readyAt = info.loweredAt + cd;
          if (now < readyAt) {
            // Still cooling — bounce back with readyAt so client can show countdown
            ws.send(JSON.stringify({ type: "hand_cooldown", readyAt, raiseCount: info.raiseCount } satisfies ServerMsg));
            return;
          }
        }

        // Accept the raise — deduplicate
        if (!this.hands.find((h) => h.studentId === msg.studentId)) {
          this.hands.push({ studentId: msg.studentId, name: msg.name, raisedAt: now });
          this.hands.sort((a, b) => a.raisedAt - b.raisedAt);
        }
        this.broadcast(JSON.stringify({ type: "hands_update", hands: this.hands } satisfies ServerMsg), "teacher");
        return;
      }

      // Lower a hand: a student may lower only its own, a teacher may lower any.
      if (msg.type === "lower_hand") {
        // Dismissing another student also starts their cooldown, so it is a
        // teacher action. A student's own request is bound to its connection.
        const targetId = meta?.role === "teacher" ? msg.studentId : meta?.studentId;
        if (!targetId) return;
        const now = Date.now();
        const prev = this.cooldowns.get(targetId);
        const newCount = (prev?.raiseCount ?? 0) + 1;
        // Record dismissal — next raise will be subject to cooldown
        this.cooldowns.set(targetId, { raiseCount: newCount, loweredAt: now });

        this.hands = this.hands.filter((h) => h.studentId !== targetId);
        // Tell student: hand lowered + how long until they can raise again
        const readyAt = now + cooldownMs(newCount);
        this.sendToStudent(targetId, JSON.stringify({ type: "hand_lowered" } satisfies ServerMsg));
        this.sendToStudent(targetId, JSON.stringify({ type: "hand_cooldown", readyAt, raiseCount: newCount } satisfies ServerMsg));
        this.broadcast(JSON.stringify({ type: "hands_update", hands: this.hands } satisfies ServerMsg), "teacher");
        return;
      }
    } catch { /* ignore */ }
  }

  webSocketClose(ws: WebSocket) {
    this.conns.delete(ws);
  }

  webSocketError(ws: WebSocket) {
    this.conns.delete(ws);
  }

  private broadcast(data: string, toRole: "teacher" | "student" | null) {
    for (const [ws, meta] of this.conns) {
      if (toRole === null || meta.role === toRole) {
        try { ws.send(data); } catch { this.conns.delete(ws); }
      }
    }
  }

  private sendToStudent(studentId: string, data: string) {
    for (const [ws, meta] of this.conns) {
      if (meta.studentId === studentId) {
        try { ws.send(data); } catch { this.conns.delete(ws); }
      }
    }
  }
}
