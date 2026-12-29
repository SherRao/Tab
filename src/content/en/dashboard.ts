/** The signed-in viewer's own money across their tabs (`/dashboard`). */
export const dashboard = {
  heading: "Dashboard",
  intro: "Your own money across every tab you're on.",
  empty: {
    message: "Nothing to show yet.",
    startTab: "Start a tab →",
  },
  filter: {
    /** Accessible name of the three tab choices. */
    tabsLabel: "Tabs to include",
    last5: "Last 5 tabs",
    last10: "Last 10 tabs",
    all: "All tabs",
    range: {
      legend: "Or pick dates",
      from: "From",
      to: "To",
      apply: "Show dates",
    },
    errors: {
      invalid_day: "That date isn't valid. Pick a real calendar day.",
      reversed: "The end date must not be before the start date.",
    },
  },
  net: {
    heading: "Where you stand",
    /** The filter below doesn't change these totals. */
    hint: "Every tab as it stands now, whatever you pick below. Drafts don't count.",
    owed: "You're owed",
    owe: "You owe",
    settledUp: "You're settled up.",
  },
  months: {
    heading: "Spending by month",
    hint: "Your own share of receipts, by purchase date. Drafts count.",
    empty: "No spending to show.",
    split: "Split by tab",
    unsplit: "Stop splitting by tab",
    /** Accessible name of the list that names each tab's color. */
    legend: "Tab colors",
    /** The tabs beyond the five with the most spending. */
    other: "Other",
  },
  tabs: {
    heading: "Spending by tab",
    hint: "Your own share of each tab. Drafts count.",
    empty: "No spending to show.",
  },
};
