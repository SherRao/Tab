import { db } from "@/db";
import {
  events,
  expenses,
  expenseShares,
  groups,
  lineItems,
  participantClaims,
  participantGroup,
  participants,
  payments,
  userIdentities,
  users,
  type ClaimStatus,
} from "@/db/schema";
import { and, asc, count, desc, eq, inArray, isNull, sql } from "drizzle-orm";
import { addParticipant, toAddParticipantInput, type CreateParticipantEntry } from "./participants";
import type { EventDates } from "./event-dates";
import { summarizeTab, type TabSummary } from "./tab-summary";
import { DEFAULT_CURRENCY, type CurrencyCode } from "./currency";

export type ParticipantView = typeof participants.$inferSelect & {
  /** Account display name when linked; null otherwise. */
  userDisplayName: string | null;
  /** Account's stored picture choice when linked; null otherwise (see `resolveAvatar`). */
  userAvatar: string | null;
};

export interface EventDetail {
  event: typeof events.$inferSelect;
  participants: ParticipantView[];
}

export type EventPreview = EventDates & {
  name: string;
  currency: string;
  participantCount: number;
};

/** What page titles and link previews show; null when the token matches nothing. */
export async function getEventPreviewByToken(token: string): Promise<EventPreview | null> {
  const [row] = await db
    .select({
      name: events.name,
      startsOn: events.startsOn,
      endsOn: events.endsOn,
      currency: events.currency,
      participantCount: count(participants.id),
    })
    .from(events)
    .leftJoin(participants, eq(participants.eventId, events.id))
    .where(eq(events.shareToken, token))
    .groupBy(events.id);
  return row ?? null;
}

/** The email of the user's connected Google account when last seen, or null. */
export async function getGoogleEmail(userId: number): Promise<string | null> {
  const [row] = await db
    .select({ email: userIdentities.email })
    .from(userIdentities)
    .where(and(eq(userIdentities.userId, userId), eq(userIdentities.provider, "google")));
  return row?.email ?? null;
}

export async function getEventByToken(token: string): Promise<EventDetail | null> {
  const [event] = await db.select().from(events).where(eq(events.shareToken, token));
  if (!event) return null;
  const rows = await db
    .select({
      participant: participants,
      userDisplayName: users.displayName,
      userAvatar: users.avatar,
    })
    .from(participants)
    .leftJoin(users, eq(participants.userId, users.id))
    .where(eq(participants.eventId, event.id))
    .orderBy(asc(participants.id));
  return {
    event,
    participants: rows.map((r) => ({
      ...r.participant,
      userDisplayName: r.userDisplayName,
      userAvatar: r.userAvatar,
    })),
  };
}

export interface GroupView {
  id: number;
  name: string;
  memberIds: number[];
}

/** Groups for an event, each with its current member participant ids. */
export async function getGroupsForEvent(eventId: number): Promise<GroupView[]> {
  return (await getGroupsForEvents([eventId])).get(eventId) ?? [];
}

/**
 * Groups for several events in two queries, keyed by event id. Members are
 * ordered by participant id so the ledger sees them in a stable order.
 */
export async function getGroupsForEvents(eventIds: number[]): Promise<Map<number, GroupView[]>> {
  const byEvent = new Map<number, GroupView[]>(eventIds.map((id) => [id, []]));
  if (eventIds.length === 0) return byEvent;
  const groupRows = await db
    .select()
    .from(groups)
    .where(inArray(groups.eventId, eventIds))
    .orderBy(asc(groups.id));
  if (groupRows.length === 0) return byEvent;
  const memberRows = await db
    .select()
    .from(participantGroup)
    .where(
      inArray(
        participantGroup.groupId,
        groupRows.map((g) => g.id),
      ),
    )
    .orderBy(asc(participantGroup.groupId), asc(participantGroup.participantId));
  const membersByGroup = new Map<number, number[]>();
  for (const m of memberRows) {
    const list = membersByGroup.get(m.groupId) ?? [];
    list.push(m.participantId);
    membersByGroup.set(m.groupId, list);
  }
  for (const g of groupRows) {
    byEvent.get(g.eventId)?.push({
      id: g.id,
      name: g.name,
      memberIds: membersByGroup.get(g.id) ?? [],
    });
  }
  return byEvent;
}

/**
 * Build the live group-member lookup the ledger uses to resolve `groupId`
 * shares at compute time.
 */
export async function getGroupMemberLookup(
  eventId: number,
): Promise<(groupId: number) => number[]> {
  const groupsForEvent = await getGroupsForEvent(eventId);
  const byId = new Map(groupsForEvent.map((g) => [g.id, g.memberIds]));
  return (groupId: number) => byId.get(groupId) ?? [];
}

export interface ClaimView {
  id: number;
  participantId: number;
  requesterUserId: number;
  requesterUsername: string;
  requesterDisplayName: string;
  requesterAvatar: string | null;
}

