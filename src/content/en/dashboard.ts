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
};
