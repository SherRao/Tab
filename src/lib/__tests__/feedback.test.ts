import { existsSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { feedbackUrls } from "@/lib/feedback";

describe("feedbackUrls", () => {
  it.each(Object.entries(feedbackUrls))("%s opens an issue template that exists", (_, href) => {
    const url = new URL(href);
    const template = url.searchParams.get("template");
    expect(url.origin + url.pathname).toBe("https://github.com/SherRao/Tab/issues/new");
    expect(template).toBeTruthy();
    expect(existsSync(join(process.cwd(), ".github/ISSUE_TEMPLATE", template!))).toBe(true);
  });
});
