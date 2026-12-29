import sharp from "sharp";
import { describe, expect, it } from "vitest";
import { processAvatar } from "@/lib/avatar-image";

const MAX_BYTES = 4_194_304;
const RED = { r: 220, g: 20, b: 20 };
const BLUE = { r: 20, g: 60, b: 220 };

function solid(width: number, height: number, background: typeof RED) {
  return sharp({ create: { width, height, channels: 3, background } });
}

/** `left` beside `right`, each half of a `width` by `height` image. */
async function halves(width: number, height: number, left: typeof RED, right: typeof RED) {
  const input = await solid(width / 2, height, right)
    .png()
    .toBuffer();
  return solid(width, height, left).composite([{ input, left: width / 2, top: 0 }]);
}

async function processed(bytes: Buffer) {
  const result = await processAvatar(bytes);
  if (!result.ok) throw new Error(result.code);
  return result;
}

/** Which channel is strongest at a point of the processed picture. */
async function colorAt(webp: Buffer, x: number, y: number): Promise<"r" | "g" | "b"> {
  const { data, info } = await sharp(webp).raw().toBuffer({ resolveWithObject: true });
  const at = (y * info.width + x) * info.channels;
  const [r, g, b] = data.subarray(at, at + 3);
  return r > g && r > b ? "r" : g > b ? "g" : "b";
}

describe("processAvatar accepts", () => {
  it.each(["jpeg", "png", "webp"] as const)("a %s, as a 256px WebP", async (format) => {
    const { webp } = await processed(await solid(300, 500, BLUE).toFormat(format).toBuffer());
    expect(await sharp(webp).metadata()).toMatchObject({ format: "webp", width: 256, height: 256 });
  });

  it("4,194,304 bytes and not one more", async () => {
    // JPEG readers ignore what follows the end marker.
    const jpeg = await solid(64, 64, BLUE).jpeg().toBuffer();
    const padded = (size: number) => Buffer.concat([jpeg, Buffer.alloc(size - jpeg.length)]);
    expect(await processAvatar(padded(MAX_BYTES))).toMatchObject({ ok: true });
    expect(await processAvatar(padded(MAX_BYTES + 1))).toEqual({
      ok: false,
      code: "picture_too_large",
    });
  });
});

describe("processAvatar refuses", () => {
  it("more than 50 million pixels", async () => {
    const png = await solid(10_000, 5_001, BLUE).png().toBuffer();
    expect(png.length).toBeLessThan(MAX_BYTES);
    expect(await processAvatar(png)).toEqual({ ok: false, code: "picture_too_large" });
  });

  it("other formats, whatever the file is called", async () => {
    const svg = '<svg xmlns="http://www.w3.org/2000/svg" width="9" height="9"><rect/></svg>';
    const files = [
      await solid(64, 64, BLUE).gif().toBuffer(),
      Buffer.from(svg),
      // Reported as HEIF, like an iPhone's HEIC.
      await solid(64, 64, BLUE).avif().toBuffer(),
      Buffer.from("not a picture, though it was named photo.jpg"),
      Buffer.alloc(0),
    ];
    for (const file of files) {
      expect(await processAvatar(file)).toEqual({ ok: false, code: "picture_type" });
    }
  });

  it("a damaged file", async () => {
    const noise = { type: "gaussian", mean: 128, sigma: 40 } as const;
    const image = sharp({
      create: { width: 300, height: 300, channels: 3, background: BLUE, noise },
    });
    for (const format of ["jpeg", "png", "webp"] as const) {
      const file = await image.clone().toFormat(format).toBuffer();
      for (const length of [16, Math.floor(file.length / 2)]) {
        expect(await processAvatar(file.subarray(0, length)), `${format} ${length}`).toEqual({
          ok: false,
          code: "picture_unreadable",
        });
      }
    }
  });
});

describe("processAvatar output", () => {
  it("keeps the center of a wide image", async () => {
    // Red outside the central 400px, blue inside it.
    const input = await solid(400, 400, BLUE).png().toBuffer();
    const wide = solid(800, 400, RED).composite([{ input, left: 200, top: 0 }]);
    const { webp } = await processed(await wide.png().toBuffer());
    for (const x of [6, 128, 249]) expect(await colorAt(webp, x, 128)).toBe("b");
  });

  it("turns a sideways photo upright", async () => {
    // Orientation 6 means "turn 90 degrees clockwise", so the left half ends up on top.
    const photo = await (
      await halves(400, 400, RED, BLUE)
    )
      .withMetadata({ orientation: 6 })
      .jpeg()
      .toBuffer();
    const { webp } = await processed(photo);
    expect(await colorAt(webp, 128, 20)).toBe("r");
    expect(await colorAt(webp, 128, 235)).toBe("b");
  });

  it("carries no metadata from the original", async () => {
    const photo = await solid(400, 400, BLUE)
      .withExif({
        IFD0: { Make: "Phone", Copyright: "Someone" },
        IFD3: { GPSLatitudeRef: "N", GPSLatitude: "43/1 39/1 0/1" },
      })
      .withXmp('<x:xmpmeta xmlns:x="adobe:ns:meta/"><secret/></x:xmpmeta>')
      .withIccProfile("p3")
      .jpeg()
      .toBuffer();
    const before = await sharp(photo).metadata();
    expect(before.exif).toBeDefined();
    expect(before.xmp).toBeDefined();
    expect(before.icc).toBeDefined();

    const { webp } = await processed(photo);
    const after = await sharp(webp).metadata();
    for (const kind of ["exif", "xmp", "icc", "iptc", "orientation", "comments"] as const) {
      expect(after[kind], kind).toBeUndefined();
    }
    // The file itself holds only picture data.
    for (const chunk of ["EXIF", "XMP ", "ICCP", "Phone"]) expect(webp.includes(chunk)).toBe(false);
  });

  it("is a still of an animation's first frame", async () => {
    const frames = [RED, BLUE].map((color) => solid(300, 300, color).png().toBuffer());
    const animated = await sharp(await Promise.all(frames), { join: { animated: true } })
      .webp({ loop: 0, delay: [100, 100] })
      .toBuffer();
    expect((await sharp(animated).metadata()).pages).toBe(2);

    const { webp } = await processed(animated);
    expect((await sharp(webp).metadata()).pages ?? 1).toBe(1);
    expect(await colorAt(webp, 128, 128)).toBe("r");
  });

  it("reports the main hue, or null for a grey picture", async () => {
    const blue = await processed(await solid(300, 300, BLUE).png().toBuffer());
    expect(blue.hue).toBeGreaterThan(240);
    expect(blue.hue).toBeLessThan(290);
    const grey = await processed(
      await solid(300, 300, { r: 128, g: 128, b: 128 }).png().toBuffer(),
    );
    expect(grey.hue).toBeNull();
  });
});
