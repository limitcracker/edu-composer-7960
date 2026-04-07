import type { ActivityPlugin } from "../../lib/types";
import type { OrderConfig, OrderState } from "./types";
import { shuffleOrder, scoreOrder } from "./types";
import { OrderPlayer } from "./Player";
import { OrderEditor } from "./Editor";

export const orderPlugin: ActivityPlugin<OrderConfig, OrderState> = {
  kind: "activity",
  type: "order",
  label: "Place in Order",
  category: "Quiz",

  defaultConfig(): OrderConfig {
    return {
      prompt: "Put the following steps in the correct order.",
      items: [
        "Write the source code",
        "Save the file",
        "Compile the program",
        "Run the executable",
        "Check the output",
      ],
    };
  },

  defaultState(): OrderState {
    return { arrangement: [] };
  },

  Player: OrderPlayer,
  Editor: OrderEditor,

  getScore(config: OrderConfig, state: OrderState): number | null {
    if (!state.arrangement?.length) return null;
    return scoreOrder(config, state);
  },

  isComplete(state: OrderState): boolean {
    return (state.arrangement?.length ?? 0) > 0;
  },
};
