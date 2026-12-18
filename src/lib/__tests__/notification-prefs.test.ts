import { describe, expect, it } from "vitest";
import { NOTIFICATION_CATEGORIES, NOTIFICATION_TYPES } from "@/db/schema";
import { categoryOf, DEFAULT_PREFERENCES, resolvePreferences } from "../notification-prefs";

describe("categoryOf", () => {
  it("maps every type to a category", () => {
    for (const type of NOTIFICATION_TYPES) {
      expect(NOTIFICATION_CATEGORIES).toContain(categoryOf(type));
    }
  });

  it("puts approved and denied claims in one category", () => {
    expect(categoryOf("claim_approved")).toBe("claim_answers");
    expect(categoryOf("claim_denied")).toBe("claim_answers");
    expect(categoryOf("claim_requested")).toBe("claim_requests");
  });

  it("puts releases in the Tab updates category", () => {
    expect(categoryOf("release")).toBe("releases");
  });
});

describe("resolvePreferences", () => {
  it("turns everything on when nothing is saved, except release email", () => {
    const prefs = resolvePreferences([]);
    expect(prefs).toEqual(DEFAULT_PREFERENCES);
    expect(prefs.releases).toEqual({ inApp: true, email: false });
    for (const category of NOTIFICATION_CATEGORIES) {
      if (category === "releases") continue;
      expect(prefs[category]).toEqual({ inApp: true, email: true });
    }
  });

  it("keeps saved values and defaults the rest", () => {
    const prefs = resolvePreferences([
      { category: "payments", inApp: true, email: false },
      { category: "claim_answers", inApp: false, email: false },
    ]);
    expect(prefs).toEqual({
      added: { inApp: true, email: true },
      claim_requests: { inApp: true, email: true },
      claim_answers: { inApp: false, email: false },
      payments: { inApp: true, email: false },
      releases: { inApp: true, email: false },
    });
  });

  it("ignores an unknown category and never changes the defaults", () => {
    const prefs = resolvePreferences([{ category: "receipts", inApp: false, email: false }]);
    expect(prefs).toEqual(DEFAULT_PREFERENCES);
    prefs.added.inApp = false;
    expect(DEFAULT_PREFERENCES.added.inApp).toBe(true);
  });
});
