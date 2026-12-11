# Tasks

Integration tests need a local database. With `pnpm dev` running, run them
with `POSTGRES_URL=postgresql://tab:tab@localhost:5432/tab pnpm test <file>`.
Seed users with emails and usernames unique to the file.

## 1. Table and migration

- [ ] 1.1 Add `NOTIFICATION_TYPES` and the `notifications` table to `src/db/schema.ts` as in design.md:
  - columns, foreign keys and cascades;
  - the type/reference check;
  - indexes on `(user_id, created_at)` and `claim_id`;
  - relations.

  Run `pnpm db:generate` and commit the new `drizzle/` migration with it.

  Verify: `pnpm db:migrate` applies cleanly on a fresh database, and `pnpm build` type-checks.

## 2. Writing notifications

- [ ] 2.1 Create `src/lib/notifications.ts`:
  - `paymentRecipients({ fromUserId, toUserId, actorUserId })`;
  - `notify(rows)` (drops self-notifications; catches and logs insert errors);
  - `markClaimNotificationsRead(claimId)`.

  Add `src/lib/__tests__/notifications.test.ts` for `paymentRecipients`:
  - payer records, so only the recipient is notified;
  - the owner records a guest's payment to a linked user, so only that user;
  - an unlinked sender and recipient, so nobody;
  - the actor is both linked parties' account, so nobody;
  - no duplicates.

  Verify: `pnpm test src/lib/__tests__/notifications.test.ts` passes.
- [ ] 2.2 Hook `added_to_tab` into `createEventAction` (created rows with a `userId` other than the creator) and `addParticipantAction` (keep the session user and notify when the new row has a `userId`) in `src/lib/actions.ts`. Verify: integration tests in 2.5.
- [ ] 2.3 In `src/lib/actions.ts`:
  - `requestClaimAction`: `.returning({ id })` on the insert, and notify the owner with `claim_requested` only when a row came back and the tab has an owner;
  - `decideClaimAction`: notify the requester with `claim_approved` or `claim_denied`, then `markClaimNotificationsRead(claim.id)`.

  Verify: integration tests in 2.5.
- [ ] 2.4 In `createPaymentAction` (`src/lib/actions.ts`): `.returning({ id })` on the insert, and send `payment_recorded` to `paymentRecipients(...)` using the from and to participants' `userId` from `ctx`. Leave `updatePaymentAction` and `deletePaymentAction` unchanged. Verify: integration tests in 2.5.
- [ ] 2.5 Add `src/lib/__tests__/notifications.integration.test.ts`, calling the lib functions and queries the actions use. Cover:
  - adding an account by username notifies it, and adding a guest or an email invite does not;
  - creating a tab with an account entry notifies that account and not the creator;
  - a claim request notifies the owner once, and a duplicate pending request adds nothing;
  - approve and deny each notify the requester and mark the owner's notification read;
  - a 2050-cent payment notifies only the non-recording linked party;
  - deleting the payment, and separately the tab, removes the notifications.

  Verify: the file passes against a local database.

## 3. Reading and opening notifications

- [ ] 3.1 Add `getNotificationSummary(userId)` (attention count plus the 5 latest) and `getNotifications(userId, limit = 50)` to `src/lib/queries.ts`, returning `NotificationView` as in design.md:
  - tab, actor, guest, and payment joins;
  - `read`, `waiting`, and the payment's `direction` and `actorIsCounterpart`;
  - always filtered on the given `userId`.

  Extend `notifications.integration.test.ts`:
  - 2 unread plus 1 read pending claim gives a count of 3;
  - a decided claim isn't waiting;
  - the list is newest first and capped;
  - another user's rows never appear;
  - an edited payment shows its new amount;
  - a deleted actor gives `actorName: null`;
  - a renamed tab shows its new name.

  Verify: the file passes against a local database.
- [ ] 3.2 Create `src/lib/notification-actions.ts` with `openNotificationAction` and `markAllNotificationsReadAction`, scoped to `requireSession()`'s user, as in design.md:
  - lookup by id **and** user;
  - redirect targets with `#claims` and `#payments`;
  - `returnTo` accepted only for same-site paths.

  Extend the integration test:
  - opening another user's notification leaves it unread;
  - mark-all-read leaves a pending claim waiting (count 1).

  Verify: the file passes against a local database.

