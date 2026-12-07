import type {
  ComparisonRow,
  DemoExpense,
  DemoLineItem,
  DemoPerson,
  Feature,
  SampleReceipt,
  Step,
} from "../types";

/** Landing page (`/`), section by section in render order. */
export const landing = {
  header: {
    tagline: "expense ledger",
    howItWorks: "How it works ↓",
  },

  hero: {
    eyebrow: "Receipts in — balances out.",
    headline: {
      line1: "Split the bill.",
      line2: "Keep the receipts",
      accent: ".",
    },
    body: "Add an itemized receipt — or snap a photo of one — tag who got what, and Tab works out exactly who owes whom. No passwords, no spreadsheets, no “wait, what do I owe you again?”",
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
    ] as SampleReceipt[],
  },

  features: {
    heading: "Built for the group chat",
    items: [
      {
        num: "01",
        title: "Itemized to the line",
        copy: "Every taco, every Uber, every round of drinks — assign line items to the people who actually had them.",
      },
      {
        num: "02",
        title: "Scan, don't type",
        copy: "Photograph the paper receipt and Tab reads the lines, tax and tip right on your device. Nothing leaves your phone.",
      },
      {
        num: "03",
        title: "Fewest payments possible",
        copy: "Tab nets everything out and suggests the minimum set of transfers so settling up takes minutes, not math.",
      },
    ] as Feature[],
  },

  ledgerDemo: {
    eyebrow: "Watch it work",
    headline: {
      people: { one: "{count} person.", other: "{count} people." },
      payments: { one: "{count} payment.", other: "{count} payments." },
    },
    /** Spelled-out counts for the headline; larger counts fall back to digits. */
    numberWords: ["Zero", "One", "Two", "Three", "Four", "Five", "Six"],
    body: "A real receipt, run through the same ledger the app uses. Nothing here is a mock-up.",
    chapters: [
      { title: "Itemize", copy: "Type the receipt in, or scan it." },
      { title: "Assign", copy: "Tag who actually had each line." },
      { title: "Net out", copy: "Tax and tip follow what you ate." },
      { title: "Settle", copy: "The fewest payments that clear it." },
    ] as Step[],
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
    people: [
      { id: 1, name: "Maya" },
      { id: 2, name: "Dev" },
      { id: 3, name: "Sam" },
      { id: 4, name: "Ari" },
    ] as DemoPerson[],
    /** The itemized dinner receipt; amounts are integer cents fed to the ledger. */
    dinner: {
      id: 1,
      payerId: 1,
      description: "Taqueria El Sol",
      taxCents: 620,
      tipCents: 1400,
      items: [
        { id: 1, name: "Tacos al pastor ×3", amountCents: 1350, participantIds: [2, 3] },
        { id: 2, name: "Ceviche", amountCents: 1800, participantIds: [1, 4] },
        { id: 3, name: "Margarita pitcher", amountCents: 3200, participantIds: [1, 2, 3, 4] },
        { id: 4, name: "Churros", amountCents: 900, participantIds: [3] },
      ] as DemoLineItem[],
    },
    /** Evenly split receipts that follow the dinner. */
    evenExpenses: [
      { id: 2, payerId: 2, description: "Uber home", totalCents: 2400 },
      { id: 3, payerId: 3, description: "Beach house groceries", totalCents: 5240 },
    ] as DemoExpense[],
  },

  comparison: {
    eyebrow: "Versus the usual suspects",
    heading: "Most apps split the bill. Tab splits the receipt.",
    body: "Everything else starts from a total and divides it. Tab starts from the lines on the paper, which is where the arguing actually happens.",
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
        note: "Snap it and the lines, tax and tip come out filled in.",
        marks: ["yes", "partial", "no", "no"],
      },
      {
        label: "Receipt photos never leave your device",
        note: "Tab runs the OCR in your browser — nothing is uploaded.",
        marks: ["yes", "no", "no", "yes"],
      },
      {
        label: "Tax and tip follow what you ordered",
        note: "Allocated against each person's pre-tax subtotal, not split evenly.",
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
        label: "No ads, no pro tier, no upsell",
        note: "There is nothing to upgrade to.",
        marks: ["yes", "no", "no", "yes"],
      },
    ] as ComparisonRow[],
    footnote: "~ means it's possible but awkward, or behind a paid tier. Compared Sep 2026.",
  },

  howItWorks: {
    heading: "How it works",
    steps: [
      { title: "Name the event", copy: "Trips, dinners, birthdays — anything with a shared bill." },
      {
        title: "Share one link",
        copy: "Anyone with the link can watch the tab; friends sign in with a magic link to add their share.",
      },
      { title: "Settle up", copy: "Watch balances zero out as receipts pile up." },
    ] as Step[],
    cta: "Start a tab — it's free →",
  },

  footer: {
    tagline: "Split expenses, not friendships",
  },
};
