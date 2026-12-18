import { describe, expect, it } from "vitest";
import { renderEmailHtml } from "../email-html";

const layout = {
  wordmark: "Tab",
  heading: "Heading",
  body: "Body",
  button: { label: "Open", url: "https://tab.test/x" },
  notes: [],
};

describe("renderEmailHtml", () => {
  it("renders a list with every item escaped", () => {
    const html = renderEmailHtml({ ...layout, list: ["<b>bold</b>", "Fish & chips"] });
    expect(html).toContain("&lt;b&gt;bold&lt;/b&gt;</li>");
    expect(html).toContain("Fish &amp; chips</li>");
    expect(html).not.toContain("<b>");
    expect(html.match(/<li /g)).toHaveLength(2);
  });

  it("renders as before without a list", () => {
    const html = renderEmailHtml(layout);
    expect(html).not.toContain("<ul");
    expect(renderEmailHtml({ ...layout, list: [] })).toBe(html);
    expect(html).toContain('Body</p>\n<table role="presentation" cellpadding="0"');
  });
});
