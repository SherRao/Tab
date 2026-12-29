import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const blob = vi.hoisted(() => ({ put: vi.fn(), get: vi.fn(), del: vi.fn() }));
vi.mock("@vercel/blob", () => blob);

const { avatarStorageEnabled, deleteAvatar, getAvatar, putAvatar } =
  await import("@/lib/avatar-storage");

const KEY = "0123456789abcdef0123456789abcdef-264";

beforeEach(() => {
  vi.stubEnv("BLOB_READ_WRITE_TOKEN", "");
  vi.stubEnv("BLOB_STORE_ID", "");
});
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});

describe("avatarStorageEnabled", () => {
  it("needs a token or a connected store", () => {
    expect(avatarStorageEnabled()).toBe(false);
    vi.stubEnv("BLOB_STORE_ID", "store_1");
    expect(avatarStorageEnabled()).toBe(true);
    vi.stubEnv("BLOB_STORE_ID", "");
    vi.stubEnv("BLOB_READ_WRITE_TOKEN", "token");
    expect(avatarStorageEnabled()).toBe(true);
  });
});

describe("stored pictures", () => {
  it("are private", async () => {
    await putAvatar(KEY, Buffer.from("webp"));
    expect(blob.put).toHaveBeenCalledWith(
      `avatars/${KEY}.webp`,
      Buffer.from("webp"),
      expect.objectContaining({ access: "private", contentType: "image/webp" }),
    );
  });

  it("log a failed read or delete without the key, and don't throw", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    blob.get.mockRejectedValueOnce(new Error(`no avatars/${KEY}.webp`));
    blob.del.mockRejectedValueOnce(new Error(`no avatars/${KEY}.webp`));
    expect(await getAvatar(KEY)).toBeNull();
    await deleteAvatar(KEY);
    expect(log).toHaveBeenCalledTimes(2);
    expect(JSON.stringify(log.mock.calls)).not.toContain(KEY.slice(0, 32));
  });
});
