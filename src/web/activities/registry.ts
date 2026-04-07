import type { ActivityPlugin } from "../lib/types";
import { multipleChoicePlugin } from "./multiple-choice";
import { fillBlanksPlugin } from "./fill-blanks";
import { matchingPairsPlugin } from "./matching-pairs";
import { crosswordPlugin } from "./crossword";
import { orderPlugin } from "./order";

export const registry = new Map<string, ActivityPlugin>([
  [multipleChoicePlugin.type, multipleChoicePlugin as ActivityPlugin],
  [fillBlanksPlugin.type, fillBlanksPlugin as ActivityPlugin],
  [matchingPairsPlugin.type, matchingPairsPlugin as ActivityPlugin],
  [crosswordPlugin.type, crosswordPlugin as ActivityPlugin],
  [orderPlugin.type, orderPlugin as ActivityPlugin],
]);

// All plugins as array (for palette rendering)
export const allPlugins: ActivityPlugin[] = Array.from(registry.values());

// Plugins grouped by category
export function getPluginsByCategory(): Record<string, ActivityPlugin[]> {
  const groups: Record<string, ActivityPlugin[]> = {};
  for (const plugin of allPlugins) {
    if (!groups[plugin.category]) groups[plugin.category] = [];
    groups[plugin.category].push(plugin);
  }
  return groups;
}
