import { describe, expect, it } from "vitest";
import { IDENTICON_PALETTE, IDENTICON_SIZE, identicon } from "@/lib/identicon";

const ids = Array.from({ length: 200 }, (_, i) => i + 1);

describe("identicon", () => {
  it("gives the same result for the same id", () => {
    expect(identicon(42)).toEqual(identicon(42));
  });

  it("draws a 5x5 grid mirrored left to right with at least one cell on", () => {
    for (const id of ids) {
      const { cells, color } = identicon(id);
      expect(cells).toHaveLength(IDENTICON_SIZE * IDENTICON_SIZE);
      expect(cells.some(Boolean)).toBe(true);
      expect(color).toBeGreaterThanOrEqual(0);
      expect(color).toBeLessThan(IDENTICON_PALETTE.length);
      for (let row = 0; row < IDENTICON_SIZE; row++) {
        const line = cells.slice(row * IDENTICON_SIZE, (row + 1) * IDENTICON_SIZE);
        expect(line).toEqual([...line].reverse());
      }
    }
  });

  it("gives at least 150 distinct grids for ids 1-200", () => {
    const grids = new Set(ids.map((id) => identicon(id).cells.map(Number).join("")));
    expect(grids.size).toBeGreaterThanOrEqual(150);
  });

  it("uses more than one palette color across ids", () => {
    const colors = new Set(ids.map((id) => identicon(id).color));
    expect(colors.size).toBe(IDENTICON_PALETTE.length);
  });
});
