import { afterEach, describe, expect, it } from "vitest";
import { formatOccurred, parseOccurred } from "../expense-dates";

describe("parseOccurred", () => {
  it.each([
    ["nothing", undefined, undefined, null, null],
    ["nulls", null, null, null, null],
    ["blank strings", "", " ", null, null],
    ["a date alone", "2026-07-04", "", "2026-07-04", null],
    ["a date and time", "2026-07-04", "19:42", "2026-07-04", "19:42"],
    ["Postgres's seconds", "2026-07-04", "19:42:00", "2026-07-04", "19:42"],
    ["midnight", "2026-07-04", "00:00", "2026-07-04", "00:00"],
    ["noon", "2026-07-04", "12:00", "2026-07-04", "12:00"],
  ])("accepts %s", (_label, date, time, occurredOn, occurredTime) => {
    expect(parseOccurred(date, time)).toEqual({ ok: true, occurredOn, occurredTime });
  });

  it.each([
    ["a time without a date", "", "19:42", "date"],
    ["an impossible day", "2026-02-30", "", "date"],
    ["a two-digit year", "0026-07-04", "", "date"],
    ["a non-date", "July 4", "19:42", "date"],
    ["24:00", "2026-07-04", "24:00", "time"],
    ["minute 60", "2026-07-04", "19:60", "time"],
    ["an hour alone", "2026-07-04", "19", "time"],
  ])("rejects %s", (_label, date, time, field) => {
    expect(parseOccurred(date, time)).toEqual({ ok: false, field });
  });
});

describe("formatOccurred", () => {
  const originalTz = process.env.TZ;
  afterEach(() => {
    if (originalTz === undefined) delete process.env.TZ;
    else process.env.TZ = originalTz;
  });

  // Intl puts a narrow no-break space before AM and PM.
  const format = (date: string | null, time: string | null) =>
    formatOccurred(date, time)?.replace(/\s/g, " ") ?? null;

  it.each(["UTC", "Asia/Tokyo", "America/Toronto", "Pacific/Kiritimati"])(
    "shows what was entered when the process runs in %s",
    (tz) => {
      process.env.TZ = tz;
      expect(new Intl.DateTimeFormat().resolvedOptions().timeZone).toBe(tz);
      expect(format("2026-07-04", null)).toBe("Jul 4, 2026");
      expect(format("2026-07-04", "19:42")).toBe("Jul 4, 2026, 7:42 PM");
      expect(format("2026-07-04", "19:42:00")).toBe("Jul 4, 2026, 7:42 PM");
      expect(format("2026-07-04", "00:00")).toBe("Jul 4, 2026, 12:00 AM");
      expect(format("2026-07-04", "12:00")).toBe("Jul 4, 2026, 12:00 PM");
    },
  );

  it("is null when undated", () => {
    expect(format(null, null)).toBeNull();
  });
});
