import { describe, expect, it } from "vitest";
import { isTransferCandidate, transferCandidates } from "@/lib/ownership";

const OWNER = 1;
const guest = { id: 10, userId: null, email: null, invitedAt: null };
const invited = { id: 11, userId: null, email: "sam@test.dev", invitedAt: new Date() };
const linked = { id: 12, userId: 2 };
const ownersOwnParticipant = { id: 13, userId: OWNER };

describe("isTransferCandidate", () => {
  it("accepts only a participant linked to an account other than the owner", () => {
    expect(isTransferCandidate(linked, OWNER)).toBe(true);
    expect(isTransferCandidate(guest, OWNER)).toBe(false);
    expect(isTransferCandidate(invited, OWNER)).toBe(false);
    expect(isTransferCandidate(ownersOwnParticipant, OWNER)).toBe(false);
  });

  it("treats a linked participant as eligible when the tab has no owner", () => {
    expect(isTransferCandidate(linked, null)).toBe(true);
    expect(isTransferCandidate(guest, null)).toBe(false);
  });
});

describe("transferCandidates", () => {
  it("keeps only the linked, non-owner participants, in order", () => {
    const linkedToo = { id: 14, userId: 3 };
    const all = [guest, invited, ownersOwnParticipant, linked, linkedToo];
    expect(transferCandidates(all, OWNER).map((p) => p.id)).toEqual([12, 14]);
  });

  it("returns an empty list when nobody else has an account", () => {
    expect(transferCandidates([guest, invited, ownersOwnParticipant], OWNER)).toEqual([]);
  });
});
