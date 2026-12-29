import { beforeEach, describe, expect, it, vi } from "vitest";

const storage = vi.hoisted(() => ({ avatarStorageEnabled: vi.fn(), getAvatar: vi.fn() }));
vi.mock("@/lib/avatar-storage", () => storage);

const { GET } = await import("../route");

const KEY = "0123456789abcdef0123456789abcdef-264";
const load = (key: string) =>
  GET(new Request("https://tab.test/api/avatars/x"), { params: Promise.resolve({ key }) });

async function expectNotFound(response: Response) {
  expect(response.status).toBe(404);
  expect(response.headers.get("Cache-Control")).toBe("no-store");
  expect(await response.text()).toBe("");
}

beforeEach(() => {
  storage.avatarStorageEnabled.mockReset().mockReturnValue(true);
  storage.getAvatar.mockReset().mockResolvedValue(null);
});

describe("GET /api/avatars/[key]", () => {
  it("serves a stored picture, cacheable for good, without its storage address", async () => {
    storage.getAvatar.mockResolvedValue(new Blob(["picture"]).stream());
    const response = await load(KEY);
    expect(storage.getAvatar).toHaveBeenCalledWith(KEY);
    expect(response.status).toBe(200);
    // Every header, so an address can't slip out in one.
    expect(Object.fromEntries(response.headers)).toEqual({
      "content-type": "image/webp",
      "cache-control": "public, max-age=31536000, immutable",
      "x-content-type-options": "nosniff",
    });
    expect(await response.text()).toBe("picture");
  });

  it("answers an uncached 404 when there is no such picture", async () => {
    await expectNotFound(await load(KEY));
  });

  it.each(["../secret", `${KEY}.webp`, "0123", `${KEY.slice(0, 32)}-360`])(
    "never asks storage for %s",
    async (key) => {
      await expectNotFound(await load(key));
      expect(storage.getAvatar).not.toHaveBeenCalled();
    },
  );

  it("answers 404 without storage configured", async () => {
    storage.avatarStorageEnabled.mockReturnValue(false);
    await expectNotFound(await load(KEY));
    expect(storage.getAvatar).not.toHaveBeenCalled();
  });
});
