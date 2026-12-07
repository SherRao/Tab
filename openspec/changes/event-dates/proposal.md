# Proposal

## Why

A tab only records its name and when it was created, so a list of tabs can't
tell "Lake weekend (Jul 4 – 6)" from "Lake weekend (last year)". The creation
date is a poor stand-in: people often open a tab days before or after the
trip. Letting the creator say when the event happened makes tabs easier to
find and gives receipts some context.

## What Changes

- The create flow gains an optional "When was it?" field on step 1, below the
  name. The user can pick a single day (a day trip, a dinner) or switch to a
  date range (a multi-day trip), or leave it blank. Skipping it is the
  default; the flow stays two steps.
- Events store an optional start date and an optional end date (calendar
  dates, no time or time zone). A single day has only a start date; a range
  has both, with the end after the start.
- The server validates the dates: malformed dates, an end date without a
  start date, or an end date on or before the start date send the user back
  to `/create` with an inline error.
- The event page header shows the date or range under the tab name when one
  is set.
- The `/tabs` list shows the event date (or range) when set, and falls back
  to the created-at date otherwise.

## Non-goals

- Editing or clearing the date after the tab is created. That needs a place
  to edit event details, which doesn't exist yet; it can follow as its own
  change.
- Times of day, time zones, or multiple separate date ranges.
- Sorting, grouping, or filtering tabs by event date.
- Restricting dates to the past. A tab opened before a trip can carry the
  trip's upcoming dates.
- Defaulting expense dates from the event date (expenses have no date field).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `event-creation`: the name step gains an optional single-day or date-range
  field, and server validation of it.
- `events`: events carry optional dates, shown on the event page and in the
  tabs list.

## Impact

- **Schema**: two nullable `date` columns on `events` (`starts_on`,
  `ends_on`) and a generated drizzle migration. Existing events get nulls; no
  backfill.
- **Code**: `src/db/schema.ts`, `src/lib/actions.ts` (`createEventAction`),
  `src/lib/queries.ts` (`createEventRecord`, tab list queries), a new pure
  helper `src/lib/event-dates.ts`, `src/components/create-tab-form.tsx`,
  `src/components/event/event-header.tsx`, `src/app/(app)/tabs/page.tsx`,
  `src/app/(app)/e/[token]/page.tsx`.
- **Copy**: `src/content/en/create.ts`, `src/content/en/event.ts`.
- **Access**: unchanged. Dates are set by the same signed-in creator who
  creates the event, and are visible to anyone with the link, like the name.
- **Dependencies**: none; uses native `<input type="date">` and
  `Intl.DateTimeFormat`.
