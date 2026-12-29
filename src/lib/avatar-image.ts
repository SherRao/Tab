/**
 * Turns an uploaded file into a profile picture: a small square WebP that
 * carries nothing else from the original. Pure: bytes in, picture or error out.
 */
import sharp, { type Metadata } from "sharp";
import { AVATAR_MAX_BYTES } from "@/lib/avatars";
import { pictureHue } from "@/lib/picture-color";

const SIZE = 256;
/** Enough for a 48 MP phone photo. */
const MAX_PIXELS = 50_000_000;
const FORMATS = new Set(["jpeg", "png", "webp"]);

export type AvatarImageError = "picture_type" | "picture_too_large" | "picture_unreadable";

export type AvatarImageResult =
  /** `hue` is the picture's main color, or null when it has none. */
  { ok: true; webp: Buffer; hue: number | null } | { ok: false; code: AvatarImageError };

/** Whether the bytes begin like an accepted format, so a damaged file isn't called a wrong type. */
function startsLikeAccepted(bytes: Buffer): boolean {
  return (
    bytes.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff])) ||
    bytes.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47])) ||
    (bytes.toString("latin1", 0, 4) === "RIFF" && bytes.toString("latin1", 8, 12) === "WEBP")
  );
}

/** Process an upload, judging it by its content. Only an animation's first frame is read. */
export async function processAvatar(bytes: Buffer): Promise<AvatarImageResult> {
  if (bytes.length > AVATAR_MAX_BYTES) return { ok: false, code: "picture_too_large" };

  let metadata: Metadata;
  try {
    // Reads the header only, so the pixel limit can wait for the check below.
    metadata = await sharp(bytes, { limitInputPixels: false }).metadata();
  } catch {
    return { ok: false, code: startsLikeAccepted(bytes) ? "picture_unreadable" : "picture_type" };
  }
  if (!FORMATS.has(metadata.format)) return { ok: false, code: "picture_type" };
  if (metadata.width * metadata.height > MAX_PIXELS) {
    return { ok: false, code: "picture_too_large" };
  }

  try {
    // sharp writes no metadata unless asked to, and converts colors to sRGB.
    const webp = await sharp(bytes, { failOn: "error", limitInputPixels: MAX_PIXELS })
      .rotate()
      .resize(SIZE, SIZE, { fit: "cover", position: "centre" })
      .webp()
      .toBuffer();
    const pixels = await sharp(webp).ensureAlpha().raw().toBuffer();
    return { ok: true, webp, hue: pictureHue(pixels) };
  } catch {
    return { ok: false, code: "picture_unreadable" };
  }
}
