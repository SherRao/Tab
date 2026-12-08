/**
 * Who may record, edit, or delete a payment on an event. Pure rules shared by
 * the server actions (authoritative) and the event page (to decide which
 * controls to show). See openspec/specs/payments.
 *
 * A viewer may record a payment from P to Q (P !== Q, both on the event) when:
 *   1. the viewer's user is linked to P (the payer), or
 *   2. the viewer owns the event and Q is linked to the owner (money received), or
 *   3. the viewer owns the event and P has no linked user (guest or invited).
 *
 * A viewer may edit or delete a payment when they are linked to its sender, or
 * when they own the event, recorded that payment themselves, and the payment
 * (after the edit) still satisfies rule 2 or 3.
 */

export interface AccessParticipant {
  id: number;
  userId: number | null;
}

export interface PaymentAccessContext {
  viewerUserId: number;
  ownerUserId: number | null;
  participants: AccessParticipant[];
}

export interface AccessPaymentRow {
  fromParticipantId: number;
  toParticipantId: number;
  recordedByUserId: number | null;
}

function find(ctx: PaymentAccessContext, id: number): AccessParticipant | undefined {
  return ctx.participants.find((p) => p.id === id);
}

function isOwner(ctx: PaymentAccessContext): boolean {
  return ctx.ownerUserId != null && ctx.ownerUserId === ctx.viewerUserId;
}

/** True when the owner may speak for this payment under rule 2 or 3. */
function ownerMayRecord(
  ctx: PaymentAccessContext,
  from: AccessParticipant,
  to: AccessParticipant,
): boolean {
  if (!isOwner(ctx)) return false;
  if (from.userId == null) return true;
  return to.userId === ctx.viewerUserId;
}

export function canRecordPayment(
  ctx: PaymentAccessContext,
  fromParticipantId: number,
  toParticipantId: number,
): boolean {
  if (fromParticipantId === toParticipantId) return false;
  const from = find(ctx, fromParticipantId);
  const to = find(ctx, toParticipantId);
  if (!from || !to) return false;
  if (from.userId === ctx.viewerUserId) return true;
  return ownerMayRecord(ctx, from, to);
}

export function canModifyPayment(
  ctx: PaymentAccessContext,
  row: AccessPaymentRow,
  next?: { toParticipantId?: number },
): boolean {
  const from = find(ctx, row.fromParticipantId);
  if (!from) return false;
  const toId = next?.toParticipantId ?? row.toParticipantId;
  if (from.userId === ctx.viewerUserId) {
    // The payer may retarget, but only to another participant on the event.
    return toId !== from.id && find(ctx, toId) != null;
  }
  if (row.recordedByUserId == null || row.recordedByUserId !== ctx.viewerUserId) return false;
  return canRecordPayment(ctx, row.fromParticipantId, toId);
}

/** Recipients the viewer may record a payment to from the given sender. */
export function allowedRecipients(ctx: PaymentAccessContext, fromParticipantId: number): number[] {
  return ctx.participants
    .filter((p) => canRecordPayment(ctx, fromParticipantId, p.id))
    .map((p) => p.id);
}

/** Senders the viewer may record at least one payment for, in event order. */
export function recordableSenders(ctx: PaymentAccessContext): number[] {
  return ctx.participants.filter((p) => allowedRecipients(ctx, p.id).length > 0).map((p) => p.id);
}
