import { describe, expect, it } from "vitest";
import { pictureHue } from "@/lib/picture-color";

type Rgba = [number, number, number, number];

function pixels(...runs: [Rgba, number][]): Uint8Array {
  const out: number[] = [];
  for (const [px, count] of runs) for (let i = 0; i < count; i++) out.push(...px);
  return Uint8Array.from(out);
}

const RED: Rgba = [220, 40, 40, 255];
const BLUE: Rgba = [40, 90, 220, 255];
const GREY: Rgba = [128, 128, 128, 255];

describe("pictureHue", () => {
  it("reads the hue of a solid color", () => {
    // sRGB red sits near 29° in OKLCH; blue near 264°.
    expect(pictureHue(pixels([[255, 0, 0, 255], 16]))).toBe(29);
    expect(pictureHue(pixels([BLUE, 16]))).toBeGreaterThan(255);
    expect(pictureHue(pixels([BLUE, 16]))).toBeLessThan(270);
  });

  it("finds a colorful subject on a grey ground", () => {
    expect(pictureHue(pixels([GREY, 90], [RED, 10]))).toBe(pictureHue(pixels([RED, 1])));
  });

  it("picks the color covering the most, weighted by how colorful it is", () => {
    expect(pictureHue(pixels([RED, 30], [BLUE, 70]))).toBe(pictureHue(pixels([BLUE, 1])));
  });

  it("ignores transparent pixels", () => {
    expect(pictureHue(pixels([[0, 0, 255, 0], 90], [RED, 10]))).toBe(pictureHue(pixels([RED, 1])));
  });

  it("returns null for a grey, black and white, or empty picture", () => {
    expect(pictureHue(pixels([GREY, 50], [[0, 0, 0, 255], 25], [[255, 255, 255, 255], 25]))).toBe(
      null,
    );
    expect(pictureHue(pixels([GREY, 97], [RED, 3]))).toBe(null);
    expect(pictureHue(new Uint8Array())).toBe(null);
    expect(pictureHue(pixels([RED, 10]).map((v, i) => (i % 4 === 3 ? 0 : v)))).toBe(null);
  });
});
