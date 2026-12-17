# Tasks

Integration tests need a local database. With `pnpm dev` running, run them
with `POSTGRES_URL=postgresql://tab:tab@localhost:5432/tab pnpm test <file>`.
Seed users with emails and usernames unique to the file, and use the seeded
rows' real ids. Email goes to the console when `RESEND_API_KEY` is unset;
integration tests mock `sendEmail` instead of reading the console.

Before writing code, read the Next.js guide in `node_modules/next/dist/docs/`
that covers server actions, redirects with a hash, and `after()` (AGENTS.md).

## 1. Tables and migration

- [x] 1.1 Add to `src/db/schema.ts`, as in design.md:
  - `NOTIFICATION_TYPES` and the `notifications` table (columns, foreign keys and cascades, the type/reference check, indexes on `(user_id, created_at)` and `claim_id`);
  - `NOTIFICATION_CATEGORIES` and the `notification_preferences` table (primary key `(user_id, category)`, `in_app` and `email` booleans, cascade on user);
  - relations.

  Run `pnpm db:generate` and commit the new `drizzle/` migration (the next number after `0019`) with the schema change.

  Verify: `pnpm db:migrate` applies cleanly on a fresh database, and `pnpm build` type-checks.

## 2. Preferences and recipients

- [x] 2.1 Create `src/lib/notification-prefs.ts`:
  - `categoryOf(type)` (the type-to-category table in design.md);
  - `DEFAULT_PREFERENCES` (both channels on for every category);
  - `resolvePreferences(rows)`, filling in defaults for missing categories.

  Add `src/lib/__tests__/notification-prefs.test.ts`:
  - every type maps to a category;
  - `claim_approved` and `claim_denied` share one;
  - no rows gives all on;
  - a partial set keeps saved values and defaults the rest.

  Verify: `pnpm test src/lib/__tests__/notification-prefs.test.ts` passes.
- [x] 2.2 Create `src/lib/notifications.ts`:
  - `paymentRecipients({ fromUserId, toUserId, actorUserId })`;
  - `notify(drafts)`: drops self-notifications and duplicates, reads the recipients' preferences once, inserts rows where `inApp` is on, sends `notificationEmail` through `sendEmail` where `email` is on; each step catches and logs its own failure without logging addresses or message text;
  - `markClaimNotificationsRead(claimId)`.

  Add `src/lib/__tests__/notifications.test.ts` for `paymentRecipients`:
  - payer records, so only the recipient is notified;
  - the owner records a guest's payment to a linked user, so only that user;
  - an unlinked sender and recipient, so nobody;
  - the actor is both linked parties' account, so nobody;
  - no duplicates.

  Verify: `pnpm test src/lib/__tests__/notifications.test.ts` passes.
- [x] 2.3 Add `getPreferencesFor(userIds)` and `getNotificationPreferences(userId)` to `src/lib/queries.ts`, and `updateNotificationPreferences(userId, prefs)` to `src/lib/account.ts` (upserts all four categories in one transaction; ignores unknown categories). Verify: covered by the integration tests in 3.5 and 5.2.

## 3. Writing notifications

- [x] 3.1 Hook `added_to_tab` into `createEventAction` (created rows with a `userId` other than the creator) and `addParticipantAction` (notify when the new row has a `userId`; invited rows keep only the invitation email) in `src/lib/actions.ts`. Verify: integration tests in 3.5.
- [x] 3.2 In `src/lib/actions.ts`:
  - `requestClaimAction`: have the transaction also return the new claim's id, set only when it inserted a row (not the harmless repeat), and notify the owner (`getEventOwnerId`) with `claim_requested` only when it is set and the tab has an owner;
  - `decideClaimAction`: after the approve transaction or the deny update, notify the requester with `claim_approved` or `claim_denied`, then `markClaimNotificationsRead(claim.id)`; nothing runs when the approve path redirects on a `ParticipantError`.

  Verify: integration tests in 3.5.
- [x] 3.3 In `createPayment` (`src/lib/actions.ts`, behind `createPaymentAction`): `.returning({ id })` on the insert, and send `payment_recorded` to `paymentRecipients(...)` using the from and to participants' `userId` from `ctx.participants`. Leave `updatePaymentAction`, `deletePaymentAction`, and `transferOwnershipAction` unchanged. Verify: integration tests in 3.5.
- [x] 3.4 Add `getNotificationContext(draft)` to `src/lib/queries.ts`, sharing `toNotificationView` with the list queries in 4.1, for the email's names, tab, currency, and payment data. Verify: covered by 3.5.
- [x] 3.5 Add `src/lib/__tests__/notifications.integration.test.ts`, calling the lib functions and queries the actions use, with `sendEmail` mocked. Cover:
  - adding an account by username notifies it, and adding a guest or an email invite does not;
  - creating a tab with an account entry notifies that account and not the creator;
  - a claim request notifies the owner once, and a duplicate pending request adds nothing;
  - approve and deny each notify the requester and mark the owner's notification read;
  - a 2050-cent payment notifies only the non-recording linked party, and its email shows `CA$20.50`;
  - preferences: in-app off writes no row but still emails; email off writes the row but sends nothing; both off does neither; defaults apply with no saved rows;
  - a rejected `sendEmail` leaves the row, the payment, and the action's result intact;
  - deleting the payment, and separately the tab, removes the notifications.

  Verify: the file passes against a local database.

