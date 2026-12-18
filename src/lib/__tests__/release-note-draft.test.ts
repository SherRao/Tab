import { describe, expect, it } from "vitest";
import { draftInputHash, insertReleaseNote, parseChangelogSection } from "../release-note-draft";

// The real 0.15.0 section of CHANGELOG.md, followed by the next heading.
const CHANGELOG_0_15_0 = `# Changelog

## [0.15.0](https://github.com/SherRao/Tab/compare/v0.14.1...v0.15.0) (2026-12-16)


### Features

* **event:** add an optional tab description ([#374](https://github.com/SherRao/Tab/issues/374)) ([9471779](https://github.com/SherRao/Tab/commit/947177979be1bf5e9e8d0bfc130c4a5133432de0))
* **event:** let the owner hand a tab to another participant ([#376](https://github.com/SherRao/Tab/issues/376)) ([7c2d27f](https://github.com/SherRao/Tab/commit/7c2d27f9fc9cdbe1ec43d166bcf774cfcc39c856))


### Bug Fixes

* **content:** reword the balance heading and landing copy ([#379](https://github.com/SherRao/Tab/issues/379)) ([a86298b](https://github.com/SherRao/Tab/commit/a86298b23717aa46bcd8e2cec25e0e2b76897254))
* **receipts:** remove azure scan disclosure from scanner ([#380](https://github.com/SherRao/Tab/issues/380)) ([ae44da3](https://github.com/SherRao/Tab/commit/ae44da3c8dd41dbb09898fe21874404eb021e2ee))


### Documentation

* **openspec:** archive tab-description change ([#375](https://github.com/SherRao/Tab/issues/375)) ([56850dd](https://github.com/SherRao/Tab/commit/56850ddf1d75d8345e2843666b88037f255d8637))
* **openspec:** archive transfer-tab-ownership ([#377](https://github.com/SherRao/Tab/issues/377)) ([9b6d1e4](https://github.com/SherRao/Tab/commit/9b6d1e4a8eb5fd7f64279ae233cebb87e0f0fd58))

## [0.14.1](https://github.com/SherRao/Tab/compare/v0.14.0...v0.14.1) (2026-12-16)


### Miscellaneous Chores

* **deps:** bump vite from 8.3.5 to 8.4.4 ([#370](https://github.com/SherRao/Tab/issues/370)) ([eb1366a](https://github.com/SherRao/Tab/commit/eb1366a42db6ebe8c518fbac1130df657de7dc9a))
`;

describe("parseChangelogSection", () => {
  it("reads the top section's features and fixes", () => {
    expect(parseChangelogSection(CHANGELOG_0_15_0)).toEqual({
      version: "0.15.0",
      features: [
        "event: add an optional tab description",
        "event: let the owner hand a tab to another participant",
      ],
      fixes: [
        "content: reword the balance heading and landing copy",
        "receipts: remove azure scan disclosure from scanner",
      ],
    });
  });

  it("returns nothing for a chores-only section", () => {
    const md = `## [0.14.1](https://example.com) (2026-12-16)\n\n\n### Miscellaneous Chores\n\n* **deps:** bump vite ([#370](https://example.com/370))\n`;
    expect(parseChangelogSection(md)).toEqual({ version: "0.14.1", features: [], fixes: [] });
  });

  it("removes a bare commit link group", () => {
    const md = `## [0.16.0](https://example.com)\n\n### Features\n\n* tighten the sign-in form ([abc1234](https://example.com/c/abc1234))\n`;
    expect(parseChangelogSection(md).features).toEqual(["tighten the sign-in form"]);
  });

  it("throws without a release heading", () => {
    expect(() => parseChangelogSection("# Changelog\n\nNothing yet.\n")).toThrow();
  });
});

const FILE = `export const releaseNotes: Record<string, ReleaseNote | null> = {
  "0.15.1": null,
};`;

const NOTE = {
  headline: "Tab can now tell you what's happening",
  items: ["You can add a short description to a tab.", "Choose what you hear about."],
};

describe("insertReleaseNote", () => {
  it("inserts a note as the first key", () => {
    expect(insertReleaseNote(FILE, "0.16.0", NOTE))
      .toBe(`export const releaseNotes: Record<string, ReleaseNote | null> = {
  "0.16.0": {
    headline: "Tab can now tell you what's happening",
    items: [
      "You can add a short description to a tab.",
      "Choose what you hear about.",
    ],
  },
  "0.15.1": null,
};`);
  });

  it("gives the same text when run twice", () => {
    const once = insertReleaseNote(FILE, "0.16.0", NOTE);
    expect(insertReleaseNote(once, "0.16.0", NOTE)).toBe(once);
  });

  it("writes a null note on one line", () => {
    expect(insertReleaseNote(FILE, "0.16.0", null))
      .toBe(`export const releaseNotes: Record<string, ReleaseNote | null> = {
  "0.16.0": null,
  "0.15.1": null,
};`);
  });

  it("replaces an existing block instead of appending", () => {
    const first = insertReleaseNote(FILE, "0.16.0", NOTE);
    const second = insertReleaseNote(first, "0.16.0", {
      headline: "Tabs can have a description",
      items: ["You can add a short description to a tab."],
    });
    expect(second).toBe(`export const releaseNotes: Record<string, ReleaseNote | null> = {
  "0.16.0": {
    headline: "Tabs can have a description",
    items: [
      "You can add a short description to a tab.",
    ],
  },
  "0.15.1": null,
};`);
    expect(insertReleaseNote(second, "0.16.0", null)).toBe(insertReleaseNote(FILE, "0.16.0", null));
  });

  it("opens up an empty object", () => {
    const empty = `export const releaseNotes: Record<string, ReleaseNote | null> = {};\n`;
    expect(insertReleaseNote(empty, "0.16.0", null)).toBe(
      `export const releaseNotes: Record<string, ReleaseNote | null> = {\n  "0.16.0": null,\n};\n`,
    );
  });
});

describe("draftInputHash", () => {
  it("is a stable hex SHA-256 that changes with the input", () => {
    const a = draftInputHash("0.16.0", ["event: add a thing"], []);
    expect(a).toMatch(/^[0-9a-f]{64}$/);
    expect(draftInputHash("0.16.0", ["event: add a thing"], [])).toBe(a);
    expect(draftInputHash("0.16.0", ["event: add a thing"], ["fix one"])).not.toBe(a);
    expect(draftInputHash("0.16.1", ["event: add a thing"], [])).not.toBe(a);
  });
});
