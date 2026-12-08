# Tasks

## 1. Schema

- [x] 1.1 Add nullable `recordedByUserId` (`recorded_by_user_id`, FK `users.id`, `onDelete: "set null"`) to `payments` in `src/db/schema.ts`, run `pnpm db:generate`, and commit the generated `drizzle/0007_*.sql` + `drizzle/meta/*` with it. Verify: the generated SQL is a single `ADD COLUMN` plus the FK constraint, and `pnpm db:migrate` applies cleanly against the dev database.

## 2. Access rules

- [x] 2.1 Create `src/lib/payments-access.ts` with `PaymentAccessContext`, `canRecordPayment`, `canModifyPayment`, `recordableSenders`, and `allowedRecipients` per design D1 (pure; no React, DB, or copy). Verify: `pnpm build` type-checks.
- [x] 2.2 Add `src/lib/__tests__/payments-access.test.ts` covering every spec scenario under "Who can record a payment" and "Who can edit or delete a payment": payer self-record; owner-as-recipient from a linked participant; owner for a guest and for an invited participant; owner rejected between two other linked participants; owner with no linked participant; non-owner rejected for a guest; `from === to` rejected; non-event ids rejected; owner cannot modify a payer-recorded or `NULL`-recorder row; owner edit rejected when the new recipient leaves the owner rules; guest-later-linked flips modify rights. Verify: `pnpm test src/lib/__tests__/payments-access.test.ts` passes.

## 3. Server actions and queries

- [x] 3.1 In `src/lib/actions.ts`, replace `requirePayerParticipant` with `requirePaymentContext` (design D3). Add optional `fromParticipantId` to `PaymentInput` (defaulting to the viewer's linked participant), authorize create/update/delete through `payments-access.ts`, set `recordedByUserId` to the session user on create, and keep `from` immutable on update. Verify: the existing tests in `src/lib/__tests__/payments-actions.integration.test.ts` still pass unchanged.
- [x] 3.2 In `src/lib/queries.ts`, left-join `users` in `getPaymentsForEvent` to return `recordedByName` alongside the row. Verify: `src/lib/__tests__/payments-queries.test.ts` passes, updated if its fixtures need the new field.
- [x] 3.3 Extend `src/lib/__tests__/payments-actions.integration.test.ts` with the following, and assert exact cents on balances via `computeNetBalances`: owner records a payment received from linked B (1234 cents, `recordedByUserId` = owner); owner records for guest G → C; owner rejected for linked B → C; non-owner rejected for a guest; owner edits own guest record 2000 → 1500 cents; owner rejected editing/deleting B's self-recorded payment; claimed-later guest can edit the owner-recorded row. Verify: `POSTGRES_URL=postgresql://tab:tab@localhost:5432/tab pnpm test src/lib/__tests__/payments-actions.integration.test.ts` passes (tests not skipped).

## 4. UI and copy

- [x] 4.1 Add copy: `event.payments.recordedBy` (`"recorded by {name}"`) and a date+recorder / date+note+recorder template in `src/content/en/event.ts`, and `payment.fields.senderLabel` in `src/content/en/payment.ts`. Verify: `pnpm test src/content` passes (client-import guard).
- [x] 4.2 In `src/app/(app)/e/[token]/page.tsx`, build a `PaymentAccessContext` and pass `recordableSenderIds`, `recipientsBySender`, `editablePaymentIds`, and history rows with `recordedByUserId`/`recordedByName` to `PaymentsPanel` (design D6). Verify: `pnpm build` type-checks.
- [x] 4.3 Update `src/components/event/payments-panel.tsx` to gate "Mark as paid" and Edit on the passed access data, pass `initialFromId`, and render the "recorded by" line via `fill` when the recorder isn't the payer. Verify manually: as owner, a guest's settle-up row shows "Mark as paid" and the saved row reads "recorded by {owner}".
- [x] 4.4 Update `src/components/payment/payment-editor.tsx`: add `initialFromId` to `PaymentEditorState`; render "From" as an `input-ink` `<select>` (aria-label `senderLabel`) when there's more than one recordable sender, otherwise read-only; filter "To" by `recipientsBySender`; keep "From" read-only when editing; show the needs-claim panel only when there are no recordable senders; pass `fromParticipantId` to `createPaymentAction`. Verify manually: as owner, picking a linked non-owner sender limits "To" to the owner; picking a guest lists everyone else; as a plain participant, the editor looks unchanged.

## 5. Docs

- [x] 5.1 Update `AGENTS.md`: the `payment/` folder note and the "Restricted writes" access-tier bullet describe the payer rule plus the two owner cases and the recorder-only edit rule. Verify: `grep -n "payer-only" AGENTS.md` returns no stale claim.

## 6. Integration check

- [x] 6.1 Run `pnpm lint:ox && pnpm lint:format && pnpm test && pnpm build`, and the integration suite with `POSTGRES_URL=postgresql://tab:tab@localhost:5432/tab pnpm test`. Verify: all pass, with no integration tests skipped in the local run.
- [x] 6.2 Manual QA in the running app (needs a human or a browser session): with two accounts and one guest, check every row of the access table in design D4 end to end. Verify: list the checks in the PR's Testing Notes.

## Workflow follow-up

- Run `/opsx:archive` after the implementation PR merges to `main`.
