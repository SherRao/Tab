import { describe, expect, it, vi } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";

vi.mock("@/content/en/releases", () => ({
  releaseNotes: {
    "0.16.0": {
      headline: "Tabs can have a <b>description</b>",
      items: ["You can describe a tab."],
    },
    "0.15.1": null,
  },
}));

const { ReleaseList } = await import("../release-list");

describe("ReleaseList", () => {
  it("shows releases with notes, each at its anchor, escaped", () => {
    const html = renderToStaticMarkup(
      ReleaseList({
        releases: [
          { version: "0.16.0", announcedAt: new Date("2026-12-18T12:00:00Z") },
          { version: "0.15.1", announcedAt: new Date("2026-12-17T12:00:00Z") },
          { version: "0.15.0", announcedAt: new Date("2026-12-16T12:00:00Z") },
        ],
      }),
    );
    expect(html).toContain('id="release-0-16-0"');
    expect(html).toContain("Tabs can have a &lt;b&gt;description&lt;/b&gt;");
    expect(html).toContain("<li>You can describe a tab.</li>");
    expect(html).toContain("Dec 18, 2026");
    expect(html).not.toContain("release-0-15-1");
    expect(html).not.toContain("release-0-15-0");
    expect(html).not.toContain("0.16.0");
  });

  it("shows the empty state with nothing announced", () => {
    expect(renderToStaticMarkup(ReleaseList({ releases: [] }))).toContain("Nothing announced yet.");
  });
});
