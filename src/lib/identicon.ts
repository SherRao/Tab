/**
 * Generated profile pictures. A 5x5 grid mirrored left to right, colored from
 * a small fixed palette, derived only from the account id so it never changes
 * when the user edits their name. Pure and dependency-free (no `node:crypto`)
 * so it runs in client components too.
 */

export const IDENTICON_SIZE = 5;

/** Muted foreground/background pairs that sit on the paper background. */
export const IDENTICON_PALETTE = [
  { fg: "#0e7a54", bg: "#dcefe5" },
  { fg: "#b4532a", bg: "#f7e3d7" },
  { fg: "#3f5f9a", bg: "#dfe6f3" },
  { fg: "#8a4f8f", bg: "#efe0f0" },
  { fg: "#a07a12", bg: "#f5ecd0" },
  { fg: "#2f7f86", bg: "#d8eeef" },
  { fg: "#9b3d4a", bg: "#f4dde0" },
  { fg: "#5b6b2e", bg: "#e7ecd6" },
] as const;

export interface Identicon {
  /** Index into `IDENTICON_PALETTE`. */
  color: number;
  /** Row-major 5x5 cells; true is filled. Always mirrored and never empty. */
  cells: boolean[];
}

/** A plus sign, used when the hash happens to switch every cell off. */
const FALLBACK_COLUMNS = [
  [false, false, true],
  [false, false, true],
  [true, true, true],
  [false, false, true],
  [false, false, true],
];

/** 32-bit FNV-1a, finished with an avalanche mix so nearby ids spread out. */
function hash(input: string): number {
  let h = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    h ^= input.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  h ^= h >>> 16;
  h = Math.imul(h, 0x85ebca6b);
  h ^= h >>> 13;
  h = Math.imul(h, 0xc2b2ae35);
  h ^= h >>> 16;
  return h >>> 0;
}

/** Mirror three left-hand columns (the last is the center) into a full row. */
function mirrorRow(left: boolean[]): boolean[] {
  return [left[0], left[1], left[2], left[1], left[0]];
}

export function identicon(userId: number): Identicon {
  const h = hash(`tab:${userId}`);
  // 15 bits pick the left three columns of five rows; the next 3 bits pick the color.
  let columns = Array.from({ length: IDENTICON_SIZE }, (_, row) =>
    [0, 1, 2].map((col) => ((h >>> (row * 3 + col)) & 1) === 1),
  );
  if (!columns.some((row) => row.some(Boolean))) columns = FALLBACK_COLUMNS;
  return {
    color: (h >>> 15) % IDENTICON_PALETTE.length,
    cells: columns.flatMap(mirrorRow),
  };
}
