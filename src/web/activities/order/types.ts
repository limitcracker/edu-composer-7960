export interface OrderConfig {
  prompt: string;       // instruction shown above
  items: string[];      // items in CORRECT order
}

export interface OrderState {
  /** current arrangement — indices into config.items, shuffled by default */
  arrangement: number[];
}

/** Fisher-Yates shuffle — guaranteed different from identity if len > 1 */
export function shuffleOrder(n: number): number[] {
  const arr = Array.from({ length: n }, (_, i) => i);
  for (let i = n - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  // If identical to sorted (very unlikely but possible for n=2), swap first two
  if (arr.every((v, i) => v === i) && n > 1) {
    [arr[0], arr[1]] = [arr[1], arr[0]];
  }
  return arr;
}

export function scoreOrder(config: OrderConfig, state: OrderState): number {
  const arr = state.arrangement;
  if (arr.length !== config.items.length) return 0;
  const correct = arr.filter((v, i) => v === i).length;
  return Math.round((correct / config.items.length) * 100);
}
