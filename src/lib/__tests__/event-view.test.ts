import { describe, expect, it } from "vitest";
import { EVENT_VIEWS, parseEventView } from "../event-view";

describe("parseEventView", () => {
  it("accepts each tab", () => {
    for (const view of EVENT_VIEWS) expect(parseEventView(view)).toBe(view);
  });

  it("falls back to Balances when missing or unknown", () => {
    expect(parseEventView(null)).toBe("balances");
    expect(parseEventView("")).toBe("balances");
    expect(parseEventView("other")).toBe("balances");
  });
});
