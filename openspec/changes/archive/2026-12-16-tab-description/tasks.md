# Tasks

## 1. Data and rules

- [x] 1.1 In `src/db/schema.ts`, add nullable `description` to `events`, and generate the migration with `pnpm db:generate`. Verify: the migration only adds the column.
- [x] 1.2 Add `src/lib/event-description.ts` with `parseEventDescription` and `MAX_DESCRIPTION_LEN` (500), and tests in `src/lib/__tests__/event-description.test.ts`. Verify: `pnpm test src/lib/__tests__/event-description.test.ts` passes.
- [x] 1.3 Thread the description through `createEventRecord` and `createEventAction`, and through `updateEventSettingsAction`. Verify: `src/lib/__tests__/event-settings.integration.test.ts` passes with `POSTGRES_URL` set.

## 2. Settings and creation

- [x] 2.1 Add the description field to `src/components/event/event-settings-form.tsx` and pass `description` from `src/app/(app)/e/[token]/settings/page.tsx`. Verify: the field saves with the other settings, and an empty field clears it.
- [x] 2.2 Add the optional field to `src/components/create-tab-form.tsx`, passed as a hidden input on the people step. Verify: a tab created with a description shows it on the tab page.

## 3. Tab page

- [x] 3.1 Render the description in `src/components/event/event-header.tsx` with `whitespace-pre-line`, and hide it when empty. Verify: `src/components/event/__tests__/event-markup.test.ts` passes, including escaping of markup.

## 4. Copy, privacy, and docs

- [x] 4.1 Add the copy to `src/content/en/event.ts` and `src/content/en/create.ts`. Verify: no hardcoded strings in the components.
- [x] 4.2 Add the description to the "Your tabs" line of `src/content/en/privacy.ts` and update its "Last updated" date. Verify: `/privacy` shows it.
- [x] 4.3 Note the column in `AGENTS.md`. Verify: the text matches the code.
