import { describe, expect, it } from "vitest";
import { checkClaims, parseGoogleRequest } from "@/lib/google-oauth";

const NOW = Date.UTC(2026, 0, 1);
const valid = {
  iss: "https://accounts.google.com",
  aud: "client",
  exp: NOW / 1000 + 60,
  sub: "123",
  email: "sam@example.com",
  email_verified: true,
};
const check = (overrides: object = {}) => checkClaims({ ...valid, ...overrides }, "client", NOW);

describe("checkClaims", () => {
  it("returns the account id, email, and verification", () => {
    expect(check()).toEqual({ subject: "123", email: "sam@example.com", emailVerified: true });
    expect(check({ iss: "accounts.google.com" }).subject).toBe("123");
  });

  it.each([[false], ["true"], [1], [undefined]])(
    "treats email_verified %j as unverified",
    (email_verified) => {
      expect(check({ email_verified }).emailVerified).toBe(false);
    },
  );

  it.each([
    ["another issuer", { iss: "https://accounts.google.com.evil.test" }],
    ["no issuer", { iss: undefined }],
    ["another app", { aud: "other" }],
    ["several apps", { aud: ["client", "other"] }],
    ["an expired token", { exp: NOW / 1000 }],
    ["no expiry", { exp: undefined }],
    ["no account id", { sub: "" }],
    ["no email", { email: undefined }],
  ])("refuses %s", (_name, overrides) => {
    expect(() => check(overrides)).toThrow(/^ID token/);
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