export async function getPendingClaims(eventId: number): Promise<ClaimView[]> {
  return db
    .select({
      id: participantClaims.id,
      participantId: participantClaims.participantId,
      requesterUserId: participantClaims.requesterUserId,
      requesterUsername: users.username,
      requesterDisplayName: users.displayName,
      requesterAvatar: users.avatar,
    })
    .from(participantClaims)
    .innerJoin(participants, eq(participantClaims.participantId, participants.id))
    .innerJoin(users, eq(participantClaims.requesterUserId, users.id))
    .where(and(eq(participants.eventId, eventId), eq(participantClaims.status, "pending")))
    .orderBy(asc(participantClaims.id));
}

/** The given user's claims on an event's unlinked people: participant id to the latest status. */
export async function getClaimStatusesForUser(
  eventId: number,
  userId: number,
): Promise<Map<number, ClaimStatus>> {
  const rows = await db
    .select({ participantId: participantClaims.participantId, status: participantClaims.status })
    .from(participantClaims)
    .innerJoin(participants, eq(participantClaims.participantId, participants.id))
    .where(
      and(
        eq(participants.eventId, eventId),
        isNull(participants.userId),
        eq(participantClaims.requesterUserId, userId),
      ),
    )
    .orderBy(asc(participantClaims.id));
  return new Map(rows.map((r) => [r.participantId, r.status]));
}

export async function getOwnedEvents(ownerId: number) {
  return db
    .select()
    .from(events)
    .where(eq(events.ownerId, ownerId))
    .orderBy(desc(events.createdAt));
}

export async function getParticipatingEvents(userId: number) {
  return db
    .select({
      id: events.id,
      name: events.name,
      shareToken: events.shareToken,
      createdAt: events.createdAt,
      startsOn: events.startsOn,
      endsOn: events.endsOn,
      ownerId: events.ownerId,
      currency: events.currency,
    })
    .from(participants)
    .innerJoin(events, eq(participants.eventId, events.id))
    .where(eq(participants.userId, userId))
    .orderBy(desc(events.createdAt));
}

export interface ExpenseWithItems {
  expense: typeof expenses.$inferSelect;
  items: {
    item: typeof lineItems.$inferSelect;
    participantIds: number[];
    /** Groups the line is assigned to (their members resolve live). */
    groupIds: number[];
    participantQuantities: Record<number, number>;
  }[];
  shares: {
    id: number;
    expenseId: number;
    participantId: number | null;
    groupId: number | null;
    lineItemId: number | null;
    weightType: "equal" | "percent" | "amount";
    weightValue: number;
    createdAt: Date;
  }[];
}

export async function getExpenses(eventId: number): Promise<ExpenseWithItems[]> {
  return (await getExpensesForEvents([eventId])).get(eventId) ?? [];
}

/** Expenses with their line items and shares for several events in three queries. */
export async function getExpensesForEvents(
  eventIds: number[],
): Promise<Map<number, ExpenseWithItems[]>> {
  const byEvent = new Map<number, ExpenseWithItems[]>(eventIds.map((id) => [id, []]));
  if (eventIds.length === 0) return byEvent;
  const rows = await db
    .select()
    .from(expenses)
    .where(inArray(expenses.eventId, eventIds))
    // By when the purchase happened; an undated receipt uses its entry time (UTC).
    .orderBy(
      sql`coalesce(${expenses.occurredOn} + coalesce(${expenses.occurredTime}, time '00:00'), ${expenses.createdAt})`,
      asc(expenses.id),
    );
  if (rows.length === 0) return byEvent;
  const expenseIds = rows.map((r) => r.id);
  const itemRows = await db
    .select()
    .from(lineItems)
    .where(inArray(lineItems.expenseId, expenseIds))
    .orderBy(asc(lineItems.id));
  // expense_shares is the one record of every split, including who had each
  // line item (item-scoped rows) and their units on per-unit lines.
  const expenseShareRows = await db
    .select()
    .from(expenseShares)
    .where(inArray(expenseShares.expenseId, expenseIds))
    .orderBy(asc(expenseShares.id));

  const itemsByExpense = new Map<number, (typeof itemRows)[number][]>();
  for (const item of itemRows) {
    const list = itemsByExpense.get(item.expenseId) ?? [];
    list.push(item);
    itemsByExpense.set(item.expenseId, list);
  }
  const sharesByExpense = new Map<number, (typeof expenseShareRows)[number][]>();
  for (const share of expenseShareRows) {
    const list = sharesByExpense.get(share.expenseId) ?? [];
    list.push(share);
    sharesByExpense.set(share.expenseId, list);
  }

  for (const expense of rows) {
    const shareRows = sharesByExpense.get(expense.id) ?? [];
    byEvent.get(expense.eventId)?.push({
      expense,
      items: (itemsByExpense.get(expense.id) ?? []).map((item) => {
        const itemShares = shareRows.filter(
          (s) => s.lineItemId === item.id && s.participantId != null,
        );
        const pq: Record<number, number> = {};
        for (const s of itemShares) {
          if (s.quantity != null) pq[s.participantId as number] = s.quantity;
        }
        return {
          item,
          participantIds: itemShares.map((s) => s.participantId as number),
          groupIds: shareRows
            .filter((s) => s.lineItemId === item.id && s.groupId != null)
            .map((s) => s.groupId as number),
          participantQuantities: pq,
        };
      }),
      shares: shareRows.map((s) => ({
        id: s.id,
        expenseId: s.expenseId,
        participantId: s.participantId,
        groupId: s.groupId,
        lineItemId: s.lineItemId,
        weightType: s.weightType as "equal" | "percent" | "amount",
        weightValue: s.weightValue,
        createdAt: s.createdAt,
      })),
    });
  }
  return byEvent;
}

