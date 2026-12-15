import { describe, expect, it } from "vitest";
import { matchesQuery } from "../picture-picker";

describe("matchesQuery", () => {
  it("matches every picture when the search is empty or blank", () => {
    expect(matchesQuery("Fox", "")).toBe(true);
    expect(matchesQuery("Fox", "   ")).toBe(true);
  });

  it("matches the start of any word, ignoring case and outer spaces", () => {
    expect(matchesQuery("Orange cat", "cat")).toBe(true);
    expect(matchesQuery("Orange cat", " ORA ")).toBe(true);
    expect(matchesQuery("Polar bear", "polar b")).toBe(true);
  });

  it("doesn't match inside a word", () => {
    expect(matchesQuery("Fox", "ox")).toBe(false);
    expect(matchesQuery("Elephant", "ant")).toBe(false);
  });
});
