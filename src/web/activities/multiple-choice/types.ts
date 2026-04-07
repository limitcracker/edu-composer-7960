export interface MultipleChoiceConfig {
  question: string;
  options: string[];
  correctIndex: number;
  shuffle: boolean;
}

export interface MultipleChoiceState {
  selectedIndex: number | null;
  shuffledOrder: number[] | null;
}