## 4. UI

- [ ] 4.1 Add copy:
  - `src/content/en/notifications.ts`: heading, empty state, see all, mark all read, unread, needs your answer, actor fallback, recorded-by, and one line template per type and payment direction;
  - `common.nav.accountMenuWithNotifications` (`{ one, other }`) in `src/content/en/common.ts`;
  - `meta.notifications` in `src/content/en/meta.ts`.

  Verify: `pnpm test src/content` passes, including the client-imports test.
- [ ] 4.2 Give `SectionCard` (`src/components/ui/section-card.tsx`) an optional `id` with `scroll-mt-6`. Pass `id="claims"` from `src/components/event/claim-requests.tsx` and `id="payments"` from `src/components/event/payments-panel.tsx`. Verify by hand in `pnpm dev`: `/e/[token]#payments` and, with a pending claim, `/e/[token]#claims` scroll to their cards.
- [ ] 4.3 Create `src/components/notifications/`:
  - `notification-list.tsx` (`variant` `menu` | `page`, with the empty state);
  - `notification-item.tsx`: a form posting `openNotificationAction`, the `<Fill>` line, the tab name line, the unread dot with hidden text, the "Needs your answer" label, `formatCents` amounts, and the date on the page variant;
  - `mark-all-read-button.tsx`.

  Verify: `pnpm build` and `pnpm lint:ox` pass.
- [ ] 4.4 In `src/components/layout/site-header.tsx`, for a viewer only:
  - call `getNotificationSummary`;
  - when the count is above 0, add the `aria-hidden` accent dot with a background ring on the avatar and the `fillPlural` `aria-label`;
  - widen the menu to `w-72`;
  - render `NotificationList variant="menu"` after the name/handle block, then a "See all" link and, when anything is unread, `MarkAllReadButton` with `returnTo` set to the current page.

  Verify by hand in `pnpm dev` with a second account (see 4.6).
- [ ] 4.5 Add `src/app/(app)/notifications/page.tsx`: `requireSession("/notifications")`, `getNotifications`, and `AppFrame width="max-w-xl"` with the heading, mark all read, and `NotificationList variant="page"`. Verify: signed out, `/notifications` goes to sign-in and comes back after it.
- [ ] 4.6 Check the whole flow by hand in `pnpm dev` with two accounts (A owns a tab and B):
  - A adds B by username, and B sees a dot on every page (landing, `/tabs`, a tab) and the item in the menu;
  - B requests to claim a guest in A's tab, and A's item says "Needs your answer". Opening it lands on `#claims`, and the dot stays until A decides;
  - after A approves, B gets the approval;
  - B records a payment to A, and A's item shows the amount and opens at `#payments`;
  - mark all read clears the dot;
  - at 390px wide the menu fits and items wrap cleanly;
  - keyboard: the summary, each item, and mark all read are reachable and labeled.

  Verify: all of the above behave as described. Note the results in the PR's Testing Notes.
- [ ] 4.7 Update `AGENTS.md`:
  - the `notifications` table under the schema;
  - `src/lib/notifications.ts` and `notification-actions.ts`;
  - the `components/notifications/` folder;
  - the `/notifications` route;
  - the header entry (dot and menu section);
  - the `SectionCard` `id`;
  - notification reads and writes scoped to the session user, under the access tiers.

  Verify: each entry names files and props that exist.

## 5. Checks

- [ ] 5.1 Run `pnpm lint:ox && pnpm lint:format && pnpm test && pnpm build`, plus the full suite with `POSTGRES_URL=postgresql://tab:tab@localhost:5432/tab pnpm test`. Verify: all pass, and the integration run is recorded in the PR's Testing Notes.

## Workflow follow-up

- Archive the change with `/opsx:archive` after the implementation PR merges. This creates `openspec/specs/notifications/` and updates `account-settings`.
- Phase 2 (separate change): email delivery from these rows, which enables the account page's "Email notifications" control.
