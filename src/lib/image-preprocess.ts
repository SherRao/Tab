/** Long enough to keep small print legible to Azure. */
const MAX_SCAN_EDGE = 2400;
/** Largest photo a scan accepts. Fits the server action body limit in `next.config.ts`. */
export const MAX_PHOTO_BYTES = 1.5 * 1024 * 1024;
const JPEG_QUALITIES = [0.9, 0.8, 0.7, 0.6, 0.5, 0.4, 0.3];

export function computeTargetSize(
  width: number,
  height: number,
  maxEdge: number = MAX_SCAN_EDGE,
): { width: number; height: number } {
  if (width <= 0 || height <= 0) return { width: 0, height: 0 };
  const longest = Math.max(width, height);
  if (longest <= maxEdge) return { width, height };
  const scale = maxEdge / longest;
  return {
    width: Math.round(width * scale),
    height: Math.round(height * scale),
  };
}

/** The best-quality encoding that fits in `MAX_PHOTO_BYTES`; throws when none does. */
export async function encodeToFit(encode: (quality: number) => Promise<Blob>): Promise<Blob> {
  for (const quality of JPEG_QUALITIES) {
    const blob = await encode(quality);
    if (blob.size <= MAX_PHOTO_BYTES) return blob;
  }
  throw new Error("Photo is too large");
}

/**
 * Shrink a photo to a JPEG small enough to upload. Redrawing it also drops its
 * metadata, such as the GPS location.
 */
export async function preprocessReceiptImage(file: File): Promise<Blob> {
  const bitmap = await createImageBitmap(file);
  try {
    const { width, height } = computeTargetSize(bitmap.width, bitmap.height);
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("Canvas unavailable");
    // JPEG has no transparency; without this, clear areas of a PNG turn black.
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, width, height);
    ctx.drawImage(bitmap, 0, 0, width, height);
    return await encodeToFit(
      (quality) =>
        new Promise((resolve, reject) => {
          canvas.toBlob(
            (blob) => (blob ? resolve(blob) : reject(new Error("Could not encode the photo"))),
            "image/jpeg",
            quality,
          );
        }),
    );
  } finally {
    bitmap.close();
  }
}
