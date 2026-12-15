import { describe, expect, it } from "vitest";
import { IDENTICON_PALETTE, IDENTICON_SIZE, identicon } from "@/lib/identicon";

function luminance(hex: string): number {
  const [r, g, b] = [1, 3, 5].map((i) => {
    const c = parseInt(hex.slice(i, i + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}

const ids = Array.from({ length: 400 }, (_, i) => i + 1);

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

  it("gives at least 300 distinct grids for ids 1-400", () => {
    const grids = new Set(ids.map((id) => identicon(id).cells.map(Number).join("")));
    expect(grids.size).toBeGreaterThanOrEqual(300);
  });

  it("uses more than one palette color across ids", () => {
    const colors = new Set(ids.map((id) => identicon(id).color));
    expect(colors.size).toBe(IDENTICON_PALETTE.length);
  });

  it("spaces sixteen hues evenly around the wheel", () => {
    expect(IDENTICON_PALETTE).toHaveLength(16);
    IDENTICON_PALETTE.forEach(({ hue }, i) => {
      expect(hue).toBe((IDENTICON_PALETTE[0].hue + i * 22.5) % 360);
    });
  });

  it("keeps names readable on every color, and pictures visible on their ground", () => {
    for (const { fg, bg, text } of IDENTICON_PALETTE) {
      expect(contrast(text, bg)).toBeGreaterThanOrEqual(4.5);
      expect(contrast(fg, bg)).toBeGreaterThanOrEqual(3);
    }
  });
});
