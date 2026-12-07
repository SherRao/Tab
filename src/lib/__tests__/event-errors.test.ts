import { describe, expect, it } from "vitest";
import { eventErrorPath, resolveEventError } from "@/lib/event-errors";
import { event } from "@/content/en/event";

describe("resolveEventError", () => {
  it("maps add, claim and delete codes to their display text", () => {
    expect(resolveEventError("account_already_in_event")).toBe(event.errors.accountAlreadyInEvent);
    expect(resolveEventError(undefined, "cannot_claim")).toBe(event.errors.cannotClaim);
    expect(resolveEventError(undefined, undefined, "only_owner")).toBe(
      "Only the event owner can delete this event",
    );
  });

  it("ignores unknown query values, including raw display text", () => {
    expect(resolveEventError("Your tab is locked, call 1-800")).toBeUndefined();
    expect(resolveEventError(undefined, "pay now")).toBeUndefined();
    expect(resolveEventError(undefined, undefined, "nope")).toBeUndefined();
    expect(resolveEventError("toString")).toBeUndefined();
    expect(resolveEventError(event.errors.cannotClaim)).toBeUndefined();
  });
});

describe("eventErrorPath", () => {
  it("puts the code in the matching query slot", () => {
    expect(eventErrorPath("abc", "claim", "cannot_claim")).toBe("/e/abc?claimError=cannot_claim");
    expect(eventErrorPath("abc", "delete", "only_owner")).toBe("/e/abc?deleteError=only_owner");
  });
});
