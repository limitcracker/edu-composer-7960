import { useState } from "react";
import { useParams } from "wouter";
import { JoinRoom } from "../room/JoinRoom";
import { StudentPlayer } from "../room/StudentPlayer";
import type { StudentSession } from "../lib/roomTypes";

export function JoinPage() {
  const params = useParams<{ pin?: string }>();
  const [session, setSession] = useState<(StudentSession & { updatedAt: number }) | null>(null);

  if (session) {
    return <StudentPlayer session={session} onLeave={() => setSession(null)} />;
  }

  return (
    <JoinRoom
      initialPin={params.pin ?? ""}
      onJoined={(s) => setSession(s)}
    />
  );
}
