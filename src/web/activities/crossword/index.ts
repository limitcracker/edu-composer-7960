import type { ActivityPlugin } from "../../lib/types";
import type { CrosswordConfig, CrosswordState } from "./types";
import { computeLayout, scoreCrossword } from "./types";
import { CrosswordPlayer } from "./Player";
import { CrosswordEditor } from "./Editor";

export const crosswordPlugin: ActivityPlugin<CrosswordConfig, CrosswordState> = {
  kind: "activity",
  type: "crossword",
  label: "Crossword",
  category: "Quiz",

  defaultConfig(): CrosswordConfig {
    return {
      title: "",
      words: [
        { word: "PYTHON", clue: "A popular high-level programming language" },
        { word: "LOOP", clue: "Repeat a block of code" },
        { word: "PRINT", clue: "Output text to the console" },
        { word: "LIST", clue: "Ordered, mutable collection in Python" },
        { word: "TYPE", clue: "Determines the kind of a value" },
      ],
    };
  },

  defaultState(): CrosswordState {
    return { cells: {} };
  },

  Player: CrosswordPlayer,
  Editor: CrosswordEditor,

  getScore(config: CrosswordConfig, state: CrosswordState): number | null {
    const layout = computeLayout(config.words);
    if (layout.placed.length === 0) return null;
    const { correct, total } = scoreCrossword(layout, state.cells ?? {});
    return Math.round((correct / total) * 100);
  },

  isComplete(state: CrosswordState): boolean {
    // At least one cell filled — let them submit whenever
    return Object.values(state.cells ?? {}).some((v) => v.trim().length > 0);
  },
};
