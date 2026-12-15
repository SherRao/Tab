import { join } from "node:path";
import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { AVATAR_PRESETS } from "@/lib/avatar-presets";
import { AVATAR_PRESET_HUES } from "@/lib/avatar-preset-hues";
import { pictureHue } from "@/lib/picture-color";

/** Small enough to be quick, large enough that the hue matches full size. */
const SAMPLE = 48;

async function hueOf(slug: string): Promise<number | null> {
  const { data } = await sharp(join(process.cwd(), "public/avatars", `${slug}.webp`))
    .resize(SAMPLE, SAMPLE)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  return pictureHue(data);
}

describe("AVATAR_PRESET_HUES", () => {
  it.each(AVATAR_PRESETS)("records the hue read from %s.webp", async (slug) => {
    const read = await hueOf(slug);
    const recorded = AVATAR_PRESET_HUES[slug];
    // A newer image decoder can shift a hue by a degree; anything more is a stale entry.
    if (read == null || recorded == null) expect(recorded).toBe(read);
    else expect(Math.abs(read - recorded)).toBeLessThanOrEqual(1);
  });
});
