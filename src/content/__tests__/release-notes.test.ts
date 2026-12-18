import { describe, expect, it } from "vitest";
import fs from "node:fs";
import path from "node:path";
import { releaseNotes } from "@/content/en/releases";
import { releaseKeys, validateReleaseNote } from "@/lib/release-note-rules";

const SOURCE = fs.readFileSync(path.resolve(__dirname, "../en/releases.ts"), "utf8");

describe("releaseNotes", () => {
  it("passes the release note rules", () => {
    for (const [version, note] of Object.entries(releaseNotes)) {
      if (note === null) continue;
      expect({ version, reasons: validateReleaseNote(note) }).toEqual({ version, reasons: [] });
    }
  });

  it("is keyed by versions", () => {
    expect(releaseKeys(SOURCE)).toEqual(Object.keys(releaseNotes));
  });

  it("rejects developer wording", () => {
    expect(
      validateReleaseNote({ headline: "Groups sync", items: ["Groups now sync (#354)"] }),
    ).not.toEqual([]);
  });
});
