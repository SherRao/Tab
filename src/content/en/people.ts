/** Adding people: event-page control, create-form input, and the search chooser. */
export const people = {
  addSomeone: {
    placeholder: "Add someone by @username, email, or name",
    inputLabel: "Add someone by username, email, or name",
  },
  createInput: {
    placeholder: "@username, email, or just a name…",
    inputLabel: "Add people by username, email, or name",
    guestWithEmail: "{name} ({email})",
    remove: "Remove",
    needOne: "Add one other person",
    badges: {
      account: "Account",
      guest: "No account",
      invite: "Invited",
    },
  },
  chooser: {
    /** Heads the accounts offered before anything is typed. */
    suggestions: "People you share tabs with",
    account: "@{username} · {displayName}",
    /** Wraps an account label whose user is already on the tab. */
    alreadyAdded: "{label} (already added)",
    guestWithEmail: 'Add "{name}" as guest ({email})',
    invite: "Invite {email} to sign up",
    guest: 'Add "{name}" without an account',
    searching: "Searching…",
    searchFailed: "Search failed",
  },
};
