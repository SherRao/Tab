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
  /** Refusals the panel shows when it can't read a report. */
  refusals: {
    preview: "Preview deployments don't answer the admin API.",
    unknownReport: 'Tab has no report named "{key}".',
    badPaging: "Paging needs a limit from 1 to 100 and an offset of 0 or more.",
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
  accounts: {
    title: "Accounts",
    description:
      "Every account, newest first, with its name, email, sign-in status, and tab count.",
    count: "Accounts",
    yes: "Yes",
    no: "No",
    columns: {
      displayName: "Display name",
      username: "Username",
      email: "Email",
      joined: "Joined",
      active: "Active",
      google: "Google",
      tabs: "Tabs",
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
