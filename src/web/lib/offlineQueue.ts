/**
 * Offline progress queue — survives page refresh via localStorage.
 * Only the *latest* progress per student is kept (upsert, not accumulate).
 */

const STORAGE_KEY = "eq_progress"; // eq = educomposer queue

export interface QueuedProgress {
  studentId: string;
  currentIndex: number;
  scores: Record<string, number | null>;
  finished: boolean;
  queuedAt: number;
}

function readAll(): Record<string, QueuedProgress> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? "{}");
  } catch {
    return {};
  }
}

function writeAll(data: Record<string, QueuedProgress>) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(data));
  } catch { /* storage full — best effort */ }
}

/** Upsert: replaces any existing entry for this student (only keep latest). */
export function enqueueProgress(
  studentId: string,
  data: { currentIndex: number; scores: Record<string, number | null>; finished: boolean }
) {
  const all = readAll();
  all[studentId] = { studentId, ...data, queuedAt: Date.now() };
  writeAll(all);
}

/** Returns the queued progress for a student, or null if none. */
export function getPendingProgress(studentId: string): QueuedProgress | null {
  return readAll()[studentId] ?? null;
}

/** Clears the queue entry for a student. */
export function clearQueue(studentId: string) {
  const all = readAll();
  delete all[studentId];
  writeAll(all);
}

/**
 * Flushes the queue for a student by calling saveProgressFn.
 * Clears the entry on success, leaves it on failure for next reconnect.
 */
export async function flushQueue(
  studentId: string,
  saveProgressFn: (
    studentId: string,
    data: { currentIndex: number; scores: Record<string, number | null>; finished: boolean }
  ) => Promise<void>
): Promise<boolean> {
  const entry = getPendingProgress(studentId);
  if (!entry) return true; // nothing to flush

  try {
    await saveProgressFn(studentId, {
      currentIndex: entry.currentIndex,
      scores: entry.scores,
      finished: entry.finished,
    });
    clearQueue(studentId);
    return true;
  } catch {
    // Keep in queue — will retry on next reconnect
    return false;
  }
}
