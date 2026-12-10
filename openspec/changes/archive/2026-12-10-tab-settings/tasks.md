# Tasks

## 1. Shared date picker

- [x] 1.1 Move the date copy from `create.form.date` (`src/content/en/create.ts`) to `common.eventDate` (`src/content/en/common.ts`). Verify: `grep -rn "form.date" src` finds no remaining reference and `pnpm test src/content` passes.
- [x] 1.2 Extract the date fieldset from `src/components/create-tab-form.tsx` into `src/components/event/event-date-fields.tsx` (`EventDateFields`: `value`, `onChange`, `showError`). Move `DateDraft`, `submittedDates`, and `dateDraftError` there and update `src/components/create-tab-form.test.ts` to import them from the new file. Verify: `pnpm test src/components` passes, and on `/create` the one-day / range chips, the end-date `min`, and the inline date errors behave as before.

## 2. Settings action

- [x] 2.1 Add `updateEventSettingsAction(formData)` to `src/lib/actions.ts` as described in design.md: `requireSession(`/e/${token}/settings`)`; the owner check redirects to `eventErrorPath(token, "settings", "only_owner_can_change_settings")`; a trimmed name of 1–`MAX_NAME_LEN` characters, else `?error=name`; `parseEventDates`, else `?error=dates`; a single update of name, dates, and `simplifyDebts` (checkbox present = on); revalidate `/e/${token}`, `/e/${token}/settings`, and `/tabs`; redirect to `/e/${token}`. Read no other form fields. Verify: `pnpm build` type-checks.
- [x] 2.2 Remove `setSimplifyDebtsAction` from `src/lib/actions.ts`, and replace `src/lib/__tests__/simplify-debts-setting.integration.test.ts` with `src/lib/__tests__/event-settings.integration.test.ts`. Cover: the owner renames, redates (single day, range, cleared), and toggles simplify; a non-owner is redirected and nothing changes; a blank or too-long name and an end-before-start range redirect with the right code and nothing changes; forged `ownerId`/`token`/`currency`/`settled` fields leave the owner and token unchanged. Verify: `POSTGRES_URL=postgresql://tab:tab@localhost:5432/tab pnpm test src/lib/__tests__/event-settings.integration.test.ts` passes, run against a local database.

## 3. Settings page

- [x] 3.1 Add `event.settings` copy to `src/content/en/event.ts`: heading, back link, group headings (details, settle-up, sharing, danger zone), field labels and descriptions for name, simplify, currency (with the option label), settled, share link + regenerate, and owner; save/cancel (reuse `common` where it exists); and `errors.name` / `errors.dates`. Move delete copy from `event.actions` to `event.settings.danger`, and remove the `turnOn`/`turnOff`/`saving` keys from `event.payments.mode`. Verify: `pnpm test src/content` passes.
- [x] 3.2 Build `src/components/event/event-settings-form.tsx` (client): a native `<form action={updateEventSettingsAction}>` with the name input, `EventDateFields`, hidden `startsOn`/`endsOn` from `submittedDates`, a `simplifyDebts` checkbox, and the disabled planned controls placed in their groups (`disabled`, no `name`): currency select, settled checkbox, share link with a Regenerate button, and owner select. Add a `SubmitButton` save and a cancel link back to `/e/[token]`. Show the date error as soon as the dates are invalid (not only on submit; Save is far below the date fields) and disable Save until they're valid. Use design-system classes (`input-ink`, `btn-ink`, `btn-ghost`, `label-mono`, `SectionCard`). Verify: `pnpm build` passes.
- [x] 3.3 Add `src/app/(app)/e/[token]/settings/page.tsx`: load the event (`notFound()` if unknown), `requireSession(`/e/${token}/settings`)`, redirect a non-owner with the settings error, resolve `?error=` against `event.settings.errors`, and render `AppFrame` + back link + heading + `EventSettingsForm` (current name, dates, simplify, owner display name) + a danger-zone `SectionCard` with `DeleteTabButton` outside the form. Verify by hand in `pnpm dev`: as the owner, the page shows current values; saving a new name and date lands on the event page and `/tabs` with the new values; a blank name and a backwards range show the errors; signed out, you're sent to sign in and back; as another user, you land on the event page with the error; the disabled controls can't be changed.

## 4. Event page

- [x] 4.1 Add an `isOwner` prop to `src/components/event/event-header.tsx` that renders a `btn-ghost` "Settings" link to `/e/[token]/settings` left of "+ Add expense", with header copy in `event.header.settings`. Pass it from `src/app/(app)/e/[token]/page.tsx`. Verify by hand: the owner sees Settings; a non-owner and a signed-out viewer don't.
- [x] 4.2 Replace `src/components/event/settle-mode-toggle.tsx` with `settle-mode-status.tsx` (`SettleModeStatus`, status only, no form or `isOwner`) and use it in the event page's `modeControl`. Verify by hand: settle-up shows on/off for everyone, including the owner, with no button.
- [x] 4.3 Remove the owner-only "Actions" `SectionCard` and the `DeleteTabButton` import from `src/app/(app)/e/[token]/page.tsx`. Verify by hand: no delete control on the event page, and deleting from settings still lands on `/tabs`; `src/lib/__tests__/delete-event.integration.test.ts` still passes against a local database.

## 5. Docs and checks

- [x] 5.1 Update `AGENTS.md`: add `/e/[token]/settings` to the route list, `event-settings-form`, `event-date-fields`, and `settle-mode-status` to the `event/` folder list, `updateEventSettingsAction` (owner-only, restricted-write tier) under access tiers, and note that the date picker is shared. Verify: every file or route it names exists.
- [x] 5.2 Run `pnpm lint:ox && pnpm lint:format && pnpm test && pnpm build`, plus the full suite with `POSTGRES_URL=postgresql://tab:tab@localhost:5432/tab pnpm test`. Verify: all pass; record the integration run in the PR's Testing Notes.

## Workflow follow-up

- After the implementation PR merges, archive the change with `/opsx:archive`.
- Follow-up changes, one each: currency, mark as settled, regenerate share link, transfer ownership.
