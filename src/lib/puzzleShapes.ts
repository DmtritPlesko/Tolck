export type ChallengeType = "missing_letters" | "anagram" | "first_last";

export interface PuzzlePieceData {
  index: number;
  word: { id: string; word: string; translation: string };
  challengeType: ChallengeType;
  solved: boolean;
  scrambledDisplay: string;
}

export function getGridForCount(count: number): { cols: number; rows: number; total: number } {
  if (count >= 16) return { cols: 4, rows: 4, total: 16 };
  if (count >= 12) return { cols: 4, rows: 3, total: 12 };
  if (count >= 9) return { cols: 3, rows: 3, total: 9 };
  if (count >= 6) return { cols: 3, rows: 2, total: 6 };
  if (count >= 4) return { cols: 2, rows: 2, total: 4 };
  return { cols: 2, rows: 1, total: 2 };
}

export function shuffleString(str: string): string {
  const arr = str.split("");
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  const result = arr.join("");
  return result === str && str.length > 1 ? shuffleString(str) : result;
}

export function generateChallenge(word: string): { type: ChallengeType; display: string } {
  const types: ChallengeType[] = ["missing_letters", "anagram", "first_last"];
  const type = types[Math.floor(Math.random() * types.length)];
  if (word.length <= 2) return { type: "missing_letters", display: "_".repeat(word.length) };
  switch (type) {
    case "missing_letters": {
      const chars = word.split("");
      const hideCount = Math.max(1, Math.ceil(chars.length * 0.4));
      const indices = new Set<number>();
      while (indices.size < hideCount) {
        const idx = Math.floor(Math.random() * chars.length);
        if (chars[idx] !== " ") indices.add(idx);
      }
      return { type, display: chars.map((c, i) => (indices.has(i) ? "_" : c)).join("") };
    }
    case "anagram":
      return { type, display: shuffleString(word) };
    case "first_last": {
      if (word.length <= 3) return { type: "missing_letters", display: word[0] + "_".repeat(word.length - 1) };
      return { type, display: word[0] + "_".repeat(word.length - 2) + word[word.length - 1] };
    }
  }
}

export function getChallengeInfo(type: ChallengeType): { label: string; description: string; icon: string } {
  switch (type) {
    case "missing_letters":
      return { label: "Заполни пропуски", description: "Впиши недостающие буквы", icon: "✏️" };
    case "anagram":
      return { label: "Анаграмма", description: "Собери слово из перемешанных букв", icon: "🔀" };
    case "first_last":
      return { label: "Угадай слово", description: "Восстанови слово по первой и последней букве", icon: "🔤" };
  }
}

// --- SVG Jigsaw Path Generation ---

type EdgeType = "flat" | "tab" | "slot";

function getPieceEdges(row: number, col: number, rows: number, cols: number) {
  return {
    top: (row === 0 ? "flat" : (row - 1 + col) % 2 === 0 ? "slot" : "tab") as EdgeType,
    right: (col === cols - 1 ? "flat" : (row + col) % 2 === 0 ? "tab" : "slot") as EdgeType,
    bottom: (row === rows - 1 ? "flat" : (row + col) % 2 === 0 ? "tab" : "slot") as EdgeType,
    left: (col === 0 ? "flat" : (row + col - 1) % 2 === 0 ? "slot" : "tab") as EdgeType,
  };
}

export const CELL_SIZE = 100;
export const TAB_SIZE = 16;

export function generatePiecePath(
  row: number, col: number,
  rows: number, cols: number,
  w = CELL_SIZE, h = CELL_SIZE, tab = TAB_SIZE
): string {
  const edges = getPieceEdges(row, col, rows, cols);
  const x = col * w;
  const y = row * h;

  let d = `M ${x} ${y}`;

  // Top edge: left → right
  if (edges.top === "flat") {
    d += ` L ${x + w} ${y}`;
  } else {
    const dy = edges.top === "tab" ? -tab : tab;
    d += ` L ${x + w * 0.38} ${y}`;
    d += ` C ${x + w * 0.38} ${y + dy * 0.7}, ${x + w * 0.35} ${y + dy}, ${x + w * 0.5} ${y + dy}`;
    d += ` C ${x + w * 0.65} ${y + dy}, ${x + w * 0.62} ${y + dy * 0.7}, ${x + w * 0.62} ${y}`;
    d += ` L ${x + w} ${y}`;
  }

  // Right edge: top → bottom
  if (edges.right === "flat") {
    d += ` L ${x + w} ${y + h}`;
  } else {
    const dx = edges.right === "tab" ? tab : -tab;
    d += ` L ${x + w} ${y + h * 0.38}`;
    d += ` C ${x + w + dx * 0.7} ${y + h * 0.38}, ${x + w + dx} ${y + h * 0.35}, ${x + w + dx} ${y + h * 0.5}`;
    d += ` C ${x + w + dx} ${y + h * 0.65}, ${x + w + dx * 0.7} ${y + h * 0.62}, ${x + w} ${y + h * 0.62}`;
    d += ` L ${x + w} ${y + h}`;
  }

  // Bottom edge: right → left
  if (edges.bottom === "flat") {
    d += ` L ${x} ${y + h}`;
  } else {
    const dy = edges.bottom === "tab" ? tab : -tab;
    d += ` L ${x + w * 0.62} ${y + h}`;
    d += ` C ${x + w * 0.62} ${y + h + dy * 0.7}, ${x + w * 0.65} ${y + h + dy}, ${x + w * 0.5} ${y + h + dy}`;
    d += ` C ${x + w * 0.35} ${y + h + dy}, ${x + w * 0.38} ${y + h + dy * 0.7}, ${x + w * 0.38} ${y + h}`;
    d += ` L ${x} ${y + h}`;
  }

  // Left edge: bottom → top
  if (edges.left === "flat") {
    d += ` L ${x} ${y}`;
  } else {
    const dx = edges.left === "tab" ? -tab : tab;
    d += ` L ${x} ${y + h * 0.62}`;
    d += ` C ${x + dx * 0.7} ${y + h * 0.62}, ${x + dx} ${y + h * 0.65}, ${x + dx} ${y + h * 0.5}`;
    d += ` C ${x + dx} ${y + h * 0.35}, ${x + dx * 0.7} ${y + h * 0.38}, ${x} ${y + h * 0.38}`;
    d += ` L ${x} ${y}`;
  }

  return d + " Z";
}

export const PIECE_FILLS = [
  "#8b5cf6", "#3b82f6", "#10b981", "#f97316",
  "#ec4899", "#6366f1", "#22c55e", "#ef4444",
  "#d946ef", "#14b8a6", "#f59e0b", "#0ea5e9",
  "#84cc16", "#f43f5e", "#06b6d4", "#a855f7",
];
