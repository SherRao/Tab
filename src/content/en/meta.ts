/**
 * Page titles and descriptions for `export const metadata`. Server-only:
 * imported by layouts and pages, never by a "use client" module.
 */
export const meta = {
  /** Site name for link previews and the installed-app (web manifest) label. */
  app: { name: "Tab", shortName: "Tab" },
  /** Wraps every child page's title, so tabs read "Lisbon trip | Tab". */
  titleTemplate: "%s | Tab",
  root: {
    title: "Tab: split expenses, not friendships",
    description: "Track itemized receipts for trips and events, and see exactly who owes whom.",
  },
  signIn: { title: "Sign in" },
  signUp: { title: "Create your account" },
  create: { title: "Create a new tab" },
  tabs: { title: "My tabs" },
  dashboard: { title: "Dashboard" },
  account: { title: "Account" },
  notifications: { title: "Notifications" },
  whatsNew: {
    title: "What's new",
    description: "What changed in Tab, newest first.",
  },
  privacy: { title: "Privacy" },
  /** Pages under `/e/[token]`, titled by the tab's name. */
  event: {
    dashboard: "{eventName}",
    settings: "Settings · {eventName}",
    newExpense: "New receipt · {eventName}",
    editExpense: "Edit receipt · {eventName}",
    /** When the link matches no tab (deleted or mistyped). */
    missing: "Tab not found",
    /** Part of a shared link's preview text. */
    people: { one: "{count} person", other: "{count} people" },
  },
};
