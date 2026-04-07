import type { ActivityPlugin } from "../../lib/types";
import type { MatchingPairsConfig, MatchingPairsState } from "./types";
import { MatchingPairsPlayer } from "./Player";
import { MatchingPairsEditor } from "./Editor";

export const matchingPairsPlugin: ActivityPlugin<MatchingPairsConfig, MatchingPairsState> = {
  kind: "activity",
  type: "matching-pairs",
  label: "Matching Pairs",
  category: "Quiz",

  defaultConfig(): MatchingPairsConfig {
    return {
      prompt: "",
      pairs: [
        { left: "", right: "" },
        { left: "", right: "" },
        { left: "", right: "" },
        { left: "", right: "" },
      ],
    };
  },

  defaultState(): MatchingPairsState {
    return { matches: {}, selected: null, rightOrder: [] };
  },

  Player: MatchingPairsPlayer,
  Editor: MatchingPairsEditor,

  getScore(config: MatchingPairsConfig, state: MatchingPairsState): number | null {
    const pairs = config.pairs;
    if (!pairs.length) return null;
    const correct = pairs.filter((_, i) => state.matches?.[i] === i).length;
    return Math.round((correct / pairs.length) * 100);
  },

  isComplete(state: MatchingPairsState): boolean {
    // All pairs must have a match selected
    const matched = Object.values(state.matches ?? {}).filter((v) => v !== null).length;
    // We need to compare against pair count — stored in rightOrder length
    const total = state.rightOrder?.length ?? 0;
    return total > 0 && matched >= total;
  },
};
