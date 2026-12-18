import { describe, expect, it } from "vitest";
import { releaseKeys, validateReleaseNote } from "../release-note-rules";

const headline = "Tab can now tell you what's happening";

function withItem(item: string) {
  return { headline, items: [item] };
}

describe("validateReleaseNote", () => {
  it("accepts a plain note", () => {
    expect(
      validateReleaseNote({ headline, items: ["You can add a short description to a tab."] }),
    ).toEqual([]);
  });

  it("rejects a pull request number", () => {
    expect(validateReleaseNote(withItem("Groups now sync (#354)"))).toEqual([
      "item 1 has a pull request number",
    ]);
  });

  it("rejects a commit prefix", () => {
    expect(validateReleaseNote(withItem("fix(expenses): validate the split"))).toEqual([
      "item 1 starts with a commit prefix",
    ]);
  });

  it("rejects a URL", () => {
    expect(validateReleaseNote(withItem("Read https://example.com first"))).toEqual([
      "item 1 has a link",
    ]);
    expect(validateReleaseNote(withItem("See www.example.com"))).toEqual(["item 1 has a link"]);
  });

  it("rejects a mention", () => {
    expect(validateReleaseNote(withItem("Ping @sam about it"))).toEqual(["item 1 has a mention"]);
  });

  it("rejects jargon", () => {
    expect(validateReleaseNote(withItem("Your API key is saved"))).toEqual([
      "item 1 has developer jargon",
    ]);
    expect(validateReleaseNote(withItem("The commit is saved"))).toEqual([
      "item 1 has developer jargon",
    ]);
  });

  it("rejects a version number", () => {
    expect(validateReleaseNote(withItem("Tab 0.16.0 is out"))).toEqual([
      "item 1 has a version number",
    ]);
  });

  it("rejects a line break and markup", () => {
    expect(validateReleaseNote(withItem("Line one\nLine two"))).toEqual([
      "item 1 has a line break",
    ]);
    expect(validateReleaseNote(withItem("<b>bold</b>"))).toEqual(["item 1 has code or markup"]);
  });

  it("limits the headline to 60 characters and an item to 160", () => {
    const items = ["You can add a short description to a tab."];
    expect(validateReleaseNote({ headline: "a".repeat(60), items })).toEqual([]);
    expect(validateReleaseNote({ headline: "a".repeat(61), items })).toEqual([
      "headline is longer than 60 characters",
    ]);
    expect(validateReleaseNote(withItem("a".repeat(160)))).toEqual([]);
    expect(validateReleaseNote(withItem("a".repeat(161)))).toEqual([
      "item 1 is longer than 160 characters",
    ]);
  });

  it("needs one to five items", () => {
    expect(validateReleaseNote({ headline, items: [] })).toEqual(["has fewer than 1 item"]);
    const six = Array.from({ length: 6 }, (_, i) => `Item number ${i + 1} reads fine.`);
    expect(validateReleaseNote({ headline, items: six })).toEqual(["has more than 5 items"]);
  });

  it("rejects a value that isn't a note", () => {
    expect(validateReleaseNote(null)).toEqual(["note is not an object"]);
    expect(validateReleaseNote({ headline: null, items: [] })).toEqual([
      "headline is not text",
      "has fewer than 1 item",
    ]);
    expect(validateReleaseNote({ headline, items: [3], extra: 1 })).toEqual([
      "note has fields other than headline and items",
      "item 1 is not text",
    ]);
  });
});

describe("releaseKeys", () => {
  it("returns the semver keys in file order", () => {
    expect(releaseKeys(`  "0.16.0": {\n  "0.15.1": null,`)).toEqual(["0.16.0", "0.15.1"]);
  });

  it("skips keys that aren't versions", () => {
    expect(releaseKeys(`  "next": null,\n    headline: "x",`)).toEqual([]);
  });
});
