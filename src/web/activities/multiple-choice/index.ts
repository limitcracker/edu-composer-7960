import type { ActivityPlugin } from "../../lib/types";
import type { MultipleChoiceConfig, MultipleChoiceState } from "./types";
import { Player } from "./Player";
import { Editor } from "./Editor";

export const multipleChoicePlugin: ActivityPlugin<MultipleChoiceConfig, MultipleChoiceState> = {
  kind: "activity",
  type: "multiple-choice",
  label: "Multiple Choice",
  category: "Quiz",

  defaultConfig(): MultipleChoiceConfig {
    return {
      question: "",
      options: ["", "", "", ""],
      correctIndex: 0,
      shuffle: true,
    };
  },

  defaultState(): MultipleChoiceState {
    return {
      selectedIndex: null,
      shuffledOrder: null,
    };
  },

  Player,
  Editor,

  getScore(config: MultipleChoiceConfig, state: MultipleChoiceState): number | null {
    if (state.selectedIndex === null) return null;
    return state.selectedIndex === config.correctIndex ? 100 : 0;
  },

  isComplete(state: MultipleChoiceState): boolean {
    return state.selectedIndex !== null;
  },
};
