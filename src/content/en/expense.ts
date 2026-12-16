/** New/edit receipt pages and the expense editor. */
export const expense = {
  page: {
    newHeading: "New receipt",
    editHeading: "Edit receipt",
    back: "← {eventName}",
  },

  splitModes: {
    itemized: { label: "By items", hint: "Tag who got what on each line" },
    even: { label: "As a total", hint: "Divide the total between chosen people" },
  },

  scan: {
    heading: "Scan a receipt",
    intro: "Take a photo of the receipt, and Tab fills in the items, tax, tip, and total.",
    /** Shown before a photo can be chosen. Keep it in step with the privacy page. */
    disclosure:
      "Tab sends the photo to Microsoft Azure to be read, then asks Azure to delete it. Tab doesn't keep the photo. If you'd rather not send one, enter the receipt manually.",
    previewAlt: "Receipt preview",
    preparing: "Preparing photo…",
    reading: "Reading receipt…",
    scanning: "Scanning…",
    rescan: "Re-scan",
    choosePhoto: "Add a photo",
    enterManually: "Enter manually",
    errors: {
      photoInvalid: "That photo can't be scanned. Try another one, or enter the receipt manually.",
      dailyLimit:
        "You've reached the daily scan limit ({scans} in 24 hours). Enter this receipt manually, or scan it later.",
      monthlyLimit:
        "Tab has used up its scans for this month. You can still enter the receipt manually.",
      busy: "Scanning is busy right now. Wait a minute and try again, or enter the receipt manually.",
      unavailable:
        "Scanning isn't working right now. Try again later, or enter the receipt manually.",
    },
  },

  flow: {
    scanned: "Scanned from your receipt. Check the details before you save.",
    unreadable:
      "Tab couldn't read that receipt clearly. Check anything it filled in, and enter the rest manually.",
    rescan: "Re-scan",
  },

  editor: {
    description: "Description",
    descriptionPlaceholder: "Lunch at Taco Place",
    paidBy: "Paid by",
    selectPayer: "Select…",
    total: "Total",
    occurredOn: "Date (optional)",
    occurredTime: "Time (optional)",
    splitQuestion: "How should this be split?",
    lineItems: "Line items",
    addItem: "+ Add item",
    itemsSoFar: "Items so far: {amount}",
    /** Saved as the name of a line item left blank but given an amount. */
    defaultItemName: "Item",
    splitBetween: "Split between",
    groupSplitNote: {
      one: "Splitting equally between {count} person. Groups always split evenly. To set custom shares, clear the group pills.",
      other:
        "Splitting equally between {count} people. Groups always split evenly. To set custom shares, clear the group pills.",
    },
    tax: "Tax",
    tip: "Tip",
    discrepancy:
      "Items ({items}) + tax + tip = {expected}, but the total you entered is {entered} ({difference}). You can still save.",
    unassigned: {
      one: "{count} line item has no assignees, so it's split equally among everyone.",
      other: "{count} line items have no assignees, so they're split equally among everyone.",
    },
    shareIssues: {
      amountOver: "Fixed shares add up to {sum}, more than the {total} total.",
      amountUnder:
        "Fixed shares add up to {sum}, {missing} short of the {total} total. Add the {missing} to someone's share, or set someone to Equal to cover it.",
      percentNot100: "Percent shares add up to {percent}%. They need to add up to 100%.",
      percentNot100AfterFixed:
        "Percent shares add up to {percent}%. They split what's left after the fixed amounts, so they need to add up to 100%.",
      percentMixedWithEqual:
        "You can't mix Percent and Equal shares. Give everyone a percent, or set everyone back to Equal.",
    },
    errors: {
      invalidTotal: "Enter a valid total.",
      invalidDate: "Enter a valid date, or clear it.",
      invalidTime: "Enter a valid time, or clear it.",
      invalidLineAmount: "Enter a valid amount for line {line}.",
      invalidTax: "Enter a valid tax amount.",
      invalidTip: "Enter a valid tip amount.",
      saveFailed: "Could not save this receipt.",
      notFound: "This receipt no longer exists.",
      amountOutOfRange: "Each amount must be between {zero} and {limit}.",
      descriptionTooLong: "Shorten the description to 200 characters or fewer.",
      tooManyItems: "A receipt can have up to 200 line items.",
      itemNameTooLong: "Shorten each item name to 100 characters or fewer.",
      itemNameRequired: "Name each line item that has someone assigned to it.",
      itemsRequired: "Add at least one line item to split by items.",
      unitsExceedQuantity:
        "A line item assigns someone more units than its quantity. Check the units and try again.",
      splitGroupNotFound: "A group in this split was deleted. Reload the page and try again.",
    },
    saveReceipt: "Save receipt",
    footerNote: "{mode} · tax & tip are shared proportionally",
  },

  lineItem: {
    namePlaceholder: "Item name",
    qtyPlaceholder: "Qty",
    remove: "Remove",
    assignQuantity: "Assign {quantity} across {count} people",
    assignedOf: "{assigned} of {quantity} assigned",
  },

  shares: {
    heading: "Shares",
    equal: "Equal",
    percentValue: "{percent}%",
    adjust: "Adjust",
    modal: {
      heading: "Edit share",
      /** The amount option shows the tab's currency symbol instead. */
      weightTypes: { equal: "Equal", percent: "%" },
      percent: "Percent",
      percentUnit: "%",
      amount: "Amount",
      remainingPercent: "Remaining: {percent}%",
      remainingAmount: "Remaining: {amount}",
    },
  },

  groups: {
    newGroup: "+ New group",
    pill: "{name} ({count})",
    editPill: "Edit {name}",
    modal: {
      newTitle: "New group",
      editTitle: "Edit group",
      nameLabel: "Group name",
      namePlaceholder: "e.g. Car A, Roommates",
      membersLabel: "Members",
      create: "Create group",
      deleteGroup: "Delete group",
    },
    errors: {
      save: "Could not save the group",
      delete: "Could not delete the group",
      notFound: "This group no longer exists.",
      inUse: "A receipt splits by this group. Change that receipt's split before deleting it.",
    },
  },
};
