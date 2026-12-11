import { describe, expect, it } from "vitest";
import { currentTimeZone, formatTimestampDay, SERVER_TIME_ZONE } from "@/lib/timestamps";

describe("formatTimestampDay", () => {
  it("formats the day in en-US regardless of the runtime locale", () => {
    expect(formatTimestampDay(new Date("2026-12-10T12:00:00Z"), "UTC")).toBe("Dec 10, 2026");
  });

  it("puts a moment just before midnight UTC on the day of its time zone", () => {
    const lateUtc = new Date("2026-12-09T23:30:00Z");
    expect(formatTimestampDay(lateUtc, SERVER_TIME_ZONE)).toBe("Dec 9, 2026");
    expect(formatTimestampDay(lateUtc, "Pacific/Kiritimati")).toBe("Dec 10, 2026");
    expect(formatTimestampDay(lateUtc, "America/Los_Angeles")).toBe("Dec 9, 2026");
  });

  it("puts a moment just after midnight UTC on the previous day west of UTC", () => {
    const earlyUtc = new Date("2026-12-10T00:15:00Z");
    expect(formatTimestampDay(earlyUtc, "UTC")).toBe("Dec 10, 2026");
    expect(formatTimestampDay(earlyUtc, "America/Los_Angeles")).toBe("Dec 9, 2026");
  });

  it("crosses a year boundary with the time zone", () => {
    const newYearUtc = new Date("2026-12-31T22:00:00Z");
    expect(formatTimestampDay(newYearUtc, "UTC")).toBe("Dec 31, 2026");
    expect(formatTimestampDay(newYearUtc, "Pacific/Kiritimati")).toBe("Jan 1, 2027");
  });
});

describe("currentTimeZone", () => {
  it("returns a zone formatTimestampDay accepts", () => {
    expect(() => formatTimestampDay(new Date(0), currentTimeZone())).not.toThrow();
  });
});
