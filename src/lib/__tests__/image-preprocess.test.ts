import { describe, expect, it, vi } from "vitest";
import { computeTargetSize, encodeToFit, MAX_PHOTO_BYTES } from "../image-preprocess";

describe("computeTargetSize", () => {
  it("keeps sizes under the max edge unchanged", () => {
    expect(computeTargetSize(1200, 900)).toEqual({ width: 1200, height: 900 });
  });

  it("downscales landscape photos proportionally", () => {
    expect(computeTargetSize(4000, 3000)).toEqual({ width: 2400, height: 1800 });
  });

  it("downscales portrait photos proportionally", () => {
    expect(computeTargetSize(3000, 4000)).toEqual({ width: 1800, height: 2400 });
  });

  it("handles degenerate input", () => {
    expect(computeTargetSize(0, 0)).toEqual({ width: 0, height: 0 });
  });
});

describe("encodeToFit", () => {
  const blobOf = (bytes: number) => new Blob([new Uint8Array(bytes)]);

  it("keeps the first quality when it already fits", async () => {
    const encode = vi.fn(async () => blobOf(MAX_PHOTO_BYTES));
    expect((await encodeToFit(encode)).size).toBe(MAX_PHOTO_BYTES);
    expect(encode.mock.calls).toEqual([[0.9]]);
  });

  it("lowers the quality until the photo fits", async () => {
    const encode = vi.fn(async (quality: number) => blobOf(quality * 2 * 1024 * 1024));
    expect((await encodeToFit(encode)).size).toBeLessThanOrEqual(MAX_PHOTO_BYTES);
    expect(encode.mock.calls).toEqual([[0.9], [0.8], [0.7]]);
  });

  it("fails when no quality fits", async () => {
    await expect(encodeToFit(async () => blobOf(MAX_PHOTO_BYTES + 1))).rejects.toThrow("too large");
  });
});
