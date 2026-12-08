import { describe, expect, it } from "vitest";
import {
  allowedRecipients,
  canModifyPayment,
  canRecordPayment,
  recordableSenders,
  type PaymentAccessContext,
} from "../payments-access";

// Users: 1 = owner, 2 = B, 3 = C, 9 = outsider (signed in, not on the event).
// Participants: 10 = owner (O), 20 = B, 30 = C, 40 = guest G, 50 = invited I.
const OWNER = 1;
const B_USER = 2;
const C_USER = 3;
const OUTSIDER = 9;
const O = 10;
const B = 20;
const C = 30;
const G = 40;
const I = 50;

const participants = [
  { id: O, userId: OWNER },
  { id: B, userId: B_USER },
  { id: C, userId: C_USER },
  { id: G, userId: null },
  { id: I, userId: null },
];

function ctx(viewerUserId: number, overrides: Partial<PaymentAccessContext> = {}) {
  return { viewerUserId, ownerUserId: OWNER, participants, ...overrides };
}

describe("canRecordPayment", () => {
  it("lets a payer record their own payment to anyone else", () => {
    expect(canRecordPayment(ctx(B_USER), B, C)).toBe(true);
    expect(canRecordPayment(ctx(B_USER), B, G)).toBe(true);
    expect(canRecordPayment(ctx(OWNER), O, B)).toBe(true);
  });

  it("lets the owner record a payment they received from a linked participant", () => {
    expect(canRecordPayment(ctx(OWNER), B, O)).toBe(true);
  });

  it("lets the owner record for a guest or invited participant, to anyone", () => {
    expect(canRecordPayment(ctx(OWNER), G, C)).toBe(true);
    expect(canRecordPayment(ctx(OWNER), I, B)).toBe(true);
    expect(canRecordPayment(ctx(OWNER), G, O)).toBe(true);
  });

  it("rejects the owner recording between two other linked participants", () => {
    expect(canRecordPayment(ctx(OWNER), B, C)).toBe(false);
  });

  it("without an owner participant, the owner can only record for unlinked senders", () => {
    const noOwnerParticipant = participants.filter((p) => p.id !== O);
    const c = ctx(OWNER, { participants: noOwnerParticipant });
    expect(canRecordPayment(c, B, C)).toBe(false);
    expect(canRecordPayment(c, G, C)).toBe(true);
  });

  it("rejects a non-owner recording for a guest or another linked participant", () => {
    expect(canRecordPayment(ctx(B_USER), G, C)).toBe(false);
    expect(canRecordPayment(ctx(B_USER), C, B)).toBe(false);
    expect(canRecordPayment(ctx(OUTSIDER), G, C)).toBe(false);
  });

  it("rejects from === to and ids that are not on the event", () => {
    expect(canRecordPayment(ctx(B_USER), B, B)).toBe(false);
    expect(canRecordPayment(ctx(OWNER), G, G)).toBe(false);
    expect(canRecordPayment(ctx(B_USER), B, 999)).toBe(false);
    expect(canRecordPayment(ctx(OWNER), 999, O)).toBe(false);
  });

  it("treats an event with no owner as having no owner rights", () => {
    expect(canRecordPayment(ctx(OWNER, { ownerUserId: null }), G, C)).toBe(false);
  });
});

describe("allowedRecipients / recordableSenders", () => {
  it("limits the owner's recipients for a linked sender to the owner", () => {
    expect(allowedRecipients(ctx(OWNER), B)).toEqual([O]);
  });

  it("gives everyone else as recipients for a guest sender", () => {
    expect(allowedRecipients(ctx(OWNER), G)).toEqual([O, B, C, I]);
  });

  it("lists every participant as a sender for the owner", () => {
    expect(recordableSenders(ctx(OWNER))).toEqual([O, B, C, G, I]);
  });

  it("lists only the viewer's own participant for a non-owner", () => {
    expect(recordableSenders(ctx(B_USER))).toEqual([B]);
    expect(recordableSenders(ctx(OUTSIDER))).toEqual([]);
  });
});

describe("canModifyPayment", () => {
  const ownerRecordedGuest = { fromParticipantId: G, toParticipantId: C, recordedByUserId: OWNER };
  const ownerRecordedReceived = {
    fromParticipantId: B,
    toParticipantId: O,
    recordedByUserId: OWNER,
  };
  const payerRecorded = { fromParticipantId: B, toParticipantId: O, recordedByUserId: B_USER };
  const legacy = { fromParticipantId: B, toParticipantId: O, recordedByUserId: null };

  it("lets the payer modify regardless of who recorded it", () => {
    expect(canModifyPayment(ctx(B_USER), ownerRecordedReceived)).toBe(true);
    expect(canModifyPayment(ctx(B_USER), legacy)).toBe(true);
    expect(canModifyPayment(ctx(B_USER), payerRecorded, { toParticipantId: C })).toBe(true);
  });

  it("rejects the payer retargeting to themselves or a non-participant", () => {
    expect(canModifyPayment(ctx(B_USER), payerRecorded, { toParticipantId: B })).toBe(false);
    expect(canModifyPayment(ctx(B_USER), payerRecorded, { toParticipantId: 999 })).toBe(false);
  });

  it("lets the owner modify a payment they recorded for a guest", () => {
    expect(canModifyPayment(ctx(OWNER), ownerRecordedGuest)).toBe(true);
    expect(canModifyPayment(ctx(OWNER), ownerRecordedGuest, { toParticipantId: B })).toBe(true);
  });

  it("rejects the owner modifying a payer-recorded or legacy row", () => {
    expect(canModifyPayment(ctx(OWNER), payerRecorded)).toBe(false);
    expect(canModifyPayment(ctx(OWNER), legacy)).toBe(false);
  });

  it("rejects an owner edit that leaves the owner rules", () => {
    expect(canModifyPayment(ctx(OWNER), ownerRecordedReceived)).toBe(true);
    expect(canModifyPayment(ctx(OWNER), ownerRecordedReceived, { toParticipantId: C })).toBe(false);
  });

  it("flips rights when a guest is later linked to a user", () => {
    const linked = participants.map((p) => (p.id === G ? { id: G, userId: 7 } : p));
    expect(canModifyPayment(ctx(7, { participants: linked }), ownerRecordedGuest)).toBe(true);
    expect(canModifyPayment(ctx(OWNER, { participants: linked }), ownerRecordedGuest)).toBe(false);
    const toOwner = { ...ownerRecordedGuest, toParticipantId: O };
    expect(canModifyPayment(ctx(OWNER, { participants: linked }), toOwner)).toBe(true);
  });

  it("rejects an unrelated viewer", () => {
    expect(canModifyPayment(ctx(C_USER), ownerRecordedGuest)).toBe(false);
    expect(canModifyPayment(ctx(OUTSIDER), payerRecorded)).toBe(false);
  });
});
