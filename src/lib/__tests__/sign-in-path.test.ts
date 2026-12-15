import { describe, expect, it } from "vitest";
import { signInPath, withNext } from "../sign-in-path";

describe("signInPath", () => {
  it("encodes the return path, including its own query", () => {
    expect(signInPath("/e/tok?claim=1")).toBe("/signin?next=%2Fe%2Ftok%3Fclaim%3D1");
  });

  it("is the bare sign-in page without one", () => {
    expect(signInPath()).toBe("/signin");
  });
});

describe("withNext", () => {
  it("adds to an existing query", () => {
    expect(withNext("/signin?sent=1", "/tabs")).toBe("/signin?sent=1&next=%2Ftabs");
    expect(withNext("/signin?sent=1", null)).toBe("/signin?sent=1");
  });
});
