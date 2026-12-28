# Tasks

## 1. Data and rules

- [x] 1.1 Add `src/lib/payment-handle-rules.ts` (services, parsing, card check) with `src/lib/__tests__/payment-handle-rules.test.ts`. Verify: tests cover each service's accepted and rejected forms and the card case.
- [x] 1.2 Add `payment_handles` to `src/db/schema.ts` and run `pnpm db:generate`; commit the SQL in `drizzle/`. Verify: `pnpm db:migrate` applies it to a fresh database.

## 2. Account page

- [x] 2.1 Add save, list, and remove functions (`src/lib/account.ts`, `queries.ts`, `account-actions.ts`) with an integration test. Verify: it passes against PostgreSQL, including replace, remove, and another user's handles left untouched.
- [x] 2.2 Add `components/account/payment-handles-form.tsx`, wire it into `preferences-card.tsx` and `account/page.tsx`, with copy and error messages in `content/en/account.ts`. Verify: in the running app, save, replace, reject, and remove each behave as specified.

## 3. Settle-up

- [x] 3.1 Add `payableRecipientIds` to `src/lib/viewer-transfers.ts` and its tests; add the handles query to `queries.ts`. Verify: tests cover no viewer participant, draft, and only outgoing recipients.
- [x] 3.2 Add `ui/copy-button.tsx` (reused by `copy-link-button.tsx`) and `event/payment-handles.tsx`; wire `page.tsx`, `your-move.tsx`, and `payments-panel.tsx`, with copy in `content/en/event.ts`. Verify: in the running app, the payer sees handles in both lists; the recipient, a third party, and an anonymous viewer do not, including in the page source.

## 4. Disclosure and docs

- [x] 4.1 Update `content/en/privacy.ts` (items and date). Verify: `/privacy` states what is kept, who sees it, and how to remove it.
- [x] 4.2 Update `AGENTS.md` (table, lib file, account actions, components, `ui/copy-button`, visibility rule, disabled-controls list). Verify: every new file is described.

## 5. Checks

- [x] 5.1 Run `POSTGRES_URL=… pnpm test` then `pnpm lint:ox && pnpm lint:format && pnpm test && pnpm build`. Verify: all pass.
