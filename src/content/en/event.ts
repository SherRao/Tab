import { common } from "./common";

/** Event dashboard (`/e/[token]`), section by section. */
export const event = {
  header: {
    addReceipt: "Add receipt",
    settings: "Settings",
    share: "Share",
    readOnly: "You're viewing read-only.",
    signInToEdit: "Sign in to edit →",
    /** Signed in, but not the owner and not linked to anyone on the tab. */
    notOnTab:
      "Only people on this tab can make changes. If that's you, claim your name under Balances or ask someone on the tab to add you.",
    claimPending: "You can make changes once the tab's owner approves your claim.",
    /** Shown to everyone in place of the notes above. */
    settled: "This tab is settled, so its receipts, payments, people, and groups can't change.",
    settledOwner:
      "This tab is settled, so its receipts, payments, people, and groups can't change. You can reopen it in settings.",
    /** Accessible name for the date line under the tab name. */
    dates: "When it took place",
    receiptCount: { one: "{count} receipt on file", other: "{count} receipts on file" },
  },

  /** Shown for a moment when the page picks up a change made elsewhere. */
  updated: "Tab updated with the latest changes",

  /** Shown to someone invited to the tab, above their summary. */
  invitation: {
    heading: "You're invited to this tab",
    body: 'You were invited as "{name}". Accept to make changes here. If you decline, that name stays without your account.',
    handles: "Once you join, people who owe you money here can see your payment handles.",
    /** On a settled tab, where accepting doesn't let anyone change anything yet. */
    settled: {
      body: 'You were invited as "{name}". This tab is settled, so nothing on it can change unless the owner reopens it. If you decline, that name stays without your account.',
      handles:
        "If it's reopened after you join, people who owe you money here can see your payment handles.",
    },
    accept: "Accept",
    decline: "Decline",
  },

  yourMove: {
    /** On a draft tab: a running total, and the owner's switch. */
    draft: {
      owe: "So far you owe {amount}",
      getBack: "So far you get back {amount}",
      even: "So far you're even",
      notReady: "Not ready to pay yet. This can change while receipts are added.",
      markReady: "Ready to settle up",
      markReadyHint: "Everyone with a payment to make or receive is notified.",
      backToDraft: "Back to draft",
    },
    /** On a settled tab: what's left, with nobody suggested to pay. */
    settledTab: {
      owe: "You owe {amount}",
      getBack: "You get back {amount}",
    },
    heading: "Your summary",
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
    /** The viewer both pays and is paid, so the amount is what's left overall. */
    bothWays: {
      owe: "Overall, you owe {amount}",
      getBack: "Overall, you get back {amount}",
      even: "You come out even once these are paid",
    },
    pay: "Pay {name}",
    paysYou: "{name} pays you",
    /** Links to the account page, for a viewer who is owed money and has no handle. */
    paymentHandle: {
      hint: "Let people know how you like to be paid.",
      add: "Add payment handle",
    },
    claims: {
      one: "{count} claim request to review",
      other: "{count} claim requests to review",
    },
  },

  /** Under each transfer the viewer pays, in their summary and on the Settle up tab. */
  paymentHandles: {
    copy: {
      idle: "Copy",
      copied: "✓ Copied",
      failed: "Couldn’t copy",
      failedHint: "Couldn’t copy it. Select the text and copy it yourself.",
    },
    /** Accessible name of each copy button. */
    copyService: "Copy {service} handle",
  },

  tabs: {
    /** Accessible name for the row of tabs. */
    label: "Tab sections",
    /** Read by screen readers in place of the number beside a tab's name. */
    settleCount: {
      one: "{count} payment to make",
      other: "{count} payments to make",
    },
    groupsCount: {
      one: "{count} group",
      other: "{count} groups",
    },
  },

  balances: {
    heading: "Balances",
    badges: {
      invited: "Invited",
      guest: "No account",
    },
    net: {
      getsBack: "Gets back {amount}",
      owes: "Owes {amount}",
      settled: "Settled",
    },
    claim: {
      pending: "Claim sent, waiting for the tab's owner",
      denied: "The tab's owner turned down your claim",
      request: 'Claim "{name}" as me',
      confirm: {
        title: "Are you sure you're {name}?",
        body: "If the tab's owner approves, {name}'s balance, receipts, and payments become yours. You can only be one person on a tab, and you can't undo this yourself.",
        submit: "Yes, that's me",
        requesting: "Requesting…",
      },
    },
    signInToAdd: "Sign in to add people",
    draftNote: "Not final. This tab is still a draft.",
  },

  breakdown: {
    byReceipt: "Share by receipt",
    receiptFallback: "Receipt",
    /** Row name for a whole-receipt share when the receipt has no description. */
    wholeReceiptItem: "Split",
    itemShare: "Share",
    everythingElse: "Everything else",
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
    meta: "Paid by {name}",
    metaDated: "Paid by {name} · {when}",
    /** Names the people a receipt split as a whole is split between. */
    sharedWith: "Split between",
    tax: "Tax {amount}",
    tip: "Tip {amount}",
    /** What the lines, tax, and tip leave of the total, split by its own shares; its people follow. */
    everythingElse: "Everything else {amount}",
    /** The part of the total no line item, tax, or tip accounts for; the people who bear it follow. */
    unlisted: "Unlisted {amount}",
    /** The lines, tax, and tip come to more than the total; the difference comes back to those people. */
    unlistedDiscount: "Unlisted discount {amount}",
    deleteConfirm: "Delete this receipt? This cannot be undone.",
  },

  warnings: {
    unassignedItem:
      '"{item}" in "{receipt}" has no assignees, so it\'s split equally among everyone',
  },

  payments: {
    heading: "Settle up",
    draft: "This tab isn't ready to pay yet.",
    settled: "This tab is settled, so it doesn't suggest payments.",
    allSettled: "All settled ✓",
    nothingToTransfer: "Nothing to transfer right now",
    markAsPaid: "Mark as paid",
    historyHeading: "Payment history",
    historyLine: "{from} paid {to}",
    whenWithNote: "{date} · {note}",
    recordedBy: "{date} · recorded by {name}",
    recordedByWithNote: "{date} · {note} · recorded by {name}",
    /** Simplified-payments setting, shown above the suggestions. */
    mode: {
      statusOn: "Simplified payments: on",
      statusOff: "Simplified payments: off",
      describeOn: "Fewest transfers. You might pay someone other than the person who covered you.",
      describeOff: "Everyone pays back the people who covered them, directly.",
    },
  },

  groups: {
    heading: "Groups",
    intro:
      "Saved sets of people you can split a receipt between. Changing a group's members also changes past receipts that use it.",
    noMembers: "No members",
  },

  /** Owner-only settings page (`/e/[token]/settings`), section by section. */
  settings: {
    back: "← Back to {eventName}",
    heading: "Tab settings",
    details: {
      heading: "Details",
      name: "Name",
      description: "Description",
      descriptionHint: "Shown under the name on the tab page. Leave it blank for none.",
      currency: "Currency",
      currencyLockedHint:
        "This tab has expenses or payments, so only currencies with the same number of decimals are available.",
      currencySettledHint: "The currency can't change while the tab is settled.",
    },
    settleUp: {
      heading: "Settle up",
      simplify: "Simplify payments",
      simplifyHint:
        "Fewest transfers. Turn off to have everyone pay back the people who covered them, directly.",
    },
    /** The owner's settle or reopen control. */
    settled: {
      heading: "Settle the tab",
      settledHeading: "Tab settled",
      hint: "Settle the tab when the group is done with it. Its receipts, payments, people, and groups lock until you reopen it.",
      /** The day counts come from `src/lib/auto-settle-rules.ts`. */
      auto: "A tab also settles on its own after {even} days without changes once everyone's paid up, or {idle} days without changes otherwise. If balances are unpaid, Tab tells you at least {notice} days before, as your notification settings allow.",
      settle: "Mark as settled",
      confirm: "Mark this tab as settled?",
      confirmDetail:
        "Nobody can change its receipts, payments, people, or groups until you reopen it.",
      unpaid:
        "This tab still has unpaid balances. They stay as they are, and Tab stops suggesting payments.",
      reopenHint: "Reopen it to change its receipts, payments, people, or groups.",
      reopen: "Reopen tab",
    },
    sharing: {
      heading: "Sharing",
      link: "Share link",
      regenerate: "Regenerate",
      regenerateHint: "Make a new link. The old one stops working.",
      regenerateConfirm: "Replace this tab's link?",
      regenerateConfirmDetail:
        "The old link stops working for everyone, including in messages and emails already sent. People on the tab still find it under their tabs.",
      regenerateConfirmAction: "Replace link",
      regenerateUnsaved:
        "You have unsaved changes above. Save or discard them first, or they will be lost when the link changes.",
      regenerated: "The link was replaced. The old one no longer works.",
      owner: "Owner",
      ownerHint: "Hand this tab to another person.",
      ownerNew: "New owner",
      /** The owner's own entry in the New owner list, shown but not choosable. */
      ownerCurrent: "{name} (current)",
      /** Shown in place of the New owner control when nobody else on the tab has an account. */
      ownerNoCandidates:
        "Nobody else on this tab has an account yet. You can hand it over once someone joins with one.",
      ownerHand: "Hand over",
      ownerConfirm: "Hand this tab to {name}?",
      ownerConfirmDetail:
        "It takes effect right away. You won't be able to change settings, delete the tab, or approve claims, but you stay on it as a participant.",
      ownerConfirmAction: "Hand over tab",
    },
    danger: {
      heading: "Danger zone",
      deleteTab: "Delete tab",
      deleteConfirm: 'Are you sure you want to permanently delete "{name}"? This cannot be undone.',
      deleteFailed: "Could not delete this tab.",
    },
    /** Keyed by the settings page's `?error=` value; other values are ignored. */
    errors: {
      name: "Give the tab a name of up to 100 characters.",
      description: common.description.tooLong,
      dates: "That date didn't look right. Check it and try again.",
      currency: "Pick a currency from the list.",
      currency_decimals:
        "This tab already has expenses or payments, so its currency can only change to one with the same number of decimals.",
      currency_settled: "The currency can't change while the tab is settled. Reopen it first.",
    },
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
    invitationClosed: "That invitation is no longer open",
    cannotClaim: "That participant cannot be claimed",
    claimPending:
      "You already asked to claim someone on this tab. Wait for the owner to decide first",
    onlyOwnerCanDecideClaims: "Only the event owner can decide claims",
    inviteEmailFailed: "Couldn't send the invite email. Share the tab link with them instead",
    notOnTab: common.errors.notOnTab,
    tabSettled: common.errors.tabSettled,
    deleteOnlyOwner: "Only the event owner can delete this event",
    settingsOnlyOwner: "Only the event owner can change this setting",
    ownerTransferNeedsAccount: "The tab can only go to someone with an account on it",
  },
};
