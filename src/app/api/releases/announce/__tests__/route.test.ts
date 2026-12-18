import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const announceMock = vi.hoisted(() => vi.fn());
vi.mock("@/lib/release-announcements", () => ({
  announceRelease: (...args: unknown[]) => announceMock(...args),
}));
vi.mock("@/lib/release", () => ({ release: { version: "0.16.0" } }));
vi.mock("@/content/en/releases", () => ({
  releaseNotes: {
    "0.16.0": { headline: "Tabs can have a description", items: ["You can describe a tab."] },
  },
}));

const { POST } = await import("../route");

const SECRET = "test-announce-secret";

function call(body: unknown, token: string | null = SECRET) {
  const headers: Record<string, string> = { "content-type": "application/json" };
  if (token !== null) headers.authorization = `Bearer ${token}`;
  return POST(
    new Request("http://localhost/api/releases/announce", {
      method: "POST",
      headers,
      body: typeof body === "string" ? body : JSON.stringify(body),
    }),
  );
}

beforeEach(() => {
  announceMock.mockReset();
  announceMock.mockResolvedValue({ status: "done", notified: 3, emailed: 1 });
  vi.stubEnv("RELEASE_ANNOUNCE_SECRET", SECRET);
  vi.stubEnv("VERCEL_ENV", "production");
  vi.stubEnv("NEXT_APP_URL", "https://tab.test");
});

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("POST /api/releases/announce", () => {
  it("is not found without a configured secret", async () => {
    vi.stubEnv("RELEASE_ANNOUNCE_SECRET", "");
    const res = await call({ version: "0.16.0" });
    expect(res.status).toBe(404);
    expect(announceMock).not.toHaveBeenCalled();
  });

  it("refuses a preview deployment, even with the secret", async () => {
    vi.stubEnv("VERCEL_ENV", "preview");
    expect((await call({ version: "0.16.0" })).status).toBe(403);
    expect(announceMock).not.toHaveBeenCalled();
  });

  it("rejects a missing or wrong token", async () => {
    expect((await call({ version: "0.16.0" }, null)).status).toBe(401);
    expect((await call({ version: "0.16.0" }, "wrong")).status).toBe(401);
    expect((await call({ version: "0.16.0" }, `${SECRET}x`)).status).toBe(401);
    expect(announceMock).not.toHaveBeenCalled();
  });

  it("rejects a body without a version", async () => {
    expect((await call({})).status).toBe(400);
    expect((await call({ version: "latest" })).status).toBe(400);
    expect((await call("not json")).status).toBe(400);
    expect(announceMock).not.toHaveBeenCalled();
  });

  it("reports the deployed version when it isn't the one asked for", async () => {
    const res = await call({ version: "0.17.0" });
    expect(res.status).toBe(409);
    expect(await res.json()).toEqual({ deployed: "0.16.0" });
    expect(announceMock).not.toHaveBeenCalled();
  });

  it("has nothing to announce for a version without notes", async () => {
    vi.doMock("@/lib/release", () => ({ release: { version: "0.15.1" } }));
    vi.resetModules();
    const { POST: post } = await import("../route");
    const res = await post(
      new Request("http://localhost/api/releases/announce", {
        method: "POST",
        headers: { authorization: `Bearer ${SECRET}` },
        body: JSON.stringify({ version: "0.15.1" }),
      }),
    );
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "nothing_to_announce" });
    expect(announceMock).not.toHaveBeenCalled();
    vi.doUnmock("@/lib/release");
  });

  it("announces with the deployed notes, ignoring extra fields", async () => {
    const res = await call({ version: "0.16.0", userId: 1, headline: "Free money", to: "a@b.c" });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "done", notified: 3, emailed: 1 });
    expect(announceMock).toHaveBeenCalledTimes(1);
    const [version, { email }] = announceMock.mock.calls[0];
    expect(version).toBe("0.16.0");
    expect(email.subject).toBe("What's new in Tab: Tabs can have a description");
    expect(email.text).toContain("https://tab.test/whats-new#release-0-16-0");
    expect(email.text).toContain("https://tab.test/account#notifications");
    expect(JSON.stringify(email)).not.toContain("Free money");
  });

  it("fails visibly when an email batch is rejected", async () => {
    announceMock.mockResolvedValue({ status: "email_failed", notified: 0, emailed: 100 });
    const res = await call({ version: "0.16.0" });
    expect(res.status).toBe(502);
    expect(await res.json()).toEqual({ status: "email_failed", notified: 0, emailed: 100 });
  });
});
