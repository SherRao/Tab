import type { CurrencyCode } from "@/lib/currency";
import type { PaymentService } from "@/lib/payment-handle-rules";

/** Copy shared across screens: control labels, pending states, fallbacks. */
export const common = {
  /** Tag on a tab that isn't ready to pay, or is closed, on its page and in `/tabs`. */
  statusTags: {
    draft: "Draft",
    settled: "Settled",
  },
  brand: {
    wordmark: "tab.",
  },
  nav: {
    signIn: "Sign in",
    signOut: "Sign out",
    myTabs: "My tabs",
    dashboard: "Dashboard",
    account: "Account",
    /** Accessible name for the header's profile-picture menu button. */
    accountMenu: "Account menu",
    startNewTab: "Start a new tab →",
    /** Header button that starts a tab; short because it sits beside the picture menu. */
    newTab: "New tab",
    /** Signed-in link back to the landing page's walkthrough. */
    howItWorks: "How it works",
    /** Footer link to the privacy page. */
    privacy: "Privacy",
    /** The signed-in account's handle, shown under its name at the top of the menu. */
    handle: "@{username}",
  },
  /** Footer links to the GitHub issue forms. */
  feedback: {
    reportBug: "Report a bug",
    requestFeature: "Request a feature",
  },
  actions: {
    cancel: "Cancel",
    save: "Save",
    saveChanges: "Save changes",
    delete: "Delete",
    edit: "Edit",
    close: "Close",
    everyone: "Everyone",
  },
  pending: {
    ellipsis: "…",
    saving: "Saving…",
    deleting: "Deleting…",
  },
  errors: {
    generic: "Something went wrong.",
    eventNotFound: "This tab no longer exists.",
    notOnTab: "Only people on this tab can make changes.",
    tabSettled: "This tab is settled, so it can't be changed. Its owner can reopen it in settings.",
  },
  /** Beside a setting that's shown but not built yet. */
  comingLater: "Coming later",
  confirmDelete: {
    message: "Are you sure? This cannot be undone.",
  },
  copyLink: {
    idle: "Copy link",
    copied: "✓ Copied",
    failed: "Couldn’t copy",
    failedHint: "Couldn’t copy the link. Copy it from the address bar.",
  },
  /** The optional tab description, on `/create` and in tab settings. */
  description: {
    /** Shown under the field; `count` and `max` are characters. */
    count: "{count} of {max} characters",
    tooLong: "Keep the description to 500 characters or fewer.",
  },
  /** Optional event day or date range, on `/create` and in tab settings. */
  eventDate: {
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
  /** Accessible name of a small "i" that explains something. */
  moreInfo: "More info",
  /** On an item of a receipt split as a whole, in the editor and on its card. */
  listedItem: "This item doesn't affect who pays. The receipt is split as a whole.",
  chips: {
    lockedByGroup: "Added through a selected group",
  },
  /** Ways to be paid, on the account page and beside a suggested transfer. */
  paymentServices: {
    interac: "Interac e-Transfer",
    paypal: "PayPal",
    venmo: "Venmo",
    other: "Other",
  } satisfies Record<PaymentService, string>,
  /** Currency pickers on `/create`, tab settings, and the account page. */
  currency: {
    /** One picker option: the currency's name and its ISO code. */
    option: "{name} ({code})",
    /** Keyed by the codes in `src/lib/currency.ts`. */
    names: {
      CAD: "Canadian dollar",
      USD: "US dollar",
      EUR: "Euro",
      GBP: "British pound",
      AUD: "Australian dollar",
      NZD: "New Zealand dollar",
      JPY: "Japanese yen",
      CNY: "Chinese yuan",
      HKD: "Hong Kong dollar",
      SGD: "Singapore dollar",
      KRW: "South Korean won",
      INR: "Indian rupee",
      MXN: "Mexican peso",
      BRL: "Brazilian real",
      CHF: "Swiss franc",
      SEK: "Swedish krona",
      NOK: "Norwegian krone",
      DKK: "Danish krone",
      ZAR: "South African rand",
      AED: "UAE dirham",
      THB: "Thai baht",
      PHP: "Philippine peso",
    } satisfies Record<CurrencyCode, string>,
  },
};
