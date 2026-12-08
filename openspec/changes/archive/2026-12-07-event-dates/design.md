# Design

## Context

Events today have `name`, `shareToken`, `ownerId`, and `createdAt`
(`src/db/schema.ts`). `/create` renders `CreateTabForm`
(`src/components/create-tab-form.tsx`), a two-step client form: step 1 is the
name (with suggestion chips using the `chip` class), step 2 is people. Only
one step is mounted at a time, so step 2 re-submits the name through a hidden
input. `createEventAction` (`src/lib/actions.ts`) validates and calls
`createEventRecord` (`src/lib/queries.ts`); failures redirect to
`/create?error=<code>`, which the form maps to `create.form.errors`.

The event page passes header data into `EventHeader`
(`src/components/event/event-header.tsx`). `/tabs` renders an inline
`EventList` that shows `createdAt` as "Jun 20" via `toLocaleDateString`.

## Goals / Non-Goals

**Goals:** an optional single day or range captured on step 1, stored as
calendar dates, validated on the server, shown on the event page and in
`/tabs`.

**Non-goals:** editing dates after creation, times or time zones, sorting or
filtering by date (see proposal).

## Decisions

### Two nullable `date` columns, not a range type or a JSON blob

`events.starts_on date` and `events.ends_on date`, both nullable, declared
with drizzle's `date(..., { mode: "string" })` so values move through the app
as `"YYYY-MM-DD"` strings.

- Single day: `starts_on` set, `ends_on` null. Range: both set, end > start.
  Undated: both null.
- A Postgres `CHECK (ends_on IS NULL OR (starts_on IS NOT NULL AND ends_on > starts_on))`
  backs up the server validation.
- String mode avoids `Date` objects, which carry a time and shift a day when
  rendered in a time zone west of UTC. Postgres `daterange` would work but
  drizzle has no first-class support, and two columns are easier to read and
  to sort on later.
- Storing `ends_on = starts_on` for a single day was rejected: it gives two
  encodings for the same thing.

**Migration:** edit the schema, run `pnpm db:generate`, commit the generated
`drizzle/0007_*.sql` with it. Columns are nullable with no default, so the
migration is additive and existing rows become undated. Rollback is dropping
the two columns.

### Pure helper module `src/lib/event-dates.ts`

No React and no copy, so it's unit-testable and shared by client and server:

- `parseEventDates(start: string, end: string)` →
  `{ ok: true, startsOn: string | null, endsOn: string | null } | { ok: false }`.
  Empty strings mean "not given". Checks `YYYY-MM-DD` form and that the date
  round-trips through `Date.UTC` (rejects `2026-02-30`), end requires start,
  end > start (string comparison is correct for ISO dates).
- `formatEventDates({ startsOn, endsOn }, { withYear })` → string or null.
  Uses `Intl.DateTimeFormat("en-US", { month: "short", day: "numeric",
  year?, timeZone: "UTC" })` and `formatRange` for ranges, which collapses
  shared parts ("Jul 4 – 6, 2026", "Dec 30, 2026 – Jan 2, 2027"). Dates are
  built at UTC midnight and formatted in UTC, so the calendar day never
  shifts. This matches how `formatCents` hard-codes `en-US` and isn't copy.

`src/lib/format.ts` is documented as the money formatters, so the date
helper lives with its parser instead.

### Form: optional field on step 1, kept in form state

Below the name input and suggestion chips, step 1 gets a "When was it?"
label with an "optional" hint, a native `<input type="date">` for the start
day, and two `chip` buttons ("One day" / "A few days", `aria-pressed`) that
toggle range mode. In range mode a second date input appears for the end
day, with `min` set to the day after the start.

- `.chip` is unlayered CSS, so Tailwind utilities can't restyle it. The
  selected state is a new `.chip[aria-pressed="true"]` rule in `globals.css`
  (accent border, tinted background), reusable by any toggle chip.
- `min` makes the browser block Continue with its own bubble. The end input's
  `onInvalid` cancels that bubble and shows the inline message instead, so
  the picker still greys out invalid days.

- State `startsOn`, `endsOn`, `isRange` lives in `CreateTabForm` next to
  `name`, so "Back" restores it. Switching to one day clears `endsOn`.
- `canContinueToPeople(name, dates)` also runs `parseEventDates`; an invalid
  range blocks Continue and shows an inline `ErrorNote`: "The end date has to
  be after the start date", or "Pick a start date too" when only the end is
  set. A range with only a start day is treated as a single day rather than
  an error, so a half-filled range never blocks.
- Step 2 posts `startsOn` / `endsOn` hidden inputs beside the existing hidden
  `name`.
- Native date inputs give an accessible, mobile-friendly picker with no new
  dependency. `input-ink` styles them like the name field.

No new step is added: the field is optional, and a third step for something
most users skip would slow the common path.

### Server

`createEventAction` reads `startsOn` / `endsOn` from the form data, runs
`parseEventDates`, and on failure redirects to `/create?error=dates`.
`createEventRecord(name, entries, ownerId, dates?)` takes an optional
`{ startsOn, endsOn }` and writes it in the same insert. The create form maps
`error === "dates"` to `create.form.errors.dates`.

### Display

- `EventHeader` gets optional `startsOn` / `endsOn` props and renders
  `formatEventDates(..., { withYear: true })` as a `label-mono` line under the
  `<h1>` when non-null. `e/[token]/page.tsx` passes `event.startsOn` /
  `event.endsOn` (`getEventByToken` selects whole rows, so no query change).
- `/tabs`: `getParticipatingEvents` adds `startsOn` / `endsOn` to its
  explicit select (`getOwnedEvents` already selects all columns). `EventList`
  shows `formatEventDates(..., { withYear: false }) ?? <existing createdAt
  format>`, keeping the row's current "Jun 20" style.

### Copy

- `src/content/en/create.ts` → `form.date`: `label`, `hint`, `single`,
  `range`, `day`, `start`, `end`, `startNeeded`, `endBeforeStart`;
  `form.errors.dates`.
- No new copy in `event.ts`: the date line is a formatted value, not text.
  An `aria-label` for it ("Event dates") goes under `event.header.dates`.

## Access

Unchanged. Dates are written only inside `createEventAction`, which already
requires a session. They are readable by anyone with the share token, the
same as the event name.

## Risks / Trade-offs

- **`Intl.formatRange` output** uses a thin space and en dash; tests should
  assert on the formatter's output for known inputs rather than hand-typed
  strings, or normalize whitespace.
- **Native date input styling** varies by browser (Safari shows its own
  widget). Acceptable for an optional field; revisit if it looks off in the
  paper theme.
- **No editing** means a wrong date is permanent until an edit-details
  change lands. Low cost since the field is cosmetic.
