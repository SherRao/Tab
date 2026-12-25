/** New/edit receipt pages and the expense editor. */
export const expense = {
  page: {
    newHeading: "New receipt",
    editHeading: "Edit receipt",
    back: "← {eventName}",
  },

  scan: {
    heading: "Scan a receipt",
    intro: "Take a photo of the receipt, and Tab fills in the items, tax, tip, and total.",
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
    /** The whole receipt's split, before it has items. */
    split: "Split",
    changeSplit: "Change",
    closeSplit: "Done",
    addItems: "+ Add items",
    addItemsHint: "if some people had different things",
    items: "Items",
    addItem: "+ Add item",
    /** Saved as the name of a line item left blank but given an amount. */
    defaultItemName: "Item",
    everythingElse: "Everything else",
    discount:
      "Items, tax, and tip come to {amount} more than the total. Tab treats that as a discount, shared in proportion to what each person had.",
    /** A receipt split as a whole whose items are only listed. */
    listed: {
      heading: "Listed items",
      note: "This receipt splits its total as a whole, so these items don't change what anyone pays.",
      splitByItem: "Split by item",
    },
    tax: "Tax",
    tip: "Tip",
    shareIssues: {
      amountOver: "Fixed amounts add up to {sum}, more than the {total} being split.",
      amountUnder:
        "Fixed amounts add up to {sum}, {missing} short of {total}. Add the {missing} to someone, or leave someone blank to cover it.",
      percentNot100: "Percents add up to {percent}%. They need to add up to 100%.",
      percentNot100AfterFixed:
        "Percents add up to {percent}%. They split what's left after the fixed amounts, so they need to add up to 100%.",
      percentMixedWithEqual:
        "Percent and equal shares can't be mixed. Choose one for the whole split.",
      noWeight: "Give at least one person a share.",
      unreadable: "Enter a valid share for {name}.",
      unitsOver: "Someone has more units than the quantity. Check the units.",
    },
    /** Beside Save, where the split with the problem needs naming. */
    scopedIssue: "{scope}: {issue}",
    unnamedLine: "Line {line}",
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
      outdated:
        "Tab was updated since you opened this page. Reload it, then enter your changes again.",
      itemsRequired: "Add at least one line item to split by items.",
      unitsExceedQuantity:
        "A line item assigns someone more units than its quantity. Check the units and try again.",
      splitGroupNotFound: "A group in this split was deleted. Reload the page and try again.",
    },
    saveReceipt: "Save receipt",
  },

  /** The people and shares of the receipt, a line, or Everything else. */
  splitPicker: {
    people: "Who shares it",
    how: "How it's split",
    proportional: "In proportion",
    proportionalNote: "Shared in proportion to what each person had.",
    /** The amount option shows the tab's currency symbol instead. */
    kinds: { equal: "Equal", percent: "%", units: "Units" },
    amountLabel: "Fixed amounts",
    shareOf: "{name}'s share",
    /** Placeholder of a fixed amount left blank. */
    theRest: "the rest",
    unitsAssigned: "{assigned} of {quantity} assigned",
    mixedNote:
      "This receipt was saved with fixed amounts and percents together. It stays that way unless you choose people or a split here.",
    groupNote: {
      one: "Splitting equally between {count} person. Groups always split evenly. To set custom shares, clear the group pills.",
      other:
        "Splitting equally between {count} people. Groups always split evenly. To set custom shares, clear the group pills.",
    },
    /** After the names on a collapsed split that isn't equal. */
    custom: "custom",
    byUnits: "by units",
  },

  item: {
    new: "New item",
    name: "Item name",
    amount: "Amount",
    quantity: "Quantity",
    quantityPlaceholder: "Qty",
    /** After the name of a line with a quantity above 1. */
    times: "×{quantity}",
    noAmount: "Needs an amount to count.",
    remove: "Remove item",
    done: "Done",
  },

  claim: {
    start: "Tap to claim",
    stop: "Done claiming",
    hint: "Pick a person, then tap what they had.",
    people: "Who is claiming",
    /** Why a line can't be claimed. */
    blocked: {
      group: "This is split by a group. Open it after claiming to change who shares it.",
      units: "This is split by units. Open it after claiming to change who had what.",
      custom: "This has a custom split. Open it after claiming to change it.",
      everythingElse:
        "This is what's left of the total. Open it after claiming to change who shares it.",
    },
  },

  summary: {
    heading: "Each person's share",
    total: "Total",
    /** In place of an amount that can't be worked out yet. */
    unknown: "–",
    extrasNote: "Tax and tip are shared in proportion to what each person had.",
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
