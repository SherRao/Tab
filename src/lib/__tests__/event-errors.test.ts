import { describe, expect, it } from "vitest";
import { eventErrorPath, resolveEventError, resolveLinkNotice } from "@/lib/event-errors";
import { event } from "@/content/en/event";

describe("resolveEventError", () => {
  it("maps add, claim and delete codes to their display text", () => {
    expect(resolveEventError("account_already_in_event")).toBe(event.errors.accountAlreadyInEvent);
    expect(resolveEventError(undefined, "cannot_claim")).toBe(event.errors.cannotClaim);
    expect(resolveEventError(undefined, undefined, "only_owner")).toBe(
      "Only the event owner can delete this event",
    );
    expect(
      resolveEventError(undefined, undefined, undefined, "only_owner_can_change_settings"),
    ).toBe(event.errors.settingsOnlyOwner);
  });

  it("ignores unknown query values, including raw display text", () => {
    expect(resolveEventError("Your tab is locked, call 1-800")).toBeUndefined();
    expect(resolveEventError(undefined, "pay now")).toBeUndefined();
    expect(resolveEventError(undefined, undefined, "nope")).toBeUndefined();
    expect(resolveEventError("toString")).toBeUndefined();
    expect(resolveEventError(event.errors.cannotClaim)).toBeUndefined();
  });
});

describe("resolveLinkNotice", () => {
  it("maps the link conflict codes and ignores everything else", () => {
    expect(resolveLinkNotice("already_linked")).toBe(event.linkNotice.alreadyLinked);
    expect(resolveLinkNotice("already_participate")).toBe(event.linkNotice.alreadyParticipate);
    for (const code of [undefined, "", "toString", "cannot_claim", "pay now"]) {
      expect(resolveLinkNotice(code)).toBeUndefined();
    }
  });
});

describe("eventErrorPath", () => {
  it("puts the code in the matching query slot", () => {
    expect(eventErrorPath("abc", "claim", "cannot_claim")).toBe("/e/abc?claimError=cannot_claim");
    expect(eventErrorPath("abc", "delete", "only_owner")).toBe("/e/abc?deleteError=only_owner");
    expect(eventErrorPath("abc", "settings", "only_owner_can_change_settings")).toBe(
      "/e/abc?settingsError=only_owner_can_change_settings",
    );
  });
});
