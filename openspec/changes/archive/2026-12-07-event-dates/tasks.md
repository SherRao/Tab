# Tasks

## 1. Schema and migration

- [x] 1.1 Add nullable `startsOn: date("starts_on", { mode: "string" })` and `endsOn: date("ends_on", { mode: "string" })` to `events` in `src/db/schema.ts`, plus a table `check` that `ends_on` is null or (`starts_on` is not null and `ends_on > starts_on`). Run `pnpm db:generate` and commit the generated `drizzle/0007_*.sql` and `drizzle/meta/` snapshot in the same commit. Verify: the SQL adds two nullable `date` columns and the check constraint with no default/backfill, and `pnpm db:migrate` applies cleanly against the local database.

## 2. Date helpers (pure lib)

- [x] 2.1 Create `src/lib/event-dates.ts` with `parseEventDates(start, end)` (empty means not given; `YYYY-MM-DD` only; rejects impossible days like `2026-02-30`; end requires start; end must be after start). Verify: `src/lib/__tests__/event-dates.test.ts` covers blank, single day, valid range, malformed, impossible day, end-without-start, end equal to start, end before start.
- [x] 2.2 Add `formatEventDates({ startsOn, endsOn }, { withYear })` to the same module using `Intl.DateTimeFormat("en-US", { …, timeZone: "UTC" })` and `formatRange`; returns null when undated. Verify: tests cover undated → null, single day, same-month range, cross-month range, cross-year range, and that `2026-07-04` formats as Jul 4 regardless of `process.env.TZ` (normalize thin spaces in assertions).

## 3. Server: create action and queries

- [x] 3.1 Extend `createEventRecord` in `src/lib/queries.ts` with an optional `dates: { startsOn, endsOn }` argument written in the same insert; add `startsOn` / `endsOn` to the explicit select in `getParticipatingEvents`. Verify: `pnpm build` type-checks.
- [x] 3.2 In `createEventAction` (`src/lib/actions.ts`), read `startsOn` / `endsOn` from form data, run `parseEventDates`, redirect to `/create?error=dates` on failure, and pass the parsed dates to `createEventRecord`. Verify: add cases to `src/lib/__tests__/flow.integration.test.ts` (or a new `event-dates.integration.test.ts`) that create an undated event, a single-day event, and a range event via `createEventRecord` and read back the stored strings exactly; run them locally with `POSTGRES_URL=postgresql://tab:tab@localhost:5432/tab pnpm test`.

## 4. Create flow UI and copy

- [x] 4.1 Add copy to `src/content/en/create.ts`: `form.date` (`label`, `hint`, `single`, `range`, `day`, `start`, `end`, `startNeeded`, `endBeforeStart`) and `form.errors.dates`. Verify: `src/content/__tests__/` tests still pass.
- [x] 4.2 In `src/components/create-tab-form.tsx`, add `startsOn` / `endsOn` / `isRange` state, the optional date field under the name suggestions (native `<input type="date" className="input-ink">`, "One day" / "A few days" `chip` buttons with `aria-pressed` styled by a new `.chip[aria-pressed="true"]` rule in `src/app/globals.css`, end input with `min` = start + 1 day), clear `endsOn` when switching to one day, and post `startsOn` / `endsOn` as hidden inputs on step 2. Map `error === "dates"` to `copy.errors.dates`. Verify: manually in `pnpm dev`, the date persists across Continue → Back, and creating with blank, single, and range dates succeeds.
- [x] 4.3 Extend `canContinueToPeople(name, dates)` to reject an invalid range and show `copy.date.endBeforeStart` in an `ErrorNote`; a range with only a start day continues as a single day. Verify: update `src/components/create-tab-form.test.ts` with blank-date, single-day, valid-range, start-only-range, and end-before-start cases.

## 5. Display

- [x] 5.1 Add optional `startsOn` / `endsOn` props to `src/components/event/event-header.tsx` that render `formatEventDates(..., { withYear: true })` as a `label-mono` line under the `<h1>` (with `aria-label` from new `event.header.dates` copy in `src/content/en/event.ts`); pass them from `src/app/(app)/e/[token]/page.tsx`. Verify: manually, a dated tab shows "Jul 4 – 6, 2026" under the name and an undated tab shows no line.
- [x] 5.2 In `src/app/(app)/tabs/page.tsx`, widen `EventList`'s event type with `startsOn` / `endsOn` and show `formatEventDates(..., { withYear: false })`, falling back to the existing `createdAt` format. Verify: manually, `/tabs` shows the range for a dated tab and the created-at day for an undated one.

## 6. Spec sync and final checks

- [x] 6.1 Confirm `openspec/changes/event-dates/specs/` still describes what shipped (update with `/opsx:update` if anything changed). No AGENTS.md update is needed unless a new folder, primitive, or convention was added; if `src/lib/event-dates.ts` is mentioned anywhere it belongs in the `src/lib/` architecture list. Verify: `openspec validate event-dates --strict` passes.
- [x] 6.2 Run `pnpm lint:ox && pnpm lint:format && pnpm test && pnpm build`, plus the integration suite against a local database. Verify: all pass.

## Workflow follow-up

- After the implementation PR merges to `main`, run `/opsx:archive event-dates` to fold the deltas into `openspec/specs/event-creation` and `openspec/specs/events`.
