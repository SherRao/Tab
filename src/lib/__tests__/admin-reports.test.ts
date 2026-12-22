import { describe, expect, expectTypeOf, it } from "vitest";
import type { Manifest, ReportPage } from "@/lib/admin-contract";
import { adminManifest, overviewReport, type OverviewInput } from "@/lib/admin-reports";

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

const ZERO: OverviewInput = {
  accounts: { total: 0, week: 0, month: 0 },
  activeAccounts: 0,
  googleConnections: 0,
  tabs: { total: 0, week: 0, month: 0 },
  people: { linked: 0, invited: 0, guest: 0 },
  receipts: 0,
  payments: 0,
  scans: { used: 0, limit: 500 },
};

const stat = (page: ReportPage, label: string) => page.stats.find((s) => s.label === label);

describe("overviewReport", () => {
  it("shows new accounts over 7 and 30 days and scans against the cap", () => {
    const page = overviewReport({
      ...ZERO,
      accounts: { total: 1204, week: 3, month: 5 },
      people: { linked: 4, invited: 1, guest: 2 },
      scans: { used: 42, limit: 500 },
    });
    expect(page.table).toBeNull();
    expect(stat(page, "Accounts")).toEqual({
      label: "Accounts",
      value: "1,204",
      hint: "+3 in 7 days · +5 in 30 days",
    });
    expect(stat(page, "People on tabs")).toEqual({
      label: "People on tabs",
      value: "7",
      hint: "4 linked · 1 invited · 2 guest",
    });
    expect(stat(page, "Receipt scans this month")?.value).toBe("42 of 500");
  });

  it("answers zeros on an empty platform", () => {
    const page = overviewReport(ZERO);
    expect(page.stats.map((s) => s.label)).toEqual([
      "Accounts",
      "Active accounts",
      "Google connections",
      "Tabs",
      "People on tabs",
      "Receipts",
      "Payments",
      "Receipt scans this month",
    ]);
    expect(page.stats.filter((s) => s.value !== "0").map((s) => s.value)).toEqual(["0 of 500"]);
  });
});
