import { describe, expect, it } from "vitest";
import {
  USERNAME_INPUT_PATTERN,
  isValidDisplayName,
  isValidEmail,
  isValidUsername,
  normalizeUsername,
} from "@/lib/account-rules";

describe("username rules", () => {
  it("accepts 2 to 24 characters and rejects 1 or 25", () => {
    expect(isValidUsername("ab")).toBe(true);
    expect(isValidUsername("a".repeat(24))).toBe(true);
    expect(isValidUsername("a")).toBe(false);
    expect(isValidUsername("a".repeat(25))).toBe(false);
  });

  it("normalizes case and surrounding spaces", () => {
    expect(normalizeUsername("  Sam_R ")).toBe("sam_r");
    expect(isValidUsername(normalizeUsername("Sam_R"))).toBe(true);
  });

  it("rejects invalid characters", () => {
    for (const bad of ["sam r", "sam!", "sam-r", "sám", "SAM"]) {
      expect(isValidUsername(bad)).toBe(false);
    }
    expect(isValidUsername(normalizeUsername("sam r!"))).toBe(false);
  });

  it("keeps the input pattern in step with the stored rule", () => {
    const input = new RegExp(`^(?:${USERNAME_INPUT_PATTERN})$`);
    for (const value of ["ab", "Sam_R", "a".repeat(24), "a", "sam r!", "a".repeat(25)]) {
      expect(input.test(value)).toBe(isValidUsername(normalizeUsername(value)));
    }
  });
});

describe("display name rules", () => {
  it("requires a name after trimming and allows up to 60 characters", () => {
    expect(isValidDisplayName("Sam R.")).toBe(true);
    expect(isValidDisplayName("x".repeat(60))).toBe(true);
    expect(isValidDisplayName("")).toBe(false);
    expect(isValidDisplayName("   ".trim())).toBe(false);
    expect(isValidDisplayName("x".repeat(61))).toBe(false);
  });
});

describe("email rule", () => {
  it("needs a local part, an @, and a dotted domain with no spaces", () => {
    expect(isValidEmail("sam@example.com")).toBe(true);
    for (const bad of ["", "sam", "sam@example", "@example.com", "sam @example.com", "a@b@c.d"]) {
      expect(isValidEmail(bad)).toBe(false);
    }
  });
});
