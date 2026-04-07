import type { Lesson } from "./types";

export interface RoomStudent {
  id: string;
  name: string;
  group: string;
  currentIndex: number;
  scores: Record<string, number | null>;
  finished: boolean;
  active: boolean;
  joinedAt: number;
}

export interface RoomState {
  id: string;
  pin: string;
  lessonTitle: string;
  lesson: Lesson;
  publishedAt: number;
  updatedAt: number;
  isActive: boolean;
  students: RoomStudent[];
}

export interface StudentSession {
  studentId: string;
  roomId: string;
  name: string;
  group: string;
  lesson: Lesson;
  updatedAt: number;
}
