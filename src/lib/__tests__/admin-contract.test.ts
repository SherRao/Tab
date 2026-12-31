import { describe, expect, it } from "vitest";
import {
  parseSecrets,
  sign,
  SIGNATURE_HEADER,
  signingString,
  TIMESTAMP_HEADER,
  verify,
} from "@/lib/admin-contract";
import packageJson from "../../../package.json";

const SECRET = "known-answer-secret";
const NOW = 1_767_225_600; // 2026-01-01T00:00:00Z
const URL_ = "https://tab.example/api/admin/v1/reports/tabs?limit=20&offset=0";

function check(
  headers: Record<string, string>,
  overrides: Partial<Parameters<typeof verify>[0]> = {},
) {
  return verify({
    secrets: [SECRET],
    method: "GET",
    url: URL_,
    timestamp: headers[TIMESTAMP_HEADER],
    signature: headers[SIGNATURE_HEADER],
    now: NOW,
    ...overrides,
  });
}

describe("sign and verify", () => {
  const headers = sign({ secret: SECRET, method: "GET", url: URL_, now: NOW });

  // A fixed vector, computed independently (with openssl). SherRao/admin checks the same one, so an installed
  // package that signs differently from the panel fails here.
  it("matches the known-answer vector", () => {
    const target = "/api/admin/v1/sections/profile?dry=1";
    const body = '{"data":{"headline":"hi"},"version":"3"}';
    expect(signingString({ method: "put", target, timestamp: NOW, body })).toBe(
      `PUT\n${target}\n1767225600\nf95fd528276715b216e8df8cc9b6d818ffe51b2d457845924935ae222f2014e4`,
    );
    expect(
      sign({ secret: SECRET, method: "PUT", url: `https://tab.example${target}`, body, now: NOW }),
    ).toEqual({
      [TIMESTAMP_HEADER]: "1767225600",
      [SIGNATURE_HEADER]: "fb57b2040334a2c0cc45ef90cd290ded44bcdf4329c7a09fbe70ea7ac695a62d",
    });
  });

  it("accepts a request signed with the secret", () => {
    expect(check(headers)).toBe(true);
  });

  it("refuses another secret, another query, or a stale timestamp", () => {
    expect(check(headers, { secrets: ["other"] })).toBe(false);
    expect(check(headers, { url: URL_.replace("offset=0", "offset=20") })).toBe(false);
    expect(check(headers, { now: NOW + 301 })).toBe(false);
  });

  it("reads a comma-separated secret list", () => {
    expect(parseSecrets(" old , new ,")).toEqual(["old", "new"]);
  });
});

describe("the contract package", () => {
  it("is pinned to an exact version", () => {
    expect(
      packageJson.dependencies["@sherrao/admin-contract"],
      "Pin @sherrao/admin-contract to an exact version in package.json, with no range. SherRao/admin owns the " +
        "contract and publishes it, so each update here should be a deliberate one.",
    ).toMatch(/^\d+\.\d+\.\d+$/);
  });
});
