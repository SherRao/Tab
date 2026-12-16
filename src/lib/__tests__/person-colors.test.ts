import { describe, expect, it } from "vitest";
import { IDENTICON_PALETTE } from "@/lib/identicon";
import { personColors } from "@/lib/person-colors";

const hueOf = (color: number) => IDENTICON_PALETTE[color].hue;
const COUNT = IDENTICON_PALETTE.length;

/** Steps between two colors on the wheel, the short way round. */
function steps(a: number, b: number): number {
  const d = Math.abs(a - b) % COUNT;
  return Math.min(d, COUNT - d);
}

describe("personColors", () => {
  it("gives each person the color closest to their picture", () => {
    const colors = personColors([
      { id: 1, hue: hueOf(3) + 4 },
      { id: 2, hue: hueOf(10) - 6 },
    ]);
    expect(colors.get(1)).toBe(3);
    expect(colors.get(2)).toBe(10);
  });

  it("keeps the first person's color in a clash and moves the next past its neighbors", () => {
    const colors = personColors([
      { id: 1, hue: hueOf(5) },
      { id: 2, hue: hueOf(5) },
    ]);
    expect(colors.get(1)).toBe(5);
    expect(steps(colors.get(2)!, 5)).toBe(2);
  });

  it("gives eight people with the same picture color no neighboring colors", () => {
    const people = Array.from({ length: 8 }, (_, i) => ({ id: i + 1, hue: hueOf(0) }));
    const used = [...personColors(people).values()];
    expect(new Set(used).size).toBe(8);
    for (const a of used) for (const b of used) if (a !== b) expect(steps(a, b)).toBeGreaterThan(1);
  });

  it("uses neighboring colors only once every color apart is taken", () => {
    const people = Array.from({ length: 9 }, (_, i) => ({ id: i + 1, hue: hueOf(0) }));
    const used = [...personColors(people).values()];
    expect(new Set(used).size).toBe(9);
    expect(used.some((a) => used.some((b) => steps(a, b) === 1))).toBe(true);
  });

  it("colors people with a picture first, so a guest never takes their color", () => {
    const colors = personColors([
      { id: 1, hue: null },
      { id: 2, hue: hueOf(0) },
    ]);
    expect(colors.get(2)).toBe(0);
    expect(colors.get(1)).toBe(8);
  });

  it("spreads people without a picture around the wheel", () => {
    const colors = personColors([1, 2, 3, 4].map((id) => ({ id, hue: null })));
    expect([...colors.values()]).toEqual([0, 8, 4, 12]);
  });

  it("keeps everyone's color when someone with a picture is added", () => {
    const before = [
      { id: 1, hue: hueOf(2) },
      { id: 2, hue: hueOf(9) },
    ];
    const first = personColors(before);
    const after = personColors([...before, { id: 3, hue: hueOf(2) }]);
    expect(after.get(1)).toBe(first.get(1));
    expect(after.get(2)).toBe(first.get(2));
  });

  it("repeats a color only past sixteen people", () => {
    const people = Array.from({ length: 17 }, (_, i) => ({ id: i + 1, hue: null }));
    const colors = personColors(people);
    expect(new Set([...colors.values()].slice(0, 16)).size).toBe(16);
    expect(colors.size).toBe(17);
  });
});
