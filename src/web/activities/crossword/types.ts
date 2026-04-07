export interface CrosswordWord {
  word: string;   // uppercase, letters only
  clue: string;
}

export interface CrosswordConfig {
  title: string;
  words: CrosswordWord[];
}

export interface CrosswordState {
  /** cell key "r,c" → typed letter (uppercase) */
  cells: Record<string, string>;
}

// ── Layout types ──────────────────────────────────────────────────────────────

export type Direction = "across" | "down";

export interface PlacedWord {
  word: string;
  clue: string;
  row: number;    // top-left cell
  col: number;
  direction: Direction;
  number: number; // clue number
}

export interface CrosswordLayout {
  placed: PlacedWord[];
  rows: number;
  cols: number;
  offsetRow: number; // shift applied so all rows >= 0
  offsetCol: number;
}

// ── Layout engine ─────────────────────────────────────────────────────────────

function normalize(w: string): string {
  return w.toUpperCase().replace(/[^A-Z]/g, "");
}

interface Candidate {
  word: CrosswordWord;
  row: number;
  col: number;
  direction: Direction;
  intersections: number;
}

export function computeLayout(words: CrosswordWord[]): CrosswordLayout {
  const cleaned = words
    .map((w) => ({ ...w, word: normalize(w.word) }))
    .filter((w) => w.word.length >= 2);

  if (cleaned.length === 0) {
    return { placed: [], rows: 0, cols: 0, offsetRow: 0, offsetCol: 0 };
  }

  // Sort longest first — gives better intersection chances
  const sorted = [...cleaned].sort((a, b) => b.word.length - a.word.length);

  // placed words in raw coords (may go negative)
  const placed: Array<{ word: CrosswordWord; row: number; col: number; direction: Direction }> = [];

  // occupancy map: "r,c" → letter
  const grid: Record<string, string> = {};

  function canPlace(
    word: string,
    row: number,
    col: number,
    dir: Direction
  ): { ok: boolean; intersections: number } {
    let intersections = 0;
    const dr = dir === "down" ? 1 : 0;
    const dc = dir === "across" ? 1 : 0;

    // Check one cell before start — must be empty (no word continuation)
    const br = row - dr;
    const bc = col - dc;
    if (grid[`${br},${bc}`]) return { ok: false, intersections: 0 };

    for (let i = 0; i < word.length; i++) {
      const r = row + dr * i;
      const c = col + dc * i;
      const key = `${r},${c}`;
      const existing = grid[key];

      if (existing) {
        if (existing !== word[i]) return { ok: false, intersections: 0 };
        intersections++;
      } else {
        // Cell is empty — check perpendicular neighbors aren't occupied by unrelated letters
        const pr = r + dc; // perpendicular
        const pc = c + dr;
        const mr = r - dc;
        const mc = c - dr;
        if (grid[`${pr},${pc}`] || grid[`${mr},${mc}`]) return { ok: false, intersections: 0 };
      }
    }

    // Check one cell after end — must be empty
    const er = row + dr * word.length;
    const ec = col + dc * word.length;
    if (grid[`${er},${ec}`]) return { ok: false, intersections: 0 };

    return { ok: true, intersections };
  }

  function placeWord(word: string, row: number, col: number, dir: Direction) {
    const dr = dir === "down" ? 1 : 0;
    const dc = dir === "across" ? 1 : 0;
    for (let i = 0; i < word.length; i++) {
      grid[`${row + dr * i},${col + dc * i}`] = word[i];
    }
  }

  // Place first word horizontally at 0,0
  const first = sorted[0];
  placed.push({ word: first, row: 0, col: 0, direction: "across" });
  placeWord(first.word, 0, 0, "across");

  // Place remaining words
  for (let wi = 1; wi < sorted.length; wi++) {
    const wobj = sorted[wi];
    const w = wobj.word;
    const best: Candidate[] = [];

    // Try to intersect each already-placed word
    for (const p of placed) {
      const perpDir: Direction = p.direction === "across" ? "down" : "across";
      const dr = p.direction === "down" ? 1 : 0;
      const dc = p.direction === "across" ? 1 : 0;

      // For each letter in the placed word that also appears in w
      for (let pi = 0; pi < p.word.word.length; pi++) {
        const letter = p.word.word[pi];
        for (let wi2 = 0; wi2 < w.length; wi2++) {
          if (w[wi2] !== letter) continue;
          // The intersection cell is at placed word's pi-th letter
          const ir = p.row + dr * pi;
          const ic = p.col + dc * pi;
          // New word starts wi2 letters before intersection
          const pdr = perpDir === "down" ? 1 : 0;
          const pdc = perpDir === "across" ? 1 : 0;
          const nr = ir - pdr * wi2;
          const nc = ic - pdc * wi2;
          const { ok, intersections } = canPlace(w, nr, nc, perpDir);
          if (ok) {
            best.push({ word: wobj, row: nr, col: nc, direction: perpDir, intersections });
          }
        }
      }
    }

    if (best.length > 0) {
      // Pick candidate with most intersections
      best.sort((a, b) => b.intersections - a.intersections);
      const chosen = best[0];
      placed.push({ word: wobj, row: chosen.row, col: chosen.col, direction: chosen.direction });
      placeWord(w, chosen.row, chosen.col, chosen.direction);
    } else {
      // No intersection found — place below everything so far with a gap
      const occupiedRows = Object.keys(grid).map((k) => parseInt(k.split(",")[0]));
      const maxRow = occupiedRows.length > 0 ? Math.max(...occupiedRows) : 0;
      const startRow = maxRow + 2;
      placed.push({ word: wobj, row: startRow, col: 0, direction: "across" });
      placeWord(w, startRow, 0, "across");
    }
  }

  // Normalize coords so all >= 0
  const allRows = Object.keys(grid).map((k) => parseInt(k.split(",")[0]));
  const allCols = Object.keys(grid).map((k) => parseInt(k.split(",")[1]));
  const minRow = Math.min(...allRows);
  const minCol = Math.min(...allCols);
  const maxRow = Math.max(...allRows);
  const maxCol = Math.max(...allCols);

  const offsetRow = -minRow;
  const offsetCol = -minCol;

  // Assign clue numbers: scan grid top-left to bottom-right
  // A cell gets a number if it starts an across or down word
  const numberedCells: Record<string, number> = {};
  let nextNum = 1;

  const normalizedPlaced = placed.map((p) => ({
    ...p,
    row: p.row + offsetRow,
    col: p.col + offsetCol,
  }));

  // Sort placed by row then col to assign numbers in reading order
  const startCells: Array<{ r: number; c: number }> = [];
  for (const p of normalizedPlaced) {
    const key = `${p.row},${p.col}`;
    if (!startCells.find((s) => s.r === p.row && s.c === p.col)) {
      startCells.push({ r: p.row, c: p.col });
    }
  }
  startCells.sort((a, b) => a.r !== b.r ? a.r - b.r : a.c - b.c);

  // Re-collect unique start cells across all placed words
  const uniqueStarts = new Map<string, number>();
  for (const p of normalizedPlaced) {
    const key = `${p.row},${p.col}`;
    if (!uniqueStarts.has(key)) {
      uniqueStarts.set(key, nextNum++);
    }
    numberedCells[key] = uniqueStarts.get(key)!;
  }

  const placedWords: PlacedWord[] = normalizedPlaced.map((p) => ({
    word: p.word.word,
    clue: p.word.clue,
    row: p.row,
    col: p.col,
    direction: p.direction,
    number: numberedCells[`${p.row},${p.col}`],
  }));

  // Sort by number
  placedWords.sort((a, b) => a.number - b.number || (a.direction === "across" ? -1 : 1));

  return {
    placed: placedWords,
    rows: maxRow - minRow + 1,
    cols: maxCol - minCol + 1,
    offsetRow,
    offsetCol,
  };
}

// ── Scoring helper ────────────────────────────────────────────────────────────

export function scoreCrossword(layout: CrosswordLayout, cells: Record<string, string>): { correct: number; total: number } {
  // Score per word: all letters must be correct
  let correct = 0;
  const total = layout.placed.length;
  for (const p of layout.placed) {
    const dr = p.direction === "down" ? 1 : 0;
    const dc = p.direction === "across" ? 1 : 0;
    let wordCorrect = true;
    for (let i = 0; i < p.word.length; i++) {
      const key = `${p.row + dr * i},${p.col + dc * i}`;
      if ((cells[key] ?? "").toUpperCase() !== p.word[i]) {
        wordCorrect = false;
        break;
      }
    }
    if (wordCorrect) correct++;
  }
  return { correct, total };
}
