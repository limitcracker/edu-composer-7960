import { useEffect, useRef, useCallback, useState } from "react";

export type ServerMsg =
  | { type: "lesson_updated"; lesson: unknown; updatedAt: number }
  | { type: "room_closed" }
  | { type: "student_update"; student: StudentWsInfo }
  | { type: "welcome"; role: "teacher" | "student" }
  | { type: "hands_update"; hands: HandEntry[] }
  | { type: "hand_lowered" }
  | { type: "hand_cooldown"; readyAt: number; raiseCount: number }
  | { type: "pong" };

export interface HandEntry {
  studentId: string;
  name: string;
  raisedAt: number;
}

export interface StudentWsInfo {
  id: string;
  name: string;
  group: string;
  currentIndex: number;
  scores: Record<string, number | null>;
  finished: boolean;
  active: boolean;
  joinedAt: number;
}

interface Options {
  roomId: string;
  role: "teacher" | "student";
  studentId?: string;
  /** Teacher token issued at room creation; required for role "teacher". */
  token?: string;
  onMessage: (msg: ServerMsg) => void;
  onOpen?: () => void;
  onClose?: () => void;
}

export function useRoomSocket({ roomId, role, studentId, token, onMessage, onOpen, onClose }: Options) {
  const wsRef = useRef<WebSocket | null>(null);
  const pingRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const reconnectRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mountedRef = useRef(true);
  // Ref-stabilize ALL callbacks so stale closures never fire
  const onMessageRef = useRef(onMessage);
  const onOpenRef = useRef(onOpen);
  const onCloseRef = useRef(onClose);
  onMessageRef.current = onMessage;
  onOpenRef.current = onOpen;
  onCloseRef.current = onClose;

  const [connected, setConnected] = useState(false);

  function send(msg: object) {
    const ws = wsRef.current;
    if (ws && ws.readyState === WebSocket.OPEN) {
      ws.send(JSON.stringify(msg));
    }
  }

  const connect = useCallback(() => {
    if (!mountedRef.current) return;
    const proto = window.location.protocol === "https:" ? "wss:" : "ws:";
    const host = window.location.host;
    const params = new URLSearchParams({ role });
    if (studentId) params.set("studentId", studentId);
    if (token) params.set("token", token);
    const url = `${proto}//${host}/api/ws/${roomId}?${params}`;

    const ws = new WebSocket(url);
    wsRef.current = ws;

    ws.onopen = () => {
      if (!mountedRef.current) { ws.close(); return; }
      setConnected(true);
      onOpenRef.current?.();
      // keepalive ping every 20s
      pingRef.current = setInterval(() => {
        if (ws.readyState === WebSocket.OPEN) ws.send(JSON.stringify({ type: "ping" }));
      }, 20_000);
    };

    ws.onmessage = (e) => {
      try {
        const msg = JSON.parse(e.data) as ServerMsg;
        onMessageRef.current(msg);
      } catch { /* ignore malformed */ }
    };

    ws.onclose = () => {
      if (pingRef.current) clearInterval(pingRef.current);
      setConnected(false);
      onCloseRef.current?.();
      // Auto-reconnect after 2s if still mounted
      if (mountedRef.current) {
        reconnectRef.current = setTimeout(connect, 2000);
      }
    };

    ws.onerror = () => ws.close();
  }, [roomId, role, studentId, token]); // callbacks excluded — accessed via refs

  useEffect(() => {
    mountedRef.current = true;
    connect();
    return () => {
      mountedRef.current = false;
      if (pingRef.current) clearInterval(pingRef.current);
      if (reconnectRef.current) clearTimeout(reconnectRef.current);
      wsRef.current?.close();
    };
  }, [connect]);

  return { send, connected };
}
