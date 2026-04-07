import type React from "react";

// ── Shared editor/player props ────────────────────────────────────────────────

export interface PlayerProps<C = unknown, S = unknown> {
  config: C;
  state: S;
  onChange: (next: S) => void;
  submitted: boolean;
}

export interface EditorProps<C = unknown> {
  config: C;
  onChange: (next: C) => void;
}

// ── Activity plugin (gradeable) ───────────────────────────────────────────────

export interface ActivityPlugin<C = unknown, S = unknown> {
  kind: "activity";
  type: string;
  label: string;
  category: string;
  defaultConfig(): C;
  defaultState(): S;
  Player: React.FC<PlayerProps<C, S>>;
  Editor: React.FC<EditorProps<C>>;
  getScore(config: C, state: S): number | null;
  isComplete(state: S): boolean;
}

// ── Content plugin (presentation only, no scoring) ───────────────────────────

export interface ContentViewerProps<C = unknown> {
  config: C;
}

export interface ContentPlugin<C = unknown> {
  kind: "content";
  type: string;
  label: string;
  category: string;
  defaultConfig(): C;
  Viewer: React.FC<ContentViewerProps<C>>;
  Editor: React.FC<EditorProps<C>>;
}

// ── Blocks ────────────────────────────────────────────────────────────────────

export interface ActivityBlock {
  id: string;
  kind: "activity";
  type: string;
  title?: string;
  config: unknown;
  points: number;
  required: boolean;
  hidden?: boolean;
}

export interface ContentBlock {
  id: string;
  kind: "content";
  type: string;
  title?: string;
  config: unknown;
  hidden?: boolean;
}

export type LessonBlock = ActivityBlock | ContentBlock;

// ── Lesson ────────────────────────────────────────────────────────────────────

export interface Lesson {
  id: string;
  title: string;
  flow: "step-by-step" | "all-at-once";
  activities: LessonBlock[];
  _totalCount?: number; // set by server when sliced — real activity count
}
