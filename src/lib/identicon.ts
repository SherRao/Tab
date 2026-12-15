/**
 * Generated profile pictures. A 5x5 grid mirrored left to right, colored from
 * a fixed palette, derived only from the account id so it never changes
 * when the user edits their name. Pure and dependency-free (no `node:crypto`)
 * so it runs in client components too.
 */

export const IDENTICON_SIZE = 5;

/**
 * Sixteen colors evenly spaced around the color wheel, each at the same
 * lightness and chroma (OKLCH) so none stands out. `hue` is that OKLCH hue in
 * degrees; `fg` draws the picture, `bg` is its ground and a name pill's fill,
 * and `text` is a name written on `bg`. Shared by generated pictures and the
 * colors people get on a tab (`src/lib/person-colors.ts`).
 */
export const IDENTICON_PALETTE = [
  { hue: 15, fg: "#955258", bg: "#fde0e1", text: "#613337" },
  { hue: 37.5, fg: "#955643", bg: "#fde1d8", text: "#603528" },
  { hue: 60, fg: "#8e5c30", bg: "#f9e3d2", text: "#5c391b" },
  { hue: 82.5, fg: "#826424", bg: "#f3e6d0", text: "#543f13" },
  { hue: 105, fg: "#716c28", bg: "#ebead1", text: "#484415" },
  { hue: 127.5, fg: "#5a7238", bg: "#e2ecd5", text: "#384920" },
  { hue: 150, fg: "#40774d", bg: "#d9efdd", text: "#264c2f" },
  { hue: 172.5, fg: "#217963", bg: "#d3f0e5", text: "#104e3f" },
  { hue: 195, fg: "#007879", bg: "#d0efef", text: "#004d4d" },
  { hue: 217.5, fg: "#11758b", bg: "#d0eef7", text: "#054b59" },
  { hue: 240, fg: "#326f97", bg: "#d5ebfc", text: "#1c4762" },
  { hue: 262.5, fg: "#4d689c", bg: "#dce8ff", text: "#2f4266" },
  { hue: 285, fg: "#64619a", bg: "#e5e5fe", text: "#3f3d64" },
  { hue: 307.5, fg: "#775b91", bg: "#eee3fa", text: "#4c385e" },
  { hue: 330, fg: "#865581", bg: "#f5e0f3", text: "#563553" },
  { hue: 352.5, fg: "#90526e", bg: "#fbdfea", text: "#5d3346" },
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
  // 15 bits pick the left three columns of five rows; the bits above pick the color.
  let columns = Array.from({ length: IDENTICON_SIZE }, (_, row) =>
    [0, 1, 2].map((col) => ((h >>> (row * 3 + col)) & 1) === 1),
  );
  if (!columns.some((row) => row.some(Boolean))) columns = FALLBACK_COLUMNS;
  return {
    color: (h >>> 15) % IDENTICON_PALETTE.length,
    cells: columns.flatMap(mirrorRow),
  };
}
