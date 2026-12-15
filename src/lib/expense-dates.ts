import { isCalendarDay } from "./event-dates";

/**
 * When a receipt's purchase happened, as the merchant's clock said: a
 * `YYYY-MM-DD` day and, only with a day, an `HH:MM` time. No time zone.
 */
export type Occurred = { occurredOn: string | null; occurredTime: string | null };

export type ParsedOccurred = ({ ok: true } & Occurred) | { ok: false; field: "date" | "time" };

/** `HH:MM`, or the `HH:MM:SS` Postgres returns. */
const TIME = /^((?:[01]\d|2[0-3]):[0-5]\d)(?::[0-5]\d)?$/;

/** Validate a purchase date and time. Blank means "not given"; a time needs a date. */
export function parseOccurred(
  date: string | null | undefined,
  time: string | null | undefined,
): ParsedOccurred {
  const occurredOn = date?.trim() || null;
  const timeText = time?.trim() || null;
  if (occurredOn === null ? timeText !== null : !isCalendarDay(occurredOn)) {
    return { ok: false, field: "date" };
  }
  if (timeText === null) return { ok: true, occurredOn, occurredTime: null };
  const match = TIME.exec(timeText);
  if (!match) return { ok: false, field: "time" };
  return { ok: true, occurredOn, occurredTime: match[1] };
}

/**
 * Display a purchase date ("Jul 4, 2026") or date and time ("Jul 4, 2026,
 * 7:42 PM"), or null when undated. Built and formatted in UTC so every viewer
 * sees what was entered.
 */
export function formatOccurred(
  occurredOn: string | null,
  occurredTime: string | null,
): string | null {
  if (!occurredOn) return null;
  const [year, month, day] = occurredOn.split("-").map(Number);
  const [hour, minute] = (occurredTime ?? "00:00").split(":").map(Number);
  return new Intl.DateTimeFormat("en-US", {
    year: "numeric",
    month: "short",
    day: "numeric",
    ...(occurredTime ? { hour: "numeric", minute: "2-digit" } : {}),
    timeZone: "UTC",
  }).format(Date.UTC(year, month - 1, day, hour, minute));
}
