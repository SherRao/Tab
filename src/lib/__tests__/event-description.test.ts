import { describe, expect, it } from "vitest";
import { MAX_DESCRIPTION_LEN, parseEventDescription } from "../event-description";

describe("parseEventDescription", () => {
  it("treats blank input as no description", () => {
    expect(parseEventDescription("")).toEqual({ ok: true, description: null });
    expect(parseEventDescription(" \n\t ")).toEqual({ ok: true, description: null });
  });

  it("trims the edges and keeps line breaks", () => {
    expect(parseEventDescription("  Lisbon, 4 nights\n\nAirbnb only  ")).toEqual({
      ok: true,
      description: "Lisbon, 4 nights\n\nAirbnb only",
    });
  });

  it("turns CRLF and lone CR line endings into LF", () => {
    expect(parseEventDescription("one\r\ntwo\rthree")).toEqual({
      ok: true,
      description: "one\ntwo\nthree",
    });
  });

  it("accepts exactly the maximum length and refuses one more", () => {
    const max = "a".repeat(MAX_DESCRIPTION_LEN);
    expect(parseEventDescription(max)).toEqual({ ok: true, description: max });
    expect(parseEventDescription(`${max}a`)).toEqual({ ok: false });
  });

  it("measures length after line endings are normalized", () => {
    // 499 characters plus one line break: 500 once the break is one character.
    const text = `${"a".repeat(249)}\n${"b".repeat(250)}`;
    expect(text.length).toBe(500);
    expect(parseEventDescription(text.replace(/\n/g, "\r\n"))).toEqual({
      ok: true,
      description: text,
    });
  });
});
