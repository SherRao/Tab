# Tasks

## 1. Schema and migration

- [x] 1.1 Change `events.ownerId` in `src/db/schema.ts` from `onDelete: "set null"` to `onDelete: "restrict"`, run `pnpm db:generate`, and verify the new file in `drizzle/` drops and re-adds `events_owner_id_users_id_fk` with `ON DELETE restrict` and nothing else.
- [x] 1.2 Commit the schema edit and the generated SQL together, and verify `pnpm db:migrate` applies them to an empty database.

## 2. Deletion logic

- [x] 2.1 Add `deleteAccount(userId)` to `src/lib/account.ts` that returns `owns_tabs` (with the owned tabs) when `getOwnedEvents` is non-empty, and otherwise runs the four transaction steps from design.md, in order. Verify with an integration test in `src/lib/__tests__/` that every step's effect is visible after commit.
- [ ] 2.2 Map `23503` with constraint `events_owner_id_users_id_fk` to `owns_tabs` and re-throw every other error. Verify an integration test that inserts an owned tab during the delete (via a second connection or a stubbed read) gets the owns-tabs result, and that a different FK error still throws.
- [x] 2.3 Add `deleteAccountAction` to `src/lib/account-actions.ts` that takes no user id from the form, requires a session, checks the typed username after lowercasing, clears the `tab_session` cookie, and redirects. Verify with an integration test that a mismatched username changes nothing and a matching one deletes only the session user's row.
- [x] 2.4 Add the `username_mismatch` account error code to the account error type and its copy to `src/content/en/account.ts`, and route it as `/account?error=<code>`. Verify with the content test that the code has copy and the action redirects with it.

## 3. Tab effects and balances

- [x] 3.1 Add an integration test in `src/lib/__tests__/` for a tab with a 1000-cent equal receipt between a linked account and a guest: assert the exact net balances (500 and -500 cents) before and after the deletion, and that the participant is now a guest named with the display name. Verify the test passes locally against `tab_test`.
- [x] 3.2 Add integration tests for a pending invitation by account id and by email: each becomes a guest after deletion, and a new signup with that email doesn't see it. Verify the tests pass.
- [x] 3.3 Add integration tests for payments: a payment recorded by the deleted account keeps its amount, has a null recorder, is editable by its linked payer, and is rejected for every other viewer. Verify with exact cents.
- [x] 3.4 Add an entry to `src/lib/__tests__/tab-settled.integration.test.ts` asserting deletion succeeds on a settled tab and leaves `lastActivityAt` unchanged. Verify the test passes.

## 4. Account page UI

- [ ] 4.1 Turn the disabled "Delete account" control in `src/components/account/data-card.tsx` into a button that opens a new `"use client"` `src/components/account/delete-account-dialog.tsx` built on `ui/modal`, with the owned-tab list and the username field from `ui/field`. Verify in the running app that the dialog lists owned tabs with links to their settings and that a non-owner can complete the flow.
- [x] 4.2 Update the comment in `data-card.tsx` that says nothing on the page can delete an account. Verify the comment no longer claims that.
- [x] 4.3 Add all dialog and owned-tab copy to `src/content/en/account.ts`, with no copy in the component. Verify with `pnpm test` that no new string literal appears in the component.

## 5. Copy and docs

- [ ] 5.1 Update `src/content/en/privacy.ts` with the deletion paragraph from the privacy-policy spec. Verify `/privacy` renders it in the running app.
- [x] 5.2 Update AGENTS.md: the `ownerId` restriction under Access tiers, and the exception that account deletion does not call `touchEvent`. Verify the AGENTS.md text matches the implementation in `deleteAccount`.
- [x] 5.3 Update the `/privacy` and account-settings text in AGENTS.md's architecture notes if they name the disabled delete control. Verify no line still says deletion is planned.

## 6. Integration checks

- [x] 6.1 Run `pnpm lint:ox`, `pnpm lint:format`, and `pnpm test`, then `pnpm build`. Verify all four pass.
- [x] 6.2 Run the integration tests against a local database with `POSTGRES_URL=postgresql://tab:tab@localhost:5432/tab pnpm test`. Verify the new tests ran, not skipped, and note the result in the PR's Testing Notes.
- [ ] 6.3 Check the flow by hand in the running app: owned tab blocks deletion, a non-owner deletes, the email signs up again as a new account. Verify and list the checks in the PR's Testing Notes.

## Workflow follow-up

- Archive the change after the PR merges (`/opsx:archive`), so its delta specs sync into `openspec/specs/`.
- Close issue #199 when the change merges.
