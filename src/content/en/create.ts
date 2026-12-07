/** Create-a-tab page (`/create`) and its two-step form. */
export const create = {
  page: {
    heading: "New tab",
    body: "Split it, settle it, keep the receipts. Name it, add your people, and Tab works out who owes whom.",
  },
  form: {
    step: "Step {step} of {total}",
    /** Keyed by the `?error=` value; any other value shows `invalid`. */
    errors: {
      payload: "Something went wrong — please try again.",
      invalid: "Please provide a name and one other person.",
    },
    name: {
      label: "What are you splitting?",
      hint: "A trip, dinner, birthday — anything shared.",
      placeholder: "Vegas trip…",
      suggestions: ["Dinner", "Weekend trip", "Apartment", "Bachelorette"],
      continue: "Continue →",
    },
    people: {
      heading: "Who's in on {name}?",
      headcount: {
        one: "You + {count} other = {total} people.",
        other: "You + {count} others = {total} people.",
      },
      needOne: "You're in — add one other person.",
      back: "← Back",
      stamp: "tab open ✓",
      addMore: "Add 1 more person",
      submit: "Start tab →",
    },
  },
};
