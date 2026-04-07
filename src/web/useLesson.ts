import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { LessonBlock, ActivityBlock, ContentBlock, Lesson } from "./lib/types";
import { registry } from "./activities/registry";
import { contentRegistry } from "./content/registry";

function generateId(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

function createDefaultLesson(): Lesson {
  return {
    id: generateId(),
    title: "Untitled Lesson",
    flow: "step-by-step",
    activities: [],
  };
}

interface LessonStore {
  lesson: Lesson;
  selectedBlockId: string | null;

  setTitle(title: string): void;
  setFlow(flow: Lesson["flow"]): void;
  newLesson(): void;
  importLesson(lesson: Lesson): void;

  addBlock(type: string): void;
  addBlockAt(type: string, index: number): void;
  removeBlock(id: string): void;
  updateBlock(id: string, partial: Partial<ActivityBlock>): void;
  updateConfig(id: string, config: unknown): void;
  reorderBlocks(ids: string[]): void;
  selectBlock(id: string | null): void;

  getSelectedBlock(): LessonBlock | null;
}

export const useLessonStore = create<LessonStore>()(
  persist(
    (set, get) => ({
      lesson: createDefaultLesson(),
      selectedBlockId: null,

      setTitle(title) {
        set((s) => ({ lesson: { ...s.lesson, title } }));
      },

      setFlow(flow) {
        set((s) => ({ lesson: { ...s.lesson, flow } }));
      },

      newLesson() {
        set({ lesson: createDefaultLesson(), selectedBlockId: null });
      },

      importLesson(lesson) {
        set({ lesson, selectedBlockId: null });
      },

      addBlock(type) {
        const activityPlugin = registry.get(type);
        const contentPlugin = contentRegistry.get(type);

        let block: LessonBlock;

        if (activityPlugin) {
          block = {
            id: generateId(),
            kind: "activity",
            type,
            title: activityPlugin.label,
            config: activityPlugin.defaultConfig(),
            points: 10,
            required: false,
          } as ActivityBlock;
        } else if (contentPlugin) {
          block = {
            id: generateId(),
            kind: "content",
            type,
            title: contentPlugin.label,
            config: contentPlugin.defaultConfig(),
          } as ContentBlock;
        } else {
          return;
        }

        set((s) => ({
          lesson: { ...s.lesson, activities: [...s.lesson.activities, block] },
          selectedBlockId: block.id,
        }));
      },

      addBlockAt(type, index) {
        const activityPlugin = registry.get(type);
        const contentPlugin = contentRegistry.get(type);

        let block: LessonBlock;

        if (activityPlugin) {
          block = {
            id: generateId(),
            kind: "activity",
            type,
            title: activityPlugin.label,
            config: activityPlugin.defaultConfig(),
            points: 10,
            required: false,
          } as ActivityBlock;
        } else if (contentPlugin) {
          block = {
            id: generateId(),
            kind: "content",
            type,
            title: contentPlugin.label,
            config: contentPlugin.defaultConfig(),
          } as ContentBlock;
        } else {
          return;
        }

        set((s) => {
          const acts = [...s.lesson.activities];
          acts.splice(index, 0, block);
          return {
            lesson: { ...s.lesson, activities: acts },
            selectedBlockId: block.id,
          };
        });
      },

      removeBlock(id) {
        set((s) => ({
          lesson: {
            ...s.lesson,
            activities: s.lesson.activities.filter((b) => b.id !== id),
          },
          selectedBlockId: s.selectedBlockId === id ? null : s.selectedBlockId,
        }));
      },

      updateBlock(id, partial) {
        set((s) => ({
          lesson: {
            ...s.lesson,
            activities: s.lesson.activities.map((b) => (b.id === id ? { ...b, ...partial } : b)),
          },
        }));
      },

      updateConfig(id, config) {
        set((s) => ({
          lesson: {
            ...s.lesson,
            activities: s.lesson.activities.map((b) => (b.id === id ? { ...b, config } : b)),
          },
        }));
      },

      reorderBlocks(ids) {
        set((s) => {
          const map = new Map(s.lesson.activities.map((b) => [b.id, b]));
          const reordered = ids.map((id) => map.get(id)).filter(Boolean) as LessonBlock[];
          return { lesson: { ...s.lesson, activities: reordered } };
        });
      },

      selectBlock(id) {
        set({ selectedBlockId: id });
      },

      getSelectedBlock() {
        const { lesson, selectedBlockId } = get();
        return lesson.activities.find((b) => b.id === selectedBlockId) ?? null;
      },
    }),
    {
      name: "educomposer-lesson",
    }
  )
);
