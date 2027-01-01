import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { sign } from "@sherrao/admin-contract";
import { json, signed } from "@/lib/admin-api";

const URL_ = "https://tab.test/api/admin/v1/reports/tabs?limit=20";
const handler = vi.fn(async () => json({ ok: true }));
const route = signed(handler);

function call(headers: Record<string, string> = {}, url = URL_) {
  return route(new Request(url, { headers }), { params: Promise.resolve({}) });
}

const signedWith = (secret: string, url = URL_, now?: number) =>
  sign({ secret, method: "GET", url, now });

beforeEach(() => {
  handler.mockClear();
  vi.stubEnv("ADMIN_API_SECRETS", "secret-a");
  vi.stubEnv("VERCEL_ENV", "production");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("signed", () => {
  it("runs the handler for a correctly signed request, uncached", async () => {
    const res = await call(signedWith("secret-a"));
    expect(res.status).toBe(200);
    expect(res.headers.get("cache-control")).toBe("no-store");
    expect(handler).toHaveBeenCalledOnce();
  });

  it("answers 404 when no secret is configured", async () => {
    vi.stubEnv("ADMIN_API_SECRETS", "");
    const res = await call(signedWith("secret-a"));
    expect(res.status).toBe(404);
    expect(await res.text()).toBe("");
    expect(handler).not.toHaveBeenCalled();
  });

  it("refuses a preview deployment even when signed", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    const res = await call(signedWith("secret-a"));
    expect(res.status).toBe(403);
    expect(await res.json()).toEqual({ ok: false, message: expect.any(String), fieldErrors: [] });
    expect(handler).not.toHaveBeenCalled();
  });

  it.each([
    ["unsigned", () => call()],
    ["signed with another secret", () => call(signedWith("secret-b"))],
    [
      "signed for another path",
      () => call(signedWith("secret-a", "https://tab.test/api/admin/v1/reports/overview")),
    ],
    ["signed for another query", () => call(signedWith("secret-a", `${URL_}&offset=20`))],
    [
      "signed six minutes ago",
      () => call(signedWith("secret-a", URL_, Math.floor(Date.now() / 1000) - 360)),
    ],
    ["carrying only a session cookie", () => call({ cookie: "tab_session=abc" })],
  ])("answers a bare 401 when %s", async (_, request) => {
    const res = await request();
    expect(res.status).toBe(401);
    expect(await res.text()).toBe("");
    expect(handler).not.toHaveBeenCalled();
  });

  it("accepts either secret while rotating", async () => {
    vi.stubEnv("ADMIN_API_SECRETS", "old-secret, new-secret");
    expect((await call(signedWith("old-secret"))).status).toBe(200);
    expect((await call(signedWith("new-secret"))).status).toBe(200);
    expect(handler).toHaveBeenCalledTimes(2);
  });
});
