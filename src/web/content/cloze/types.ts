export interface ClozeConfig {
  /** Text with {{answer}} placeholders */
  text: string;
  /** Extra distractor options shown in every blank's dropdown (not answers to any blank) */
  distractors: string[];
  caption: string;
}
