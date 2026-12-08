/**
 * Optional calendar dates for an event, as `YYYY-MM-DD` strings with no time
 * or time zone. A single day has only `startsOn`; a range has both, with
 * `endsOn` after `startsOn`.
 */
export type EventDates = { startsOn: string | null; endsOn: string | null };

export type ParsedEventDates = ({ ok: true } & EventDates) | { ok: false };

const ISO_DAY = /^(\d{4})-(\d{2})-(\d{2})$/;

/** True when `value` is a real calendar day in `YYYY-MM-DD` form. */
export function isCalendarDay(value: string): boolean {
  const match = ISO_DAY.exec(value);
  if (!match) return false;
  const [year, month, day] = match.slice(1).map(Number);
  const date = new Date(Date.UTC(year, month - 1, day));
  return (
    date.getUTCFullYear() === year && date.getUTCMonth() === month - 1 && date.getUTCDate() === day
  );
}

/**
 * Validate submitted start/end days. Empty strings mean "not given". An end
 * day needs a start day and must fall after it; ISO strings compare in
 * calendar order.
 */
export function parseEventDates(start: string, end: string): ParsedEventDates {
  const startsOn = start.trim() || null;
  const endsOn = end.trim() || null;
  if (startsOn !== null && !isCalendarDay(startsOn)) return { ok: false };
  if (endsOn !== null) {
    if (startsOn === null || !isCalendarDay(endsOn) || endsOn <= startsOn) return { ok: false };
  }
  return { ok: true, startsOn, endsOn };
}

/** The day after `day` (`YYYY-MM-DD`), for a range's earliest allowed end. */
export function nextCalendarDay(day: string): string {
  const next = toUtcDate(day);
  next.setUTCDate(next.getUTCDate() + 1);
  return next.toISOString().slice(0, 10);
}

function toUtcDate(day: string): Date {
  const [year, month, date] = day.split("-").map(Number);
  return new Date(Date.UTC(year, month - 1, date));
}

/**
 * Display an event's date or range ("Jul 4, 2026", "Jul 4 – 6, 2026"), or
 * null when undated. Dates are built and formatted in UTC so the calendar day
 * never shifts with the viewer's time zone.
 */
export function formatEventDates(
  { startsOn, endsOn }: EventDates,
  { withYear }: { withYear: boolean },
): string | null {
  if (!startsOn) return null;
  const formatter = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    ...(withYear ? { year: "numeric" } : {}),
    timeZone: "UTC",
  });
  const start = toUtcDate(startsOn);
  return endsOn ? formatter.formatRange(start, toUtcDate(endsOn)) : formatter.format(start);
}
