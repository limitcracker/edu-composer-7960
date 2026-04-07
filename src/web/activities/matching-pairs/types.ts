export interface Pair {
  left: string;  // term / prompt
  right: string; // definition / answer
}

export interface MatchingPairsConfig {
  prompt: string;   // optional instruction above the pairs
  pairs: Pair[];    // 2–8 pairs
}

export interface MatchingPairsState {
  /** map: left index → right index the student connected it to, or null */
  matches: Record<number, number | null>;
  /** which left item is currently "selected" awaiting a right pick */
  selected: number | null;
  /** shuffled order of right-side items (indices into config.pairs) */
  rightOrder: number[];
}
