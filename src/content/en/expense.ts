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
    intro: "Take a photo of the receipt — your photo never leaves your device.",
    previewAlt: "Receipt preview",
    preparing: "Preparing scanner…",
    reading: "Reading receipt… {progress}%",
    scanning: "Scanning…",
    rescan: "Re-scan",
    choosePhoto: "Take / choose photo",
    enterManually: "Enter manually",
    errors: {
      unreadableImage: "Could not read that image. Try another photo.",
      failed: "Scanning failed. You can re-scan or enter the expense manually.",
    },
  },

  flow: {
    skipScan: "Skip — type it in manually",
    scanned: "Scanned from your receipt — please review the details before saving.",
    unreadable:
      "We couldn't read that receipt clearly — here's what we recognized. Please complete it by hand.",
    rescan: "Re-scan",
  },

  editor: {
    description: "Description",
    descriptionPlaceholder: "Lunch at Taco Place",
    paidBy: "Paid by",
    selectPayer: "Select…",
    total: "Total",
    splitQuestion: "How should this be split?",
    lineItems: "Line items",
    addItem: "+ Add item",
    itemsSoFar: "Items so far: ${amount}",
    /** Saved as the name of a line item left blank but given an amount. */
    defaultItemName: "Item",
    splitBetween: "Split between",
    groupSplitNote: {
      one: "Splitting equally between {count} person. Groups always split evenly — clear the group pills to set custom shares.",
      other:
        "Splitting equally between {count} people. Groups always split evenly — clear the group pills to set custom shares.",
    },
    tax: "Tax",
    tip: "Tip",
    discrepancy:
      "Items ({items}) + tax + tip = {expected}, but the total you entered is {entered} ({difference}). You can still save.",
    unassigned: {
      one: "{count} line item has no assignees — split equally among everyone.",
      other: "{count} line items have no assignees — split equally among everyone.",
    },
    shareIssues: {
      amountOver: "Fixed shares add up to {sum}, more than the {total} total.",
      amountUnder:
        "Fixed shares add up to {sum}, short of the {total} total. Add the rest to someone, or set someone to Equal to take it.",
      percentNot100:
        "Percent shares add up to {percent}%. They need to total 100% of what fixed amounts leave.",
      percentMixedWithEqual:
        "Percent and Equal shares can't be mixed. Give everyone a percent, or set them all back to Equal.",
    },
    errors: {
      invalidTotal: "Enter a valid total.",
      saveFailed: "Could not save this receipt.",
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
      weightTypes: { equal: "Equal", percent: "%", amount: "$" },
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
    },
  },
};
