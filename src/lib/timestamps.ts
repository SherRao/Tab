/**
 * The time zone a server render formats timestamps in. Every page that
 * formats a timestamp on the server uses it, so the client's first render
 * can match the server's markup exactly before refining to the viewer's zone.
 */
export const SERVER_TIME_ZONE = "UTC";

/**
 * The calendar day a moment falls on in `timeZone` ("Dec 10, 2026"). The
 * locale is fixed to `en-US`, like `formatCents`, so the same inputs give the
 * same text on the server and in every browser.
 */
export function formatTimestampDay(date: Date, timeZone: string): string {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone,
  }).format(date);
}

/** The runtime's own IANA time zone, or `SERVER_TIME_ZONE` when it reports none. */
export function currentTimeZone(): string {
  return Intl.DateTimeFormat().resolvedOptions().timeZone || SERVER_TIME_ZONE;
}
