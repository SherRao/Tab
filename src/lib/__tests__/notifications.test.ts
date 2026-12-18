import { describe, expect, it } from "vitest";
import { notificationPath, paymentRecipients, releaseAnchor } from "../notifications";

describe("paymentRecipients", () => {
  it("notifies only the recipient when the payer records it", () => {
    expect(paymentRecipients({ fromUserId: 1, toUserId: 2, actorUserId: 1 })).toEqual([2]);
  });

  it("notifies only the linked recipient when the owner records a guest's payment", () => {
    expect(paymentRecipients({ fromUserId: null, toUserId: 2, actorUserId: 3 })).toEqual([2]);
  });

  it("notifies nobody when neither side has an account", () => {
    expect(paymentRecipients({ fromUserId: null, toUserId: null, actorUserId: 3 })).toEqual([]);
  });

  it("notifies nobody when the actor is both linked parties' account", () => {
    expect(paymentRecipients({ fromUserId: 4, toUserId: 4, actorUserId: 4 })).toEqual([]);
  });

  it("lists each account once", () => {
    expect(paymentRecipients({ fromUserId: 5, toUserId: 5, actorUserId: 6 })).toEqual([5]);
    expect(paymentRecipients({ fromUserId: 1, toUserId: 2, actorUserId: 3 })).toEqual([1, 2]);
  });
});

describe("notificationPath", () => {
  it("opens a waiting claim request at the claim requests", () => {
    expect(notificationPath("claim_requested", { shareToken: "tok" }, true)).toBe("/e/tok#claims");
    expect(notificationPath("claim_requested", { shareToken: "tok" }, false)).toBe("/e/tok");
  });

  it("opens a payment on the Settle up tab and anything else at the top", () => {
    expect(notificationPath("payment_recorded", { shareToken: "tok" }, false)).toBe(
      "/e/tok?view=settle",
    );
    expect(notificationPath("added_to_tab", { shareToken: "tok" }, false)).toBe("/e/tok");
    expect(notificationPath("claim_denied", { shareToken: "tok" }, false)).toBe("/e/tok");
  });

  it("opens a release at its anchor on What's new", () => {
    expect(notificationPath("release", { shareToken: null, version: "0.16.0" }, false)).toBe(
      "/whats-new#release-0-16-0",
    );
    expect(notificationPath("release", { shareToken: null, version: null }, false)).toBe(
      "/whats-new",
    );
  });
});

describe("releaseAnchor", () => {
  it("writes the version with dashes", () => {
    expect(releaseAnchor("0.16.0")).toBe("release-0-16-0");
    expect(releaseAnchor("1.0.0-rc.1")).toBe("release-1-0-0-rc-1");
  });
});
