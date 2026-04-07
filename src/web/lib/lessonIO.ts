import type { Lesson } from "./types";

const SCHEMA_VERSION = 1;

export interface LessonFile {
  $schema: "educomposer-lesson";
  version: number;
  exportedAt: string;
  lesson: Lesson;
}

// ── Export ────────────────────────────────────────────────────────────────────
export function exportLesson(lesson: Lesson): void {
  const file: LessonFile = {
    $schema: "educomposer-lesson",
    version: SCHEMA_VERSION,
    exportedAt: new Date().toISOString(),
    lesson,
  };
  const blob = new Blob([JSON.stringify(file, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `${slugify(lesson.title)}-${formatDate(new Date())}.lesson.json`;
  a.click();
  URL.revokeObjectURL(url);
}

// ── Import ────────────────────────────────────────────────────────────────────
export type ImportResult =
  | { ok: true; lesson: Lesson }
  | { ok: false; error: string };

export function parseImport(raw: string): ImportResult {
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return { ok: false, error: "Invalid JSON file." };
  }

  // Accept both wrapped format and bare Lesson objects
  const obj = parsed as any;
  const lesson: unknown = obj.$schema === "educomposer-lesson" ? obj.lesson : obj;

  if (!isLesson(lesson)) {
    return { ok: false, error: "File doesn't look like an EduComposer lesson." };
  }

  return { ok: true, lesson: lesson as Lesson };
}

export function openFilePicker(): Promise<string> {
  return new Promise((resolve, reject) => {
    const input = document.createElement("input");
    input.type = "file";
    input.accept = ".json,application/json";
    input.onchange = () => {
      const file = input.files?.[0];
      if (!file) { reject(new Error("No file selected")); return; }
      const reader = new FileReader();
      reader.onload = (e) => resolve(e.target?.result as string);
      reader.onerror = () => reject(new Error("Failed to read file"));
      reader.readAsText(file);
    };
    input.click();
  });
}

// ── Helpers ───────────────────────────────────────────────────────────────────
function slugify(s: string): string {
  return (s || "lesson")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 60) || "lesson";
}

function formatDate(d: Date): string {
  const day = String(d.getDate()).padStart(2, "0");
  const month = d.toLocaleString("en", { month: "short" }).toLowerCase(); // jan, feb…
  const year = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, "0");
  const mm = String(d.getMinutes()).padStart(2, "0");
  return `${day}${month}${year}-${hh}${mm}`;
}

function isLesson(v: unknown): boolean {
  if (!v || typeof v !== "object") return false;
  const o = v as any;
  return (
    typeof o.id === "string" &&
    typeof o.title === "string" &&
    Array.isArray(o.activities)
  );
}
