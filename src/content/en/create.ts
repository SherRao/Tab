/** Create-a-tab page (`/create`) and its two-step form. */
export const create = {
  page: {
    heading: "New tab",
    body: "Give it a name, add the people you're splitting with, and Tab works out who owes whom.",
  },
  form: {
    step: "Step {step} of {total}",
    /** Keyed by the `?error=` value; any other value shows `invalid`. */
    errors: {
      payload: "Something went wrong. Please try again.",
      invalid: "Add a name and at least one other person.",
      dates: "That date didn't look right. Check it and try again.",
    },
    name: {
      label: "What are you splitting?",
      hint: "A trip, a dinner, or anything else you're paying for together.",
      placeholder: "Vegas trip…",
      suggestions: ["Dinner", "Weekend trip", "Apartment", "Bachelorette"],
      continue: "Continue →",
    },
    /** Optional day or date range on the name step. */
    date: {
      label: "When was it?",
      hint: "Optional. Pick a day, or a range for a trip.",
      single: "One day",
      range: "A few days",
      day: "Date",
      start: "From",
      end: "To",
      startNeeded: "Pick a start date too.",
      endBeforeStart: "The end date has to be after the start date.",
    },
    people: {
      heading: "Who's in on {name}?",
      headcount: {
        one: "You + {count} other = {total} people.",
        other: "You + {count} others = {total} people.",
      },
      needOne: "You're in. Add at least one other person.",
      back: "← Back",
      stamp: "tab open ✓",
      addMore: "Add 1 more person",
      submit: "Start tab →",
    },
  },
};
