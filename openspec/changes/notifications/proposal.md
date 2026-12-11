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
open the right tab. A small in-app inbox, flagged in the header that's on
every page, tells them what happened and takes them to it.

## What Changes

- A new `notifications` table records one row per recipient when one of
  four things happens:
  - you were added to a tab by someone else;
  - someone asked to claim a guest in a tab you own;
  - your claim request was approved or denied;
  - someone else recorded a payment to or from you.

  Nobody is notified about their own action.
- A claim request notification waits on the owner: it counts toward the
  header indicator until the claim is approved or denied, even after it's
  been read. Deciding the claim also marks it read.
- The site header shows a dot on the signed-in user's picture when anything
  is unread or waiting. The picture menu's accessible name includes the
  count, so the dot isn't the only signal.
- The picture menu gains a notifications section: the five latest, each
  opening its tab (marking it read), plus "Mark all read" and a link to a
  new `/notifications` page with the 50 most recent.
- `SectionCard` gets an optional `id`, so a notification can land on the
  tab's claim requests or payments section.
- Notifications show live data (names, tab names, the payment's current
  amount). Deleting a tab or a payment removes its notifications.

## Non-goals

- **No email or push.** The account page's disabled "Email notifications"
  control stays disabled. Email is the planned next step and will reuse
  these rows.
- **No notifications for new or edited expenses.** A busy trip adds dozens
  of receipts. Doing this well needs batching ("3 new receipts in Tofino
  weekend"), so it's a separate change.
- **No notifications for payment edits.** Only a newly recorded payment
  notifies. Its notification always shows the current amount, and deleting
  the payment removes it.
- **No release announcements.** A release isn't something that happened to
  a person, and most releases are fixes nobody sees. A "What's new" note
  could come later as its own change.
- **No real-time updates.** The dot and list reflect the page as rendered
  and update on the next navigation.
- **No per-type preferences, muting, deletion, pagination, or retention
  pruning.**
- **No change to who can read or write tabs, claims, or payments.** Deciding
  a claim stays owner-only, on the tab's page.

## Capabilities

### New Capabilities

- `notifications`: which events notify whom, the waiting state for claim
  requests, the header indicator and menu section, the `/notifications`
  page, and opening and marking notifications read.

### Modified Capabilities

- `account-settings`: "Header menu opens the account page" changes. The
  menu now opens with the viewer's name and handle (shipped in #223 and not
  yet in the spec) and a notifications section, above My tabs, Account, and
  Sign out.

## Impact

- **Schema:** a new `notifications` table and migration (`src/db/schema.ts`,
  `drizzle/`). No existing table changes.
- **Writes:** `src/lib/actions.ts` gains notification writes after a
  successful write:
  - `createEventAction` and `addParticipantAction` (accounts added);
  - `requestClaimAction` and `decideClaimAction`;
  - `createPaymentAction`.

  A failed notification write is logged and never fails the action.
- **New code:**
  - `src/lib/notifications.ts`: recipient rules and inserts;
  - `src/lib/notification-actions.ts`: open and mark-all-read server
    actions, scoped to the session user;
  - reads in `src/lib/queries.ts`.
- **UI:**
  - `src/components/layout/site-header.tsx`;
  - a new `src/components/notifications/` folder;
  - a new `src/app/(app)/notifications/page.tsx`;
  - `ui/section-card`, `event/claim-requests`, and `event/payments-panel`
    for the anchors.
- **Copy:** a new `src/content/en/notifications.ts`, plus `common.nav` and
  `meta` entries.
- **Cost:** one or two extra indexed queries per signed-in page render for
  the header. Signed-out visitors run none.
- `AGENTS.md`: the new folder, module, table, and access rule.
