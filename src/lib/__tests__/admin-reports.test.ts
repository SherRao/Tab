import { describe, expect, expectTypeOf, it } from "vitest";
import type { Manifest } from "@/lib/admin-contract";
import { adminManifest } from "@/lib/admin-reports";

describe("adminManifest", () => {
  it("declares the overview and tabs reports and nothing to edit", () => {
    const manifest = adminManifest("https://tab.test");
    expectTypeOf(manifest).toEqualTypeOf<Manifest>();
    expect(manifest).toEqual({
      contract: 1,
      project: { name: "Tab", origin: "https://tab.test" },
      sections: [],
      uploads: {},
      flags: [],
      saving: { enabled: false, reason: "Tab has no content to edit here." },
      uploadMode: "off",
      reports: [
        { key: "overview", title: "Overview", description: expect.any(String) },
        { key: "tabs", title: "All tabs", description: expect.any(String) },
      ],
    });
  });
});
