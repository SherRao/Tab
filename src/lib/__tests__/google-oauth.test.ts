import { afterAll, beforeEach, describe, expect, it, vi } from "vitest";
import * as oidc from "openid-client";
import {
  describeGoogleError,
  fetchGoogleClaims,
  parseGoogleRequest,
  startGoogleRequest,
} from "@/lib/google-oauth";
import { idTokenClaims, tokenResponse } from "./fake-google";

// The real library, except that a test can choose the next verifier.
vi.mock("openid-client", async (importOriginal) => {
  const real = await importOriginal<typeof import("openid-client")>();
  return { ...real, randomPKCECodeVerifier: vi.fn(real.randomPKCECodeVerifier) };
});

let cookie = "";
vi.mock("next/headers", () => ({
  cookies: async () => ({ set: (_name: string, value: string) => void (cookie = value) }),
}));

const google = vi.fn<typeof fetch>();

beforeEach(() => {
  vi.stubEnv("GOOGLE_CLIENT_ID", "client-id");
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "client-secret");
  vi.stubEnv("NEXT_APP_URL", "https://tab.test");
  vi.stubGlobal("fetch", google);
  google.mockReset();
});

afterAll(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

const pending = { state: "s", verifier: "v", intent: { kind: "signin", next: null } } as const;

/** Finish a sign-in for which Google answers with these claims. */
function claimsFrom(overrides: object = {}, params: Record<string, string> = {}) {
  google.mockImplementation(async () => tokenResponse(idTokenClaims({ ...overrides })));
  return fetchGoogleClaims(new URLSearchParams({ state: "s", code: "c", ...params }), pending);
}

/** The line a failed sign-in would log. */
const failure = (work: Promise<unknown>) =>
  work.then(
    () => "no failure",
    (err: unknown) => describeGoogleError(err),
  );

describe("startGoogleRequest", () => {
  it("sends the S256 challenge of the verifier it keeps", async () => {
    // The example pair from RFC 7636, appendix B.
    const verifier = "dBjftJeZ4CVP-mB92K27uhbUJU1p1r_wW1gFWFOEjXk";
    vi.mocked(oidc.randomPKCECodeVerifier).mockReturnValueOnce(verifier);
    const { searchParams } = new URL((await startGoogleRequest(pending.intent))!);
    expect(JSON.parse(cookie).verifier).toBe(verifier);
    expect(searchParams.get("code_challenge")).toBe("E9Melhoa2OwvFrEMTJguCHaoeK1t8URWbuGJSstw-cM");
    expect(searchParams.get("code_challenge_method")).toBe("S256");
  });

  it("never reuses a state or verifier, and asks Google nothing", async () => {
    await startGoogleRequest(pending.intent);
    const first = JSON.parse(cookie);
    await startGoogleRequest(pending.intent);
    const second = JSON.parse(cookie);
    expect(second.state).not.toBe(first.state);
    expect(second.verifier).not.toBe(first.verifier);
    expect(google).not.toHaveBeenCalled();
  });

  it("gives up and logs why when production has no NEXT_APP_URL", async () => {
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("NEXT_APP_URL", "");
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    cookie = "";
    expect(await startGoogleRequest(pending.intent)).toBeNull();
    expect(cookie).toBe("");
    expect(log.mock.calls).toEqual([
      [expect.stringMatching(/^\[auth\] google sign-in could not start: NEXT_APP_URL must be set/)],
    ]);
    log.mockRestore();
    vi.stubEnv("NODE_ENV", "test");
  });
});

describe("fetchGoogleClaims", () => {
  it("returns the account id, email, and verification", async () => {
    // Google names itself in the callback too.
    expect(await claimsFrom({}, { iss: "https://accounts.google.com" })).toEqual({
      subject: "123",
      email: "sam@example.com",
      emailVerified: true,
    });
  });

  it("names the same redirect URI as the start did, however the app URL is written", async () => {
    vi.stubEnv("NEXT_APP_URL", "https://Tab.test:443/");
    const { searchParams } = new URL((await startGoogleRequest(pending.intent))!);
    await claimsFrom();
    const sent = google.mock.calls[0][1]!.body as URLSearchParams;
    expect(sent.get("redirect_uri")).toBe("https://tab.test/auth/oauth/google/callback");
    expect(searchParams.get("redirect_uri")).toBe(sent.get("redirect_uri"));
  });

  it.each([[false], ["true"], [1], [undefined]])(
    "treats email_verified %j as unverified",
    async (email_verified) => {
      expect((await claimsFrom({ email_verified })).emailVerified).toBe(false);
    },
  );

  const badClaim = "unexpected JWT claim value encountered (OAUTH_JWT_CLAIM_COMPARISON_FAILED)";
  const badTime = "JWT timestamp claim value failed validation (OAUTH_JWT_TIMESTAMP_CHECK_FAILED)";
  const malformed = "invalid response encountered (OAUTH_INVALID_RESPONSE)";
  const otherApp = "ID token was issued for another app";
  const incomplete = "ID token has no account id or email";
  const now = () => Math.floor(Date.now() / 1000);

  it.each<[string, () => object, string]>([
    ["another issuer", () => ({ iss: "https://accounts.google.com.evil.test" }), badClaim],
    ["no issuer", () => ({ iss: undefined }), malformed],
    ["another app", () => ({ aud: "other" }), badClaim],
    ["several apps", () => ({ aud: ["client-id", "other"] }), badClaim],
    ["several apps, ours first", () => ({ aud: ["client-id", "x"], azp: "client-id" }), otherApp],
    ["no audience", () => ({ aud: undefined }), malformed],
    ["a token that just expired", () => ({ exp: now() }), badTime],
    ["no expiry", () => ({ exp: undefined }), malformed],
    ["an expiry that isn't a number", () => ({ exp: String(now() + 60) }), malformed],
    ["no account id", () => ({ sub: undefined }), malformed],
    ["an empty account id", () => ({ sub: "" }), incomplete],
    ["no email", () => ({ email: undefined }), incomplete],
    ["an empty email", () => ({ email: "" }), incomplete],
  ])("refuses %s", async (_name, overrides, message) => {
    expect(await failure(claimsFrom(overrides()))).toBe(message);
  });

  it.each([
    ["another state", { state: "x" }, malformed],
    ["no code", { code: "" }, malformed],
    ["another issuer's callback", { iss: "https://evil.test" }, malformed],
    [
      "an error from Google",
      { error: "server_error" },
      "authorization response from the server is an error (server_error)",
    ],
  ])("refuses %s without asking Google", async (_name, params, message) => {
    expect(await failure(claimsFrom({}, params))).toBe(message);
    expect(google).not.toHaveBeenCalled();
  });

  it("refuses a response with no ID token", async () => {
    google.mockResolvedValue(Response.json({ access_token: "a", token_type: "Bearer" }));
    const params = new URLSearchParams({ state: "s", code: "c" });
    expect(await failure(fetchGoogleClaims(params, pending))).toBe(malformed);
  });
});

describe("describeGoogleError", () => {
  it("names the failure without repeating what came with it", () => {
    const cause = { id_token: "secret" };
    expect(describeGoogleError(new Error("boom", { cause }))).toBe("boom");
    expect(
      describeGoogleError(Object.assign(new Error("boom"), { error: "a\nsecret", code: "CODE" })),
    ).toBe("boom (CODE)");
    expect(describeGoogleError("secret")).toBe("unknown error");
  });
});

describe("parseGoogleRequest", () => {
  const parse = (intent: unknown, rest: object = { state: "s", verifier: "v" }) =>
    parseGoogleRequest(JSON.stringify({ ...rest, intent }));

  it("reads both intents", () => {
    expect(parse({ kind: "signin", next: "/e/abc" })?.intent).toEqual({
      kind: "signin",
      next: "/e/abc",
    });
    expect(parse({ kind: "connect", userId: 7 })?.intent).toEqual({ kind: "connect", userId: 7 });
  });

  it("drops an unsafe next", () => {
    expect(parse({ kind: "signin", next: "//evil.test" })?.intent).toEqual({
      kind: "signin",
      next: null,
    });
  });

  it("refuses anything malformed", () => {
    expect(parseGoogleRequest("{")).toBeNull();
    expect(parseGoogleRequest("null")).toBeNull();
    expect(parse({ kind: "connect" })).toBeNull();
    expect(parse({ kind: "other" })).toBeNull();
    expect(parse({ kind: "signin" }, { state: "", verifier: "v" })).toBeNull();
    expect(parse({ kind: "signin" }, { state: "s" })).toBeNull();
  });
});
