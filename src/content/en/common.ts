/** Copy shared across screens: control labels, pending states, fallbacks. */
export const common = {
  brand: {
    wordmark: "tab.",
  },
  nav: {
    signIn: "Sign in",
    signOut: "Sign out",
    myTabs: "My tabs",
    account: "Account",
    /** Accessible name for the header's profile-picture menu button. */
    accountMenu: "Account menu",
    startNewTab: "Start a new tab →",
    /** Header button that starts a tab; short because it sits beside the picture menu. */
    newTab: "New tab",
    /** Signed-in link back to the landing page's walkthrough. */
    howItWorks: "How it works",
    /** The signed-in account's handle, shown under its name at the top of the menu. */
    handle: "@{username}",
  },
  actions: {
    cancel: "Cancel",
    save: "Save",
    saveChanges: "Save changes",
    delete: "Delete",
    edit: "Edit",
    close: "Close",
    everyone: "Everyone",
    none: "None",
  },
  pending: {
    ellipsis: "…",
    saving: "Saving…",
    deleting: "Deleting…",
  },
  errors: {
    generic: "Something went wrong.",
  },
  confirmDelete: {
    message: "Are you sure? This cannot be undone.",
  },
  copyLink: {
    idle: "Copy link",
    copied: "✓ Copied!",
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
  chips: {
    lockedByGroup: "Added through a selected group",
  },
};
