import type { ComparisonRow, Feature, SampleReceipt, Step } from "../types";

/** Landing page (`/`), section by section in render order. */
export const landing = {
  header: {
    tagline: "expense ledger",
    howItWorks: "How it works ↓",
  },

  hero: {
    eyebrow: "Receipts in, balances out.",
    headline: {
      line1: "Split the bill.",
      line2: "Keep the receipts",
      accent: ".",
    },
    body: 'Add an itemized receipt or snap a photo of one, tag who got what, and Tab works out exactly who owes whom. No password or spreadsheet, and no more "wait, what do I owe you again?"',
    cta: {
      signedOutTitle: "Sign in to start a tab",
      signedOutNote: "Magic link, no password. You'll get a shareable link anyone can view.",
      signIn: "Sign in →",
    },
  },

  receiptStack: {
    totalLabel: "TOTAL",
    stamp: "settled ✓",
    receipts: [
      {
        title: "Taqueria El Sol",
        date: "FRI 21 AUG",
        items: [
          { name: "Tacos al pastor x3", price: "13.50" },
          { name: "Agua fresca", price: "3.00" },
        ],
        tax: "1.24",
        total: "17.74",
      },
      {
        title: "Beach house groceries",
        date: "SAT 22 AUG",
        items: [
          { name: "Ice", price: "4.99" },
          { name: "Limes (bag)", price: "6.40" },
          { name: "Tortillas", price: "3.29" },
        ],
        tax: "0.98",
        total: "15.66",
      },
      {
        title: "Uber to the venue",
        date: "SAT 22 AUG",
        items: [{ name: "Ride, split 4 ways", price: "22.00" }],
        total: "22.00",
      },
    ] satisfies SampleReceipt[],
  },

  features: {
    heading: "Built for the group chat",
    items: [
      {
        num: "01",
        title: "Itemized to the line",
        copy: "Assign each line on the receipt, down to the last taco, to the people who had it.",
      },
      {
        num: "02",
        title: "Scan, don't type",
        copy: "Photograph the paper receipt and Tab reads the lines, tax, and tip on your device, so the photo never leaves your phone.",
      },
      {
        num: "03",
        title: "Fewest payments possible",
        copy: "Tab nets everything out and suggests the fewest transfers that settle the group.",
      },
    ] satisfies Feature[],
  },

  ledgerDemo: {
    eyebrow: "Watch it work",
    headline: {
      people: { one: "{count} person.", other: "{count} people." },
      payments: { one: "{count} payment.", other: "{count} payments." },
    },
    /** Spelled-out counts for the headline; larger counts fall back to digits. */
    numberWords: ["Zero", "One", "Two", "Three", "Four", "Five", "Six"],
    body: "A real receipt, run through the same ledger code the app uses.",
    chapters: [
      { title: "Itemize", copy: "Type the receipt in, or scan it." },
      { title: "Assign", copy: "Tag who actually had each line." },
      { title: "Net out", copy: "Tax and tip follow what you ate." },
      { title: "Settle", copy: "The fewest payments that clear it." },
    ] satisfies Step[],
    keepScrolling: "Keep scrolling ↓",
    receipt: {
      paidBy: "{name} paid",
      tax: "Tax",
      tip: "Tip",
      totalLabel: "TOTAL",
    },
    outcome: {
      netBalances: "Net balances",
      settleUp: "Settle up",
      acrossReceipts: { one: "across {count} receipt", other: "across {count} receipts" },
      stamp: "settled ✓",
    },
  },

  comparison: {
    eyebrow: "Versus the usual suspects",
    heading: "Most apps split the bill. Tab splits the receipt.",
    body: "Other apps start from a total and divide it. Tab starts from the lines on the receipt, which is where the arguments start.",
    swipeHint: "Swipe to compare →",
    capabilityHeading: "Capability",
    columns: ["Tab", "Splitwise", "Venmo groups", "A spreadsheet"],
    /** Screen-reader text per cell, e.g. "Splitwise: partly". */
    cellLabel: "{column}: {mark}",
    markLabels: { yes: "yes", partial: "partly", no: "no" },
    rows: [
      {
        label: "Split one receipt line by line",
        note: "Assign the churros to the person who ate the churros.",
        marks: ["yes", "partial", "no", "partial"],
      },
      {
        label: "Read a paper receipt from a photo",
        note: "Snap it and the lines, tax, and tip are filled in for you.",
        marks: ["yes", "partial", "no", "no"],
      },
      {
        label: "Receipt photos never leave your device",
        note: "Tab runs the OCR in your browser and uploads nothing.",
        marks: ["yes", "no", "no", "yes"],
      },
      {
        label: "Tax and tip follow what you ordered",
        note: "Each person pays tax and tip in proportion to their pre-tax subtotal.",
        marks: ["yes", "partial", "no", "partial"],
      },
      {
        label: "Nets down to the fewest transfers",
        note: "Four people and a pile of tangled IOUs come out as three payments.",
        marks: ["yes", "yes", "no", "no"],
      },
      {
        label: "Anyone with the link can watch the tab",
        note: "No account needed to see where the money landed.",
        marks: ["yes", "no", "no", "partial"],
      },
      {
        label: "No ads or paid tier",
        note: "There's nothing to upgrade to.",
        marks: ["yes", "no", "no", "yes"],
      },
    ] satisfies ComparisonRow[],
    footnote: "~ means it's possible but awkward, or behind a paid tier. Compared Sep 2026.",
  },

  howItWorks: {
    heading: "How it works",
    steps: [
      { title: "Name the event", copy: "A trip, a dinner, or anything else with a shared bill." },
      {
        title: "Share one link",
        copy: "Anyone with the link can watch the tab; friends sign in with a magic link to add their share.",
      },
      { title: "Settle up", copy: "Watch balances zero out as receipts pile up." },
    ] satisfies Step[],
    cta: "Start a free tab →",
  },

  footer: {
    tagline: "Split expenses, not friendships",
  },
};
