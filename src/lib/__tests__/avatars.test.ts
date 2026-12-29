import { readdirSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { AVATAR_PRESETS } from "@/lib/avatar-presets";
import {
  avatarHue,
  inColor,
  isUploadKey,
  presetFromValue,
  presetValue,
  resolveAvatar,
  uploadFromValue,
  uploadKey,
  uploadValue,
} from "@/lib/avatars";
import { AVATAR_PRESET_HUES } from "@/lib/avatar-preset-hues";
import { IDENTICON_PALETTE, identicon } from "@/lib/identicon";

describe("resolveAvatar", () => {
  it("gives a participant with no account their initial", () => {
    expect(resolveAvatar({ userId: null, avatar: null, name: "sam" })).toEqual({
      kind: "initial",
      letter: "S",
    });
  });

  it("trims leading spaces before taking the initial", () => {
    expect(resolveAvatar({ userId: null, avatar: null, name: "  zoë" })).toEqual({
      kind: "initial",
      letter: "Z",
    });
  });

  it("keeps a leading emoji whole", () => {
    expect(resolveAvatar({ userId: null, avatar: null, name: "🦦 Otto" })).toEqual({
      kind: "initial",
      letter: "🦦",
    });
  });

  it("keeps flags and joined emoji whole", () => {
    for (const emoji of ["🇺🇸", "👨‍👩‍👧", "👍🏽"]) {
      expect(resolveAvatar({ userId: null, avatar: null, name: `${emoji} Sam` })).toEqual({
        kind: "initial",
        letter: emoji,
      });
    }
  });

  it("keeps one letter when uppercasing grows it", () => {
    expect(resolveAvatar({ userId: null, avatar: null, name: "ßarah" })).toEqual({
      kind: "initial",
      letter: "S",
    });
  });

  it("shows a placeholder for a blank name", () => {
    expect(resolveAvatar({ userId: null, avatar: null, name: "   " })).toEqual({
      kind: "initial",
      letter: "?",
    });
  });

  it("ignores a stored picture when there is no account", () => {
    expect(resolveAvatar({ userId: null, avatar: "preset:otter", name: "Sam" }).kind).toBe(
      "initial",
    );
  });

  it("draws a known preset from the app's own origin", () => {
    expect(resolveAvatar({ userId: 7, avatar: "preset:otter", name: "Sam" })).toEqual({
      kind: "preset",
      slug: "otter",
      src: "/avatars/otter.webp",
    });
  });

  it("falls back to the identicon for null, unknown, or malformed values", () => {
    for (const avatar of [null, "preset:dragon", "preset:", "otter", "upload:abc", ""]) {
      expect(resolveAvatar({ userId: 7, avatar, name: "Sam" })).toEqual({
        kind: "identicon",
        ...identicon(7),
      });
    }
  });

  it("describes the identicon by its grid, never by the account id", () => {
    const source = resolveAvatar({ userId: 7, avatar: null, name: "Sam" });
    expect(Object.keys(source).sort()).toEqual(["cells", "color", "kind"]);
  });
});

describe("preset values", () => {
  it("round-trips every preset", () => {
    for (const slug of AVATAR_PRESETS) {
      expect(presetFromValue(presetValue(slug))).toBe(slug);
    }
  });
});

describe("uploaded pictures", () => {
  const random = "0123456789abcdef0123456789abcdef";
  const draw = (avatar: string, userId: number | null = 7) =>
    resolveAvatar({ userId, avatar, name: "Sam" });

  it.each([random, `${random}-0`, `${random}-359`])("draws %s from the app's own route", (key) => {
    expect(uploadFromValue(uploadValue(key))).toBe(key);
    expect(draw(uploadValue(key))).toEqual({ kind: "upload", src: `/api/avatars/${key}` });
  });

  it.each([
    "",
    `${random}-360`,
    `${random}-`,
    `${random}-1234`,
    `${random}0`,
    random.toUpperCase(),
    `../${random}`,
    `${random}/x`,
    `${random}.webp`,
    `${random}\n`,
  ])("falls back to the generated picture for the key %j", (key) => {
    expect(isUploadKey(key)).toBe(false);
    expect(draw(uploadValue(key))).toEqual(draw(""));
  });

  it("falls back for an unknown prefix, and gives a guest an initial", () => {
    expect(draw(`file:${random}`)).toMatchObject({ kind: "identicon" });
    expect(draw(uploadValue(random), null)).toEqual({ kind: "initial", letter: "S" });
  });

  it("carries the hue in the key, wrapping a rounded 360 to 0", () => {
    const hueFor = (hue: number | null) => avatarHue(draw(uploadValue(uploadKey(random, hue))));
    expect(hueFor(264)).toBe(264);
    expect(hueFor(360)).toBe(0);
    expect(hueFor(null)).toBe(null);
  });

  it("is never recolored", () => {
    const upload = draw(uploadValue(random));
    expect(inColor(upload, 4)).toBe(upload);
  });
});

describe("preset files", () => {
  it("has a file for every slug and a slug for every file", () => {
    const dir = path.join(process.cwd(), "public", "avatars");
    const files = readdirSync(dir)
      .filter((f) => f.endsWith(".webp"))
      .map((f) => f.replace(/\.webp$/, ""))
      .sort();
    expect(files).toEqual([...AVATAR_PRESETS].sort());
  });
});

describe("avatarHue and inColor", () => {
  const generated = resolveAvatar({ userId: 7, avatar: null, name: "Sam" });
  const preset = resolveAvatar({ userId: 7, avatar: "preset:shiba", name: "Sam" });
  const initial = resolveAvatar({ userId: null, avatar: null, name: "sam" });

  it("reads a generated picture's hue from its palette color and a preset's from its record", () => {
    if (generated.kind !== "identicon") throw new Error("expected a generated picture");
    expect(avatarHue(generated)).toBe(IDENTICON_PALETTE[generated.color].hue);
    expect(avatarHue(preset)).toBe(AVATAR_PRESET_HUES.shiba);
    expect(avatarHue(initial)).toBe(null);
  });

  it("recolors generated pictures and initials but never preset artwork", () => {
    expect(inColor(generated, 4)).toMatchObject({ kind: "identicon", color: 4 });
    expect(inColor(initial, 4)).toEqual({ kind: "initial", letter: "S", color: 4 });
    expect(inColor(preset, 4)).toBe(preset);
    expect(inColor(initial, undefined)).toBe(initial);
  });
});
