import { describe, expect, it } from "vitest";
import { releaseEmail } from "@/content/en/email";

const links = {
  whatsNewUrl: "https://tab.test/whats-new#release-0-16-0",
  settingsUrl: "https://tab.test/account#notifications",
};

const note = {
  headline: "Tab can now tell you what's happening",
  items: [
    "A bell at the top of every page shows what changed in your tabs.",
    "Choose what you hear about on your account page.",
  ],
};

describe("releaseEmail", () => {
  it("puts the headline in the subject", () => {
    expect(releaseEmail(note, links).subject).toBe(
      "What's new in Tab: Tab can now tell you what's happening",
    );
  });

  it("lists every item and both links in the text", () => {
    expect(releaseEmail(note, links).text).toBe(
      [
        "Tab can now tell you what's happening",
        "",
        "- A bell at the top of every page shows what changed in your tabs.",
        "- Choose what you hear about on your account page.",
        "",
        links.whatsNewUrl,
        "",
        "Change which emails you get:",
        links.settingsUrl,
      ].join("\n"),
    );
  });

  it("escapes the copy in the HTML", () => {
    const html = releaseEmail(
      { headline: "<b>Fish</b> & chips", items: ["Split <i>it</i> & go"] },
      links,
    ).html;
    expect(html).toContain("&lt;b&gt;Fish&lt;/b&gt; &amp; chips");
    expect(html).toContain("Split &lt;i&gt;it&lt;/i&gt; &amp; go</li>");
    expect(html).not.toMatch(/<b>|<i>/);
    expect(html).toContain(`href="${links.whatsNewUrl}"`);
    expect(html).toContain("See what&#39;s new");
  });

  it("shows no version number", () => {
    const email = releaseEmail(note, {
      whatsNewUrl: "https://tab.test/whats-new",
      settingsUrl: links.settingsUrl,
    });
    for (const part of [email.subject, email.text, email.html]) {
      expect(part).not.toMatch(/\d+\.\d+\.\d+/);
    }
  });
});
