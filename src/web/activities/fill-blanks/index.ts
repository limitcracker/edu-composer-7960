import type { ActivityPlugin } from "../../lib/types";
import type { FillBlanksConfig, FillBlanksState } from "./types";
import { countBlanks, parseSegments } from "./types";
import { FillBlanksPlayer } from "./Player";
import { FillBlanksEditor } from "./Editor";

export const fillBlanksPlugin: ActivityPlugin<FillBlanksConfig, FillBlanksState> = {
  kind: "activity",
  type: "fill-blanks",
  label: "Fill in the Blanks",
  category: "Quiz",

  defaultConfig(): FillBlanksConfig {
    return {
      text: "",
      caseSensitive: false,
    };
  },

  defaultState(): FillBlanksState {
    return { answers: [] };
  },

  Player: FillBlanksPlayer,
  Editor: FillBlanksEditor,

  getScore(config: FillBlanksConfig, state: FillBlanksState): number | null {
    const segments = parseSegments(config.text);
    const blanks = segments.filter((s) => s.kind === "blank");
    if (blanks.length === 0) return null;

    let correct = 0;
    for (const seg of blanks) {
      if (seg.kind !== "blank") continue;
      const given = (state.answers[seg.index] ?? "").trim();
      const expected = seg.answer.trim();
      const match = config.caseSensitive
        ? given === expected
        : given.toLowerCase() === expected.toLowerCase();
      if (match) correct++;
    }
    return Math.round((correct / blanks.length) * 100);
  },

  isComplete(state: FillBlanksState): boolean {
    // Need at least one answer and no empty slots
    const answers = state.answers ?? [];
    return answers.length > 0 && answers.every((a) => (a ?? "").trim().length > 0);
  },
};
