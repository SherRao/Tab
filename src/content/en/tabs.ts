/** My tabs page (`/tabs`). */
export const tabs = {
  heading: "My tabs",
  /** Link to `/dashboard`, the viewer's totals across these tabs. */
  dashboard: "See your totals across tabs →",
  /** Tabs the viewer was invited to and hasn't answered. */
  invitations: {
    heading: "Invitations",
    hint: "Open a tab to accept or decline.",
  },
  owned: {
    heading: "Tabs you own",
    empty: "No tabs yet.",
    startFirst: "Start your first one →",
  },
  shared: {
    heading: "Tabs you're on",
  },
  /** One row in either list: the tab's receipts total and the viewer's balance. */
  row: {
    total: "{amount} total",
    owe: "You owe {amount}",
    getBack: "You get back {amount}",
    settled: "You're settled",
  },
};
