# Tasks

## 1. Regenerate action

- [x] 1.1 In `src/lib/queries.ts`, export `newShareToken()` (`nanoid(16)`) and use it in
  `createEventRecord`. Verify: `pnpm test` passes.
- [x] 1.2 In `src/lib/actions.ts`, add `regenerateShareLinkAction` as in design.md. Verify:
  `pnpm build` passes; behavior is covered by 1.3 and 1.4.
- [x] 1.3 Add `src/lib/__tests__/share-link.integration.test.ts`, seeding its own users and
  scoping every assertion to its own tabs. Cover: owner gets a new 16-character token and the
  redirect to its settings page; old token finds no event and a write through it changes nothing;
  new token loads the same people, receipts, and balances; a linked non-owner, a previous owner,
  and a signed-out caller change nothing; settled and draft tabs are allowed and keep their state;
  `getParticipatingEvents` and `getPendingInvitations` return the new token. Verify:
  `POSTGRES_URL=… pnpm test share-link` passes with no skips.
- [x] 1.4 In `src/lib/__tests__/tab-settled.integration.test.ts`, add regenerate to "restarts on
  every kind of change" (AGENTS.md asks for a clock check per write; no lock case, as it moves no
  money). Verify: `POSTGRES_URL=… pnpm test tab-settled` passes with no skips.

## 2. Settings UI and copy

- [x] 2.1 In `src/content/en/event.ts` (`settings.sharing`), add the confirmation title, its
  detail (the old link stops working for everyone, including messages already sent; people on the
  tab still find it under their tabs), the confirm button, and the success message. Verify:
  `pnpm test content` passes.
- [x] 2.2 Add `src/components/event/share-link-form.tsx` (design.md), and remove the Sharing card
  from `event-settings-form.tsx`. Verify: `pnpm build` passes.
- [x] 2.3 Render `ShareLinkForm` in `event-settings-form.tsx` between the save form and
  `SettleTabForm`, and show the success notice for `?regenerated=1` in
  `src/app/(app)/e/[token]/settings/page.tsx`. Verify in the running app, at
  desktop and 390px widths: Cancel and Escape leave the link alone; confirming shows the new link
  and the notice; the old link shows the not-found page; Save still works.
- [x] 2.4 In `AGENTS.md`, drop "regenerate link is rendered disabled until built" from the
  settings page description, and add `share-link-form` to the `event/` components and
  regenerating to the owner-only writes. Verify: the text matches what shipped.
- [x] 2.5 Hold back replacing while the settings form has unsaved edits: `edited` in
  `event-settings-form.tsx`, `unsaved` in `share-link-form.tsx`, and `regenerateUnsaved` in
  `src/content/en/event.ts` (commit `0a6a3e1`). Verify: at 1280px, with an edit, the confirmation
  shows the warning and no Replace button; with no edit, Replace is shown.

## 3. Integration check

- [x] 3.1 Run `pnpm lint:ox`, `pnpm lint:format`, `pnpm test` (with `POSTGRES_URL` set), and
  `pnpm build`. Verify: all four pass.

## Workflow follow-up

- Archive `mark-tab-settled` before archiving this change (see design.md).
- Close issue #207 when the change merges.
