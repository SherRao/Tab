# Proposal

## Why

An account is set once at signup and then can't be touched: there's no page
to fix a display name or change a username. People in a tab
are also just names in a list, with nothing to tell them apart at a glance or
to show who has an account. An account page gives people control over their
identity, and profile pictures make a tab feel like a group of friends.

## What Changes

- New signed-in **Account** page at `/account`.
- The header's "My tabs" and "Sign out" links become a **profile-picture
  menu** with My tabs, Account, and Sign out.
- **Profile pictures:**
  - Every account gets a **generated picture** (an identicon drawn from the
    account), computed when shown, never stored, so existing accounts have
    one too.
  - The user can switch to one of about 24 **preset animal pictures** from
    the IP as Logo library (free for commercial use), stored in the repo, or
    switch back to the generated one.
  - Pictures appear next to people's names **inside a tab**. A participant
    with no account shows a plain square with the first letter of their name.
- The user can edit their **display name** and **username** (same rules as
  signup; usernames stay unique).
- **Sign out of other devices** ends every session except the current one.
- **Disabled controls** for planned settings, with no backend, like the tab
  settings page: **upload a picture**, **change email**, **payment handles**,
  **default currency**, **email notifications**, **export my data**, and
  **delete account**.

## Capabilities

### New Capabilities

- `account-settings`: the `/account` page and header menu: who can open it,
  editing display name and username, signing out other sessions, and the
  disabled controls for planned settings.
- `profile-pictures`: what picture an account or participant shows (generated,
  preset, or initial), how a user chooses one, and where pictures appear.

### Modified Capabilities

None. No existing spec covers accounts or how participants are drawn, and the
tab settings page (`tab-settings` change) keeps "transfer ownership" disabled.

## Non-goals

- **Changing email.** It's the sign-in identity and needs a verified-link
  flow. It's rendered disabled here.
- **Uploading a picture.** No file storage exists yet. It's rendered disabled.
- **Deleting an account.** It's rendered disabled here. Decisions already
  made for the follow-up change: deletion is blocked while the user owns any
  tab, and the page lists those tabs with links to their settings; the user
  confirms by typing their username; their participants in other people's
  tabs stay as guests, so balances don't change.
- **Transferring tab ownership.** It stays disabled on tab settings. Until it
  exists, a user who owns tabs will have to delete them before they can
  delete their account.
- Payment handles, default currency, notifications, and data export: disabled
  placeholders only.
- Pictures on receipts, the expense editor, and `/tabs`. This change covers the
  people-facing sections of a tab; others can follow.
- Showing which devices are signed in (no device data is stored).

## Impact

- **Schema:** `users.avatar` (nullable text), with one generated migration.
- New route `src/app/(app)/account/page.tsx`, components in a new
  `src/components/account/` folder, and a shared `ui/avatar` primitive.
- `src/lib/`: identicon generation, preset list, shared username rules;
  account server actions; `getEventByToken` and the account search return the
  avatar.
- `site-header.tsx`, the event page, `balance-list`, `payments-panel`,
  `claim-requests`, `search-chooser`.
- About 24 WebP images (~6 KB each) in `public/avatars/` with a credits file.
- Copy in a new `src/content/en/account.ts` plus `common.ts` nav labels.
- No new dependencies. Access: account writes are scoped to the signed-in
  user's own row; nothing about tabs widens.
