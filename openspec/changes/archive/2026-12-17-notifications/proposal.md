# Proposal

## Why

Several things in Tab happen to a person without them being told:

- Someone adds them to a tab by username. They're linked straight away, and
  only email invitations send anything.
- Someone asks to claim a guest in a tab they own. Only the owner can decide,
  and the request only shows on that tab's page.
- Their own claim request is approved or denied.
- Someone else records a payment to or from them.

Each of these leaves the person stuck or out of date until they happen to
open the right tab. Two channels fix that, and people choose between them:

- an in-site bell in the header that's on every page, with an unread
  indicator and a list that takes them to what happened;
- an email for the same event, for the person who isn't in the app.

## What Changes

- A new `notifications` table records one row per in-app notification when
  one of five things happens:
  - you were added to a tab by someone else (`added_to_tab`);
  - someone asked to claim a guest in a tab you own (`claim_requested`);
  - your claim request was approved or denied (`claim_approved`,
    `claim_denied`);
  - someone else recorded a payment to or from you (`payment_recorded`).

  Nobody is notified about their own action, on either channel.
- **Email.** The same events send an email to the recipient's account
  address through `src/lib/email.ts`, using a new `notificationEmail` in
  `src/content/en/email.ts` (text and `renderEmailHtml` HTML). Delivery is
  best effort in the same request: a failure is logged and never fails the
  action. Every email links to the tab (the claim requests or Settle up
  section when that's where it belongs) and to the notification settings.
- **Settings.** A new notifications card on the account page replaces the
  disabled "Email notifications" checkbox in the preferences card. For each
  of four categories (added to a tab, claim requests, claim answers,
  payments) it has two switches, "In the app" and "By email", saved
  together. A new `notification_preferences` table stores them per user and
  category; a missing row means the defaults (all on).
  - Turning in-app off for a category stops new rows being written for it
    (and so its bell count). Turning email off stops its emails. The two
    channels never depend on each other.
- **Bell.** The site header gains a bell button next to the picture menu
  for signed-in viewers. It shows a count badge when anything is unread or
  waiting, and opens a panel with the five latest notifications, "Mark all
  read", and a link to a new `/notifications` page with the 50 most recent.
  Its accessible name includes the count, so the badge isn't the only
  signal. The picture menu itself is unchanged.
- A claim request notification waits on the owner: it counts toward the
  bell until the claim is approved or denied, or the viewer stops being the
  tab's owner, even after it's been read. Deciding the claim also marks it
  read.
- A notification can land on the tab's claim requests (`#claims`) or its
  Settle up tab (`?view=settle`).
- Notifications show live data (names, tab names, the payment's current
  amount). Deleting a tab or a payment removes its notifications.
- The privacy page and `AGENTS.md` are updated in the same change (what
  Tab stores, and that Resend also delivers notification emails).

## Non-goals

- **No push, SMS, or browser notifications.** In-app and email only.
- **No digests, batching, or per-tab muting.** Each event is one email.
  Preferences are per category, not per tab.
- **No one-click unsubscribe link or `List-Unsubscribe` header.** Emails
  link to the account settings page, where the switches live. A signed-out
  recipient signs in first.
- **No notifications for new or edited expenses.** A busy trip adds dozens
  of receipts. Doing this well needs batching ("3 new receipts in Tofino
  weekend"), so it's a separate change. The existing hint copy on the
  account page that promised "new receipts" is reworded to match.
- **No notifications for payment edits.** Only a newly recorded payment
  notifies. Its notification always shows the current amount, and deleting
  the payment removes it.
- **No notification when a tab's ownership is handed over.** Possible
  later as a sixth type.
- **No release announcements.**
- **No real-time updates.** The badge and list reflect the page as rendered
  and update on the next navigation.
- **No deletion, pagination, or retention pruning of notifications.**
- **No change to who can read or write tabs, claims, or payments.** Deciding
  a claim stays owner-only, on the tab's page.

## Capabilities

### New Capabilities

- `notifications`: which events notify whom, the waiting state for claim
  requests, the bell and its panel, the `/notifications` page, opening and
  marking notifications read, email delivery, and the per-category,
  per-channel preferences.

### Modified Capabilities

- `account-settings`: "Planned account settings are shown disabled" loses
  email notifications (it's built), and a new requirement describes the
  notifications card.
- `privacy-policy`: a new requirement that the page discloses notification
  data and email.

## Impact

- **Schema:** two new tables, `notifications` and
  `notification_preferences`, in one migration (`src/db/schema.ts`,
  `drizzle/`, next number after `0019`). No existing table changes.
- **Writes:** `src/lib/actions.ts` gains `notify` calls after a successful
  write:
  - `createEventAction` and `addParticipantAction` (accounts added);
  - `requestClaimAction` and `decideClaimAction`;
  - `createPayment` (behind `createPaymentAction`).

  A failed notification write or email is logged and never fails the
  action.
- **New code:**
  - `src/lib/notifications.ts`: recipient rules, the type-to-category map,
    `notify`;
  - `src/lib/notification-prefs.ts`: defaults and resolving a user's
    preferences;
  - `src/lib/notification-actions.ts`: open and mark-all-read server
    actions, scoped to the session user;
  - `updateNotificationPreferences` in `src/lib/account.ts` and
    `updateNotificationPreferencesAction` in `src/lib/account-actions.ts`;
  - reads in `src/lib/queries.ts`.
- **UI:**
  - `src/components/layout/site-header.tsx` (the bell);
  - a new `src/components/notifications/` folder;
  - a new `src/components/account/notifications-card.tsx`, and the old
    disabled row removed from `preferences-card.tsx`;
  - a new `src/app/(app)/notifications/page.tsx`.
- **Copy:** a new `src/content/en/notifications.ts`; `notificationEmail` in
  `content/en/email.ts`; `account.notifications` and `account.saved`
  entries; `meta.notifications`; `common.nav` entries. The old
  `account.preferences.notifications` copy is removed.
- **Cost:** one or two extra indexed queries per signed-in page render for
  the header. Signed-out visitors run none. Each notified event adds one
  preferences read and up to one email send per recipient.
- `AGENTS.md`, `src/content/en/privacy.ts`, and the specs named above.
