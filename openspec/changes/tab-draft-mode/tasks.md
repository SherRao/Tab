# Tasks

## 1. Draft state and payment block

- [ ] 1.1 Add `events.draft` in `src/db/schema.ts` and generate the migration in `drizzle/`. Verify: `pnpm db:migrate` applies it and existing rows read `false`.
- [ ] 1.2 Add `setDraftAction` to `src/lib/actions.ts` (owner-only, takes the wanted state, changes only on a real flip). Verify: integration tests for owner, non-owner, and double submit pass.
- [ ] 1.3 Refuse new payments on a draft in `createPayment`, with `payment_tab_draft` in `src/lib/action-errors.ts` and copy in `src/content/en/payment.ts`. Verify: integration test shows create refused (payer, recipient, owner) while edit and delete still work, with exact cent balances.

## 2. Draft on screen

- [ ] 2.1 Add `components/ui/draft-tag.tsx` and show it in `event/event-header.tsx` and `tabs/tab-list.tsx`, select `draft` in `getParticipatingEvents` (`src/lib/queries.ts`), copy in `content/en/`. Verify: a draft is tagged signed out, signed in, and on `/tabs` for a tab the viewer is on but doesn't own; a ready tab isn't.
- [ ] 2.2 Give `event/your-move.tsx` a `draft` prop: running total, no transfers, the owner's draft/ready control, claim-requests link kept; copy in `content/en/event.ts`. Verify: `components/event/__tests__/event-markup.test.ts` shows no "all settled" wording on a draft; check owner, debtor, creditor, even, non-participant, and non-participant owner in the running app.
- [ ] 2.3 In the event page and `event/payments-panel.tsx` (a `draft` prop, not an empty transfer list), hide suggestions, "Record a payment", and the settle count on a draft, keep history, and mark balances not final; copy in `content/en/event.ts`. Verify: the markup test shows no "All settled" stamp or new-payment control on a draft, and history still edits in the running app.

## 3. Ready notification

- [ ] 3.1 Add the `tab_ready` type (`schema.ts`, `notification-prefs.ts`, `notificationPath`), its wording in `content/en/notifications.ts` and `email.ts`, and the Payments hint in `account.ts`. Give `tab_ready` its own `lines` key, `notificationLine` case (the `default` says "added you"), and email subject; add it to the fixture in `content/__tests__/notification-email.test.ts`. Verify: unit tests for category, path, line, and email (escaped tab name, no amount) pass.
- [ ] 3.2 Add the recipient helper in `src/lib/` and call `notify` from `setDraftAction` on draft to ready, with recipients from the suggested transfers and failures caught; mark the tab's `tab_ready` rows read on ready to draft. Verify: unit and integration tests cover direct-mode net zero, guest, actor, read on return to draft, and re-notify.
- [ ] 3.3 Add the ready notification to the email list in `src/content/en/privacy.ts` and set its `updated` date. Verify: `/privacy` shows both.
- [ ] 3.4 Update `AGENTS.md` (event page, `ui/draft-tag`, notification triggers, restricted writes). Verify: the sections name the new action and primitive.

## 4. Integration checks

- [ ] 4.1 Run `pnpm lint:ox && pnpm lint:format && pnpm test && pnpm build`, with `POSTGRES_URL` set so integration tests run. Verify: all pass with no skipped integration tests.
