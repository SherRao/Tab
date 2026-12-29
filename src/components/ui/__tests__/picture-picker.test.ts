import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { resolveAvatar } from "@/lib/avatars";
import { matchesQuery, PicturePicker } from "../picture-picker";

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

describe("PicturePicker", () => {
  const generated = resolveAvatar({ userId: 7, avatar: null, name: "Sam" });

  it("submits a stored upload as keeping it, never as its key", () => {
    const src = "/api/avatars/0123456789abcdef0123456789abcdef-264";
    const html = renderToStaticMarkup(
      createElement(PicturePicker, {
        generated,
        uploaded: { kind: "upload", src },
        initial: "upload",
      }),
    );
    expect(html).toContain('<input type="hidden" name="avatar" value="upload"/>');
    expect(html).toContain(`src="${src}"`);
  });
});
