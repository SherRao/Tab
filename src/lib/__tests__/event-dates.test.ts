import { afterEach, describe, expect, it } from "vitest";
import {
  formatEventDates,
  isCalendarDay,
  nextCalendarDay,
  parseEventDates,
} from "@/lib/event-dates";

/** Intl range output uses thin/narrow no-break spaces; compare on plain spaces. */
const plain = (value: string | null) => value?.replace(/[   ]/g, " ") ?? null;

describe("parseEventDates", () => {
  it("treats blank inputs as undated", () => {
    expect(parseEventDates("", "")).toEqual({ ok: true, startsOn: null, endsOn: null });
    expect(parseEventDates("  ", " ")).toEqual({ ok: true, startsOn: null, endsOn: null });
  });

  it("accepts a single day", () => {
    expect(parseEventDates("2026-07-04", "")).toEqual({
      ok: true,
      startsOn: "2026-07-04",
      endsOn: null,
    });
  });

  it("accepts a range whose end is after its start", () => {
    expect(parseEventDates("2026-07-04", "2026-07-06")).toEqual({
      ok: true,
      startsOn: "2026-07-04",
      endsOn: "2026-07-06",
    });
    expect(parseEventDates("2026-12-30", "2027-01-02").ok).toBe(true);
  });

  it("rejects malformed and impossible days", () => {
    expect(parseEventDates("July 4", "").ok).toBe(false);
    expect(parseEventDates("2026-7-4", "").ok).toBe(false);
    expect(parseEventDates("2026-02-30", "").ok).toBe(false);
    expect(parseEventDates("2026-07-04", "2026-13-01").ok).toBe(false);
  });

  it("rejects an end day without a start day", () => {
    expect(parseEventDates("", "2026-07-06").ok).toBe(false);
  });

  it("rejects an end day on or before the start day", () => {
    expect(parseEventDates("2026-07-04", "2026-07-04").ok).toBe(false);
    expect(parseEventDates("2026-07-04", "2026-07-03").ok).toBe(false);
  });
});

describe("isCalendarDay", () => {
  it("accepts leap days only in leap years", () => {
    expect(isCalendarDay("2028-02-29")).toBe(true);
    expect(isCalendarDay("2026-02-29")).toBe(false);
  });
});

describe("nextCalendarDay", () => {
  it("rolls over months and years", () => {
    expect(nextCalendarDay("2026-07-04")).toBe("2026-07-05");
    expect(nextCalendarDay("2026-02-28")).toBe("2026-03-01");
    expect(nextCalendarDay("2026-12-31")).toBe("2027-01-01");
  });
});

describe("formatEventDates", () => {
  const originalTz = process.env.TZ;
  afterEach(() => {
    process.env.TZ = originalTz;
  });

  it("returns null when undated", () => {
    expect(formatEventDates({ startsOn: null, endsOn: null }, { withYear: true })).toBeNull();
  });

  it("formats a single day", () => {
    expect(formatEventDates({ startsOn: "2026-07-04", endsOn: null }, { withYear: true })).toBe(
      "Jul 4, 2026",
    );
    expect(formatEventDates({ startsOn: "2026-07-04", endsOn: null }, { withYear: false })).toBe(
      "Jul 4",
    );
  });

  it("collapses a same-month range", () => {
    expect(
      plain(formatEventDates({ startsOn: "2026-07-04", endsOn: "2026-07-06" }, { withYear: true })),
    ).toBe("Jul 4 – 6, 2026");
  });

  it("shows both months for a cross-month range", () => {
    expect(
      plain(formatEventDates({ startsOn: "2026-07-30", endsOn: "2026-08-02" }, { withYear: true })),
    ).toBe("Jul 30 – Aug 2, 2026");
  });

  it("shows both years for a cross-year range", () => {
    expect(
      plain(formatEventDates({ startsOn: "2026-12-30", endsOn: "2027-01-02" }, { withYear: true })),
    ).toBe("Dec 30, 2026 – Jan 2, 2027");
  });

  it("keeps the calendar day regardless of the process time zone", () => {
    for (const tz of ["America/Los_Angeles", "Pacific/Kiritimati", "UTC"]) {
      process.env.TZ = tz;
      expect(formatEventDates({ startsOn: "2026-07-04", endsOn: null }, { withYear: true })).toBe(
        "Jul 4, 2026",
      );
    }
  });
});