## 4. Reading and opening notifications

- [x] 4.1 Add `getNotificationSummary(userId)` (attention count plus the 5 latest) and `getNotifications(userId, limit = 50)` to `src/lib/queries.ts`, returning `NotificationView` as in design.md:
  - tab (with `currency`), actor, guest, and payment joins;
  - `read`, `waiting`, and the payment's `direction` and `actorIsCounterpart`;
  - `waiting` requires a pending claim and that the recipient still owns the tab;
  - always filtered on the given `userId`.

  Extend `notifications.integration.test.ts`:
  - 2 unread plus 1 read pending claim gives a count of 3;
  - a decided claim isn't waiting;
  - after `transferOwnershipAction`'s write, the old owner's pending claim notification no longer waits;
  - the list is newest first and capped;
  - another user's rows never appear;
  - an edited payment shows its new amount;
  - a deleted actor gives `actorName: null`;
  - a renamed tab shows its new name.

  Verify: the file passes against a local database.
- [x] 4.2 Create `src/lib/notification-actions.ts` with `openNotificationAction` and `markAllNotificationsReadAction`, scoped to `requireSession()`'s user, as in design.md:
  - lookup by id **and** user;
  - redirect targets with `#claims` and `?view=settle`;
  - `returnTo` accepted only for same-site paths (not `//` or `/\`).

  Extend the integration test:
  - opening another user's notification leaves it unread;
  - mark-all-read leaves a pending claim waiting (count 1).

  Verify: the file passes against a local database.

## 5. Settings

- [x] 5.1 Add the settings copy to `src/content/en/account.ts`: an `account.notifications` section (heading, intro, a label and hint per category, the "In the app" and "By email" column labels, and the per-checkbox accessible-name template), `account.saved.notifications`, and remove `account.preferences.notifications` and `notificationsHint`. Verify: `pnpm test src/content` passes.
- [x] 5.2 Add `updateNotificationPreferencesAction` to `src/lib/account-actions.ts` (`requireSession("/account")`, reads `inApp.<category>` and `email.<category>` for the known categories only, treats an absent box as off, `revalidatePath("/", "layout")`, redirects to `/account?saved=notifications`). Extend `src/lib/__tests__/account.integration.test.ts` for `updateNotificationPreferences`:
  - saving stores all four categories for that user and no other;
  - saving again overwrites;
  - an unknown category is ignored.

  Verify: the file passes against a local database.
- [x] 5.3 Create `src/components/account/notifications-card.tsx` (`SectionCard id="notifications"`, one form, a row per category with two checkboxes, one Save `SubmitButton`) and render it in `src/app/(app)/account/page.tsx` after the preferences card, passing the saved preferences and a `key` that remounts it after a save. Remove the disabled "Email notifications" row from `src/components/account/preferences-card.tsx`. Verify: `pnpm build` and `pnpm lint:ox` pass; the card saves and shows the saved banner (checked by hand in 7.5).

## 6. Email

- [x] 6.1 Add `notificationEmail(view, { eventUrl, settingsUrl })` and its copy to `src/content/en/email.ts`: a subject, a body line (same wording as the in-app line, including the payment's recorded-by line), and an HTML version through `renderEmailHtml` with the button to the tab and notes for the fallback URL and the settings link. Add `src/content/__tests__/notification-email.test.ts`:
  - each of the five types gives a subject and text with the actor and tab name;
  - the payment email shows `CA$20.50` for 2050 cents, and a JPY payment of 2050 shows whole yen with no decimals;
  - the claim request link ends in `#claims` and the payment link in `?view=settle`;
  - the settings link ends in `/account#notifications`;
  - markup in a tab or actor name is escaped in the HTML.

  Verify: `pnpm test src/content` passes, including the client-imports test (no client module imports the email module).

## 7. UI

- [x] 7.1 Add the in-app copy: `src/content/en/notifications.ts` (bell labels with `{ one, other }` for the count, panel and page headings, empty state, see all, mark all read, unread, needs your answer, actor fallback, recorded-by, settings link, and one line template per type and payment direction), `meta.notifications` in `src/content/en/meta.ts`, and any `common.nav` entry shared with the header. Verify: `pnpm test src/content` passes.
- [x] 7.2 Create `src/components/notifications/`:
  - `notification-list.tsx` (`variant` `menu` | `page`, with the empty state);
  - `notification-item.tsx`: a form posting `openNotificationAction`, the `<Fill>` line, the tab name line, the unread dot with hidden text, the "Needs your answer" label, `formatCents(amount, tab.currency)`, and on the page variant the day from `formatTimestampDay(createdAt, SERVER_TIME_ZONE)`;
  - `mark-all-read-button.tsx`;
  - `notification-bell.tsx`: the `<details name="header-menu">` with the bell SVG, the count badge (capped at "9+", `aria-hidden`), the `aria-label` with the count, and the panel (heading, list, "See all", "Mark all read" when anything is unread).

  Verify: `pnpm build` and `pnpm lint:ox` pass.
- [x] 7.3 In `src/components/layout/site-header.tsx`, for a viewer only: render `NotificationBell` between "New tab" and the picture menu, and add `name="header-menu"` to the picture menu's `<details>`. The picture menu's contents stay as they are. Add a markup test (like `src/components/event/__tests__/event-markup.test.ts`) that the bell renders with and without a count and that the accessible name changes. Verify by hand in `pnpm dev` with a second account (see 7.5).
- [x] 7.4 Add `src/app/(app)/notifications/page.tsx`: `requireSession("/notifications")`, `getNotifications`, `export const metadata = meta.notifications`, and `AppFrame width="max-w-xl"` with the heading, mark all read, `NotificationList variant="page"`, and a link to `/account#notifications`. Verify: signed out, `/notifications` goes to sign-in and comes back after it.
- [x] 7.5 Check the whole flow by hand in `pnpm dev` with two accounts (A owns a tab and B), reading emails from the dev server console:
  - A adds B by username, and B's bell shows a badge on every page (landing, `/tabs`, a tab) and the item in the panel, and B gets an email;
  - B requests to claim a guest in A's tab, and A's item says "Needs your answer". Opening it lands on `#claims`, and the badge stays until A decides;
  - after A approves, B gets the approval in the bell and by email;
  - B records a payment to A, and A's item shows the amount and opens on the Settle up tab (`?view=settle`);
  - mark all read clears the badge;
  - on `/account`, turn off "By email" and "In the app" for payments for A, and a new payment produces neither; the card keeps its values after saving;
  - the email's settings link lands on the notifications card;
  - at 390px wide the header, the panel, and the card fit and wrap cleanly, and opening the picture menu closes the bell's panel;
  - keyboard: the bell, each item, mark all read, and every checkbox are reachable and labeled.

  Verify: all of the above behave as described. Note the results in the PR's Testing Notes.

## 8. Privacy and docs

- [x] 8.1 Update `src/content/en/privacy.ts` (and its "Last updated" date):
  - "What Tab keeps": notifications (which tab, who, and when) and notification settings;
  - "Companies involved": Resend also delivers notification emails, with the tab's name, the other person's display name, and a payment's amount;
  - "How long": notifications go with their tab;
  - "What you can do": choose in-app and email notifications on the account page.

  Check `src/app/(app)/privacy` tests, if any, still pass. Verify: `pnpm test` passes and the page reads correctly in `pnpm dev`.
- [x] 8.2 Update `AGENTS.md`:
  - the `account` route sentence: notification settings are built, and only upload, email change, payment handles, export, and delete account stay disabled;
  - the `notifications` and `notification_preferences` tables under the schema;
  - `src/lib/notifications.ts`, `notification-prefs.ts`, and `notification-actions.ts`, and `updateNotificationPreferences` / `updateNotificationPreferencesAction` in the `account.ts` / `account-actions.ts` entries;
  - the `components/notifications/` folder and `account/notifications-card`;
  - the `/notifications` route and the header's bell (not the picture menu);
  - `notificationEmail` in the email entry, and the `src/content/en/notifications.ts` module in the content list;
  - notification reads and writes scoped to the session user, and `updateNotificationPreferencesAction` in the "Account writes" list.

  Verify: each entry names files and props that exist.

## 9. Checks

- [x] 9.1 Run `pnpm lint:ox && pnpm lint:format && pnpm test && pnpm build`, plus the full suite with `POSTGRES_URL=postgresql://tab:tab@localhost:5432/tab pnpm test`. Verify: all pass, and the integration run is recorded in the PR's Testing Notes.

## Workflow follow-up

- Archive the change with `/opsx:archive` after the implementation PR merges. This creates `openspec/specs/notifications/` and updates `account-settings` and `privacy-policy`.
- Later, separate changes: notifications for new receipts (batched), a digest, a one-click unsubscribe link, and an ownership-handover notification.
