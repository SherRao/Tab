/**
 * The admin API's manifest and reports, shown in the private SherRao Admin
 * panel. Server-only: read by src/lib/admin-reports.ts, never by a
 * "use client" module (enforced by src/content/__tests__/client-imports.test.ts).
 */
export const admin = {
  manifest: {
    name: "Tab",
    savingDisabled: "Tab has no content to edit here.",
  },
  overview: {
    title: "Overview",
    description: "How many accounts and tabs Tab has, and how much they're used.",
    /** Accounts and tabs show how many are new over the last 7 and 30 days. */
    newHint: "+{week} in 7 days · +{month} in 30 days",
    accounts: "Accounts",
    active: {
      label: "Active accounts",
      hint: "Signed in within 30 days",
    },
    google: "Google connections",
    tabs: "Tabs",
    people: {
      label: "People on tabs",
      hint: "{linked} linked · {invited} invited · {guest} guest",
    },
    receipts: "Receipts",
    payments: "Payments",
    scans: {
      label: "Receipt scans this month",
      value: "{used} of {limit}",
      hint: "Since the 1st, UTC",
    },
  },
  tabs: {
    title: "All tabs",
    description: "Every tab, newest first, with its owner, people, receipts, and total.",
    count: "Tabs",
    columns: {
      name: "Tab",
      created: "Created",
      owner: "Owner",
      people: "People",
      receipts: "Receipts",
      total: "Total",
    },
  },
};
