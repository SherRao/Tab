/** Event dashboard (`/e/[token]`), section by section. */
export const event = {
  header: {
    addExpense: "+ Add expense",
    share: "Share",
    readOnly: "You're viewing read-only.",
    signInToEdit: "Sign in to edit →",
    /** Accessible name for the date line under the tab name. */
    dates: "When it took place",
    receiptCount: { one: "{count} receipt on file", other: "{count} receipts on file" },
  },

  viewerSummary: {
    heading: "Your balance",
    notInTab: "You're not in this tab yet",
    settled: "You're all settled",
    getBack: {
      one: "You get back {amount} from {count} person",
      other: "You get back {amount} from {count} people",
    },
    owe: {
      one: "You owe {amount} to {count} person",
      other: "You owe {amount} to {count} people",
    },
  },

  balances: {
    heading: "Balances",
    badges: {
      invited: "invited",
      guest: "no account",
    },
    net: {
      getsBack: "gets back {amount}",
      owes: "owes {amount}",
      settled: "settled",
    },
    claim: {
      pending: "claim requested, waiting on {who}",
      waitingOnOwner: "the owner",
      waitingOnApproval: "owner approval",
      alreadyClaimed: "you already have a claim here",
      request: 'Claim "{name}" as me',
      requesting: "Requesting…",
    },
    signInToAdd: "sign in to add people",
  },

  breakdown: {
    byReceipt: "Share by receipt",
    receiptFallback: "Receipt",
    /** Row name for a whole-receipt share when the receipt has no description. */
    wholeReceiptItem: "Split",
    itemShare: "Share",
    splitMarker: "· split",
    ofAmount: "of {amount}",
    extrasHeading: "Tax & tip share",
    tax: "Tax",
    tip: "Tip",
    other: "Other",
    totalConsumed: "Total consumed",
    paid: "Paid",
    getsBack: "Gets back",
    owes: "Owes",
    settled: "Settled",
  },

  claims: {
    heading: "Claim requests",
    requester: "@{username}",
    /** Sits between the requester and guest name, which stay bold in markup. */
    saysTheyre: " says they're ",
    approve: "Approve",
    deny: "Deny",
  },

  receipts: {
    heading: "Receipts",
    empty: "No receipts yet.",
    addFirst: "Add the first one →",
    untitled: "Untitled",
    meta: "paid by {name} · {mode}",
    /** "As a total" receipts note whether the split is equal or custom. */
    weighted: "{mode} · {weighting}",
    weightings: {
      custom: "Custom",
      equal: "Equal",
    },
    tax: "tax {amount}",
    tip: "tip {amount}",
    deleteConfirm: "Delete this receipt? This cannot be undone.",
  },

  warnings: {
    unassignedItem:
      '"{item}" in "{receipt}" has no assignees, so it\'s split equally among everyone',
  },

  payments: {
    heading: "Settle up",
    allSettled: "all settled ✓",
    nothingToTransfer: "nothing to transfer right now",
    markAsPaid: "Mark as paid",
    historyHeading: "Payment history",
    historyLine: "{from} paid {to} {amount}",
    whenWithNote: "{date} · {note}",
    recordedBy: "{date} · recorded by {name}",
    recordedByWithNote: "{date} · {note} · recorded by {name}",
    /** Simplified-payments setting, shown under the heading. */
    mode: {
      statusOn: "Simplified payments: on",
      statusOff: "Simplified payments: off",
      describeOn: "Fewest transfers. You might pay someone other than the person who covered you.",
      describeOff: "Everyone pays back the people who covered them, directly.",
      turnOff: "Turn off",
      turnOn: "Turn on",
      saving: "Saving…",
    },
  },

  groups: {
    heading: "Groups",
    intro:
      "Saved sets of people you can split a receipt between. Changing a group's members also changes past receipts that use it.",
    noMembers: "no members",
  },

  actions: {
    heading: "Actions",
    deleteTab: "Delete tab",
    deleteConfirm: 'Are you sure you want to permanently delete "{name}"? This cannot be undone.',
    deleteFailed: "Could not delete this tab.",
  },

  /** Name given to the owner's own participant when their account can't be linked. */
  ownerFallbackName: "You",

  /** Error messages shown on the event page; URL codes map here in `src/lib/event-errors.ts`. */
  errors: {
    accountNotFound: "Account not found",
    accountAlreadyInEvent: "That account is already in this event",
    nameRequired: "Name is required",
    invalidEmail: "Enter a valid email address",
    emailAlreadyInvited: "That email is already invited to this event",
    participantNotFound: "Participant not found",
    alreadyLinked: "That participant is already linked to an account",
    alreadyParticipate: "You already participate in this event",
    cannotClaim: "That participant cannot be claimed",
    onlyOwnerCanDecideClaims: "Only the event owner can decide claims",
    inviteEmailFailed: "Couldn't send the invite email. Share the tab link with them instead",
    deleteOnlyOwner: "Only the event owner can delete this event",
    settingsOnlyOwner: "Only the event owner can change this setting",
  },
};
