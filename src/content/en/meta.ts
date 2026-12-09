/**
 * Page titles and descriptions for `export const metadata`. Server-only:
 * imported by layouts and pages, never by a "use client" module.
 */
export const meta = {
  /** Site name for link previews and the installed-app (web manifest) label. */
  app: { name: "Tab", shortName: "Tab" },
  root: {
    title: "Tab: split expenses, not friendships",
    description: "Track itemized receipts for trips and events, and see exactly who owes whom.",
  },
  signIn: { title: "Sign in" },
  signUp: { title: "Create your account" },
  create: { title: "Create a new tab" },
  tabs: { title: "My tabs" },
  account: { title: "Account" },
  event: { title: "Event" },
};
