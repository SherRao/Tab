import { createHash } from "node:crypto";
import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import {
  parseSecrets,
  sign,
  SIGNATURE_HEADER,
  TIMESTAMP_HEADER,
  verify,
} from "@/lib/admin-contract";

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

// SherRao/admin owns the contract; Tab keeps a byte-for-byte copy, so the whole file's hash is pinned here.
const CONTRACT_SHA256 = "c7f46426bde8e6e1f72a52c03edaad384732db9b5f571e6e9bbc1562ee576088";

describe("contract file", () => {
  it("is byte-for-byte the copy owned by SherRao/admin", () => {
    const file = readFileSync(new URL("../admin-contract.ts", import.meta.url));
    const hash = createHash("sha256").update(file).digest("hex");
    expect(
      hash,
      "src/lib/admin-contract.ts differs from the pinned copy. SherRao/admin owns the contract: make the " +
        "change there, then copy the whole file from SherRao/admin and update CONTRACT_SHA256 here.",
    ).toBe(CONTRACT_SHA256);
  });
});
