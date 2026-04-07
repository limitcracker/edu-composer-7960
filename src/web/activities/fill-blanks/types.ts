export interface FillBlanksConfig {
  /** Text with {{answer}} placeholders. Markdown supported outside blanks. */
  text: string;
  caseSensitive: boolean;
}

export interface FillBlanksState {
  /** One entry per blank, in order of appearance */
  answers: string[];
}

/** Parse text into segments: plain text or a blank with its expected answer */
export type Segment =
  | { kind: "text"; value: string }
  | { kind: "blank"; index: number; answer: string };

export function parseSegments(text: string): Segment[] {
  const segments: Segment[] = [];
  const re = /\{\{([^}]*)\}\}/g;
  let last = 0;
  let blankIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = re.exec(text)) !== null) {
    if (match.index > last) {
      segments.push({ kind: "text", value: text.slice(last, match.index) });
    }
    segments.push({ kind: "blank", index: blankIndex++, answer: match[1].trim() });
    last = match.index + match[0].length;
  }
  if (last < text.length) {
    segments.push({ kind: "text", value: text.slice(last) });
  }
  return segments;
}

export function countBlanks(text: string): number {
  return (text.match(/\{\{[^}]*\}\}/g) ?? []).length;
}
