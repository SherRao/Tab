# Tasks

## 1. Server action and eligibility

- [x] 1.1 Add `transferOwnershipAction` in `src/lib/actions.ts`: require a session, redirect non-owners with `only_owner_can_change_settings`, load the chosen participant scoped to the event, and reject a participant with no `userId` or whose `userId` is the current owner. Verify: integration test in `src/lib/__tests__/` covers owner success, non-owner refusal, guest and invited refusal, self-transfer no-op, and signed-out redirect.
- [x] 1.2 Add the new error code (`owner_transfer_needs_account`) to `src/lib/event-errors.ts` and its copy to `src/content/en/event.ts`. Verify: `pnpm test` passes, including the content tests that check error codes map to copy.
- [x] 1.3 Put the eligibility rule (linked, not the current owner) in a pure helper under `src/lib/` and unit test it in `src/lib/__tests__/`. Verify: the test asserts guest, invited, linked, and current-owner cases.

## 2. Settings page UI

- [x] 2.1 Pass the eligible participants and current owner from `src/app/(app)/e/[token]/settings/page.tsx` into `event-settings-form.tsx`. Verify: `pnpm dev:next`, open settings as the owner, and the page renders without errors.
- [x] 2.2 Replace the disabled Owner `<select>` in `src/components/event/event-settings-form.tsx` with a select of eligible participants and a confirm button posting to `transferOwnershipAction`, as a separate form from the save form. Verify: manual check that saving the form leaves the owner unchanged and the transfer control changes the owner.
- [x] 2.3 Move "Owner" out of the disabled planned rows and keep "mark as settled" and regenerate disabled. Verify: the spec's "Planned settings appear disabled" scenarios hold in the running app.
- [x] 2.4 Add the confirm copy and the no-candidates explanation to `src/content/en/event.ts` (`sharing` section), not in the component. Verify: `pnpm lint:ox` and `pnpm build` pass, and no string literal is added to the component.

## 3. Access checks after transfer

- [x] 3.1 Confirm the previous owner still passes `canEditEvent` through their linked participant and fails the owner-only checks for settings, delete, and claim approval. Verify: integration test in `src/lib/__tests__/` asserts both on the same event after a transfer.
- [x] 3.2 Confirm `/tabs` lists the tab under the new owner and under the previous owner's participant list. Verify: integration test on `getTabSummaries` or the owned-tabs query for both accounts.

## 4. Final checks

- [x] 4.1 Run the full definition of done. Verify: `pnpm lint:ox && pnpm lint:format && pnpm test && pnpm build` all pass, and integration tests were run against a local database (`POSTGRES_URL=postgresql://tab:tab@localhost:5432/tab pnpm test`).

## Workflow follow-up

- Close issue #198 when the implementation PR merges.
- Archive the change with `/opsx:archive` after the implementation PR merges, so its delta specs sync into `openspec/specs/events` and `openspec/specs/event-settings`.
