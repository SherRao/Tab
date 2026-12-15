import { IDENTICON_PALETTE } from "@/lib/identicon";

const COUNT = IDENTICON_PALETTE.length;

export interface ColorCandidate {
  id: number;
  /** Main hue of their picture (OKLCH degrees), or null with no picture or no clear color. */
  hue: number | null;
}

/** Steps between two colors on the wheel, the short way round. */
function steps(a: number, b: number): number {
  const d = Math.abs(a - b) % COUNT;
  return Math.min(d, COUNT - d);
}

/** Degrees between two hues, the short way round. */
function hueDistance(a: number, b: number): number {
  const d = Math.abs(a - b) % 360;
  return Math.min(d, 360 - d);
}

/**
 * Each person's color on a tab, as an index into `IDENTICON_PALETTE`, keyed by
 * id. People with a picture hue go first, in the order given (the order they
 * were added), each taking the free color closest to their hue; people
 * without one follow, each taking the free color farthest from those in use.
 *
 * Free means used the fewest times so far. Among those, a color whose
 * neighbors on the wheel are also unused is preferred, so up to eight people
 * never get neighboring colors. Colors repeat only past sixteen people.
 */
export function personColors(people: ColorCandidate[]): Map<number, number> {
  const uses = Array.from({ length: COUNT }, () => 0);
  const out = new Map<number, number>();

  function freeColors(): number[] {
    const fewest = Math.min(...uses);
    const least = [...uses.keys()].filter((i) => uses[i] === fewest);
    const apart = least.filter(
      (i) => uses[(i + 1) % COUNT] === fewest && uses[(i + COUNT - 1) % COUNT] === fewest,
    );
    return apart.length > 0 ? apart : least;
  }

  function take(id: number, color: number) {
    uses[color]++;
    out.set(id, color);
  }

  for (const { id, hue } of people) {
    if (hue == null) continue;
    const [closest] = freeColors().sort(
      (x, y) =>
        hueDistance(IDENTICON_PALETTE[x].hue, hue) - hueDistance(IDENTICON_PALETTE[y].hue, hue),
    );
    take(id, closest);
  }
  for (const { id, hue } of people) {
    if (hue != null) continue;
    const used = [...uses.keys()].filter((i) => uses[i] > 0);
    const room = (c: number) => Math.min(COUNT, ...used.map((u) => steps(c, u)));
    const [farthest] = freeColors().sort((x, y) => room(y) - room(x) || x - y);
    take(id, farthest);
  }
  return out;
}
