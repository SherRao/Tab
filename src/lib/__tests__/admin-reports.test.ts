import { describe, expect, expectTypeOf, it } from "vitest";
import type { Manifest, ReportPage } from "@sherrao/admin-contract";
import {
  accountsReport,
  adminManifest,
  overviewReport,
  parsePaging,
  tabsReport,
  type OverviewInput,
} from "@/lib/admin-reports";
import type { AdminTabRow } from "@/lib/queries";

describe("adminManifest", () => {
  it("declares the overview, accounts, and tabs reports and nothing to edit", () => {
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
        { key: "accounts", title: "Accounts", description: expect.any(String) },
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
      report: "accounts",
    });
    expect(stat(page, "People on tabs")).toEqual({
      label: "People on tabs",
      value: "7",
      hint: "4 linked · 1 invited · 2 guest",
    });
    expect(stat(page, "Receipt scans this month")?.value).toBe("42 of 500");
  });

  it("names the accounts and tabs reports on their figures, and on no others", () => {
    const linked = overviewReport(ZERO).stats.filter((s) => s.report !== undefined);
    expect(linked.map((s) => [s.label, s.report])).toEqual([
      ["Accounts", "accounts"],
      ["Tabs", "tabs"],
    ]);
  });

  it("says what an active account is", () => {
    expect(stat(overviewReport(ZERO), "Active accounts")?.hint).toBe("Signed in on any device");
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

const row = (fields: Partial<AdminTabRow>): AdminTabRow => ({
  name: "Dinner",
  shareToken: "tok-dinner",
  createdAt: new Date("2026-12-21T03:00:00Z"),
  currency: "CAD",
  ownerUsername: "ana",
  people: 3,
  receipts: 2,
  totalCents: 1050 + 2001,
  ...fields,
});

describe("accountsReport", () => {
  it("shows each account's names, email, UTC day joined, activity, Google, and tabs", () => {
    const account = {
      displayName: "Ana Silva",
      username: "ana",
      email: "ana@example.test",
      createdAt: new Date("2026-12-21T03:00:00Z"),
      active: true,
      google: false,
      tabs: 1200,
    };
    const page = accountsReport({
      total: 1234,
      hasMore: true,
      rows: [account, { ...account, active: false, google: true, tabs: 0 }],
    });
    expect(page.stats).toEqual([{ label: "Accounts", value: "1,234" }]);
    expect(page.table?.hasMore).toBe(true);
    expect(page.table?.columns.map((c) => c.label)).toEqual([
      "Display name",
      "Username",
      "Email",
      "Joined",
      "Active",
      "Google",
      "Tabs",
    ]);
    expect(page.table?.rows).toEqual([
      ["Ana Silva", "ana", "ana@example.test", "Dec 21, 2026", "Yes", "No", "1,200"],
      ["Ana Silva", "ana", "ana@example.test", "Dec 21, 2026", "No", "Yes", "0"],
    ]);
  });
});

describe("tabsReport", () => {
  const page = tabsReport(
    {
      total: 1234,
      hasMore: true,
      rows: [
        row({}),
        row({ name: "Tokyo", shareToken: "tok-jp", currency: "JPY", totalCents: 3000 }),
        row({
          name: "Empty",
          shareToken: "tok-e",
          ownerUsername: null,
          receipts: 0,
          totalCents: 0,
        }),
      ],
    },
    "https://tab.test",
  );

  it("counts every tab and keeps hasMore", () => {
    expect(page.stats).toEqual([{ label: "Tabs", value: "1,234" }]);
    expect(page.table?.hasMore).toBe(true);
    expect(page.table?.columns.map((c) => c.label)).toEqual([
      "Tab",
      "Created",
      "Owner",
      "People",
      "Receipts",
      "Total",
    ]);
  });

  it("links the name and shows the UTC day, owner, counts, and total in the tab's currency", () => {
    expect(page.table?.rows[0]).toEqual([
      { text: "Dinner", href: "https://tab.test/e/tok-dinner" },
      "Dec 21, 2026",
      "ana",
      "3",
      "2",
      "CA$30.51",
    ]);
    expect(page.table?.rows[1][5]).toBe("¥3,000");
  });

  it("shows a gone owner as blank and no receipts as zero in the currency", () => {
    expect(page.table?.rows[2]).toEqual([
      { text: "Empty", href: "https://tab.test/e/tok-e" },
      "Dec 21, 2026",
      "",
      "3",
      "0",
      "CA$0.00",
    ]);
  });
});

describe("parsePaging", () => {
  const parse = (query: string) => parsePaging(new URLSearchParams(query));

  it("defaults to 20 and 0", () => {
    expect(parse("")).toEqual({ limit: 20, offset: 0 });
    expect(parse("limit=100&offset=40")).toEqual({ limit: 100, offset: 40 });
  });

  it.each(["limit=-1", "limit=0", "limit=101", "limit=2.5", "limit=", "offset=abc", "offset=-1"])(
    "refuses %s",
    (query) => {
      expect(parse(query)).toBeNull();
    },
  );

  it("refuses an offset past the safe integers", () => {
    expect(parse("offset=9007199254740993")).toBeNull();
  });
});