/**
 * True once the event has any expense or payment. Changing to a currency with
 * different decimals is only allowed before then, since stored amounts are
 * never rewritten.
 */
export async function eventHasMoney(eventId: number): Promise<boolean> {
  const [row] = await db
    .select({ hasMoney: hasMoneySql(eventId) })
    .from(events)
    .where(eq(events.id, eventId));
  return row?.hasMoney ?? false;
}

/** SQL boolean: the event has at least one expense or payment. */
export function hasMoneySql(eventId: number) {
  return sql<boolean>`(exists (select 1 from ${expenses} where ${expenses.eventId} = ${eventId}) or exists (select 1 from ${payments} where ${payments.eventId} = ${eventId}))`;
}

export type PaymentRow = typeof payments.$inferSelect & {
  /** Display name of the user who recorded the row; null for legacy rows. */
  recordedByName: string | null;
};

export async function getPaymentsForEvent(eventId: number): Promise<PaymentRow[]> {
  return (await getPaymentsForEvents([eventId])).get(eventId) ?? [];
}

/** Payments for several events in one query, newest first within each event. */
export async function getPaymentsForEvents(eventIds: number[]): Promise<Map<number, PaymentRow[]>> {
  const byEvent = new Map<number, PaymentRow[]>(eventIds.map((id) => [id, []]));
  if (eventIds.length === 0) return byEvent;
  const rows = await db
    .select({ payment: payments, recordedByName: users.displayName })
    .from(payments)
    .leftJoin(users, eq(payments.recordedByUserId, users.id))
    .where(inArray(payments.eventId, eventIds))
    .orderBy(desc(payments.createdAt), desc(payments.id));
  for (const r of rows) {
    byEvent.get(r.payment.eventId)?.push({ ...r.payment, recordedByName: r.recordedByName });
  }
  return byEvent;
}

/**
 * Each listed event's receipts total and the viewer's net balance on it, for
 * the `/tabs` list. Loads every event's ledger inputs in a fixed number of
 * queries (no per-event round trips) and nets them with the same ledger code
 * the event page uses, so the numbers match it exactly.
 */
export async function getTabSummaries(
  eventIds: number[],
  viewerUserId: number,
): Promise<Map<number, TabSummary>> {
  if (eventIds.length === 0) return new Map();
  const [participantRows, expensesByEvent, groupsByEvent, paymentsByEvent] = await Promise.all([
    db
      .select({
        id: participants.id,
        eventId: participants.eventId,
        name: participants.name,
        userId: participants.userId,
      })
      .from(participants)
      .where(inArray(participants.eventId, eventIds))
      .orderBy(asc(participants.id)),
    getExpensesForEvents(eventIds),
    getGroupsForEvents(eventIds),
    getPaymentsForEvents(eventIds),
  ]);
  const peopleByEvent = new Map<number, typeof participantRows>(eventIds.map((id) => [id, []]));
  for (const p of participantRows) peopleByEvent.get(p.eventId)?.push(p);

  return new Map(
    eventIds.map((id) => [
      id,
      summarizeTab({
        participants: peopleByEvent.get(id) ?? [],
        expenses: expensesByEvent.get(id) ?? [],
        groups: groupsByEvent.get(id) ?? [],
        payments: paymentsByEvent.get(id) ?? [],
        viewerUserId,
      }),
    ]),
  );
}

export async function createEventRecord(
  name: string,
  entries: Array<string | CreateParticipantEntry>,
  ownerId?: number | null,
  dates: EventDates = { startsOn: null, endsOn: null },
  currency: CurrencyCode = DEFAULT_CURRENCY,
) {
  const { nanoid } = await import("nanoid");
  // All or nothing: a rejected person must not leave a half-made tab behind.
  return db.transaction(async (tx) => {
    const [event] = await tx
      .insert(events)
      .values({
        name,
        shareToken: nanoid(16),
        ownerId: ownerId ?? null,
        startsOn: dates.startsOn,
        endsOn: dates.endsOn,
        currency,
      })
      .returning();

    // Same validation as the add-person flow: required names, email format,
    // and no duplicate emails/accounts (C10).
    const created = [];
    for (const entry of entries) {
      const normalized: CreateParticipantEntry =
        typeof entry === "string" ? { mode: "guest", name: entry } : entry;
      created.push(await addParticipant(event.id, toAddParticipantInput(normalized), tx));
    }
    return { event, participants: created };
  });
}
