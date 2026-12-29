import { db } from "@/db";
import {
  events,
  expenses,
  expenseShares,
  groups,
  lineItems,
  notificationPreferences,
  notifications,
  participantClaims,
  participantGroup,
  participants,
  paymentHandles,
  payments,
  releases,
  sessions,
  userIdentities,
  users,
  type ClaimStatus,
  type NotificationType,
  type WeightType,
} from "@/db/schema";
import {
  and,
  asc,
  count,
  countDistinct,
  desc,
  eq,
  gt,
  gte,
  inArray,
  isNotNull,
  isNull,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { nanoid } from "nanoid";
import {
  addParticipant,
  invitationFor,
  toAddParticipantInput,
  type CreateParticipantEntry,
  type Invitee,
} from "./participants";
import type { DashboardTab } from "./dashboard";
import type { EventDates } from "./event-dates";
import { tabStanding, summarizeTab, type TabStanding, type TabSummary } from "./tab-summary";
import { DEFAULT_CURRENCY, type CurrencyCode } from "./currency";
import { resolvePreferences, type NotificationPrefs } from "./notification-prefs";
import { PAYMENT_SERVICES, type PaymentHandle } from "./payment-handle-rules";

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

/**
 * Each user's saved payment handles, in service order, in one query; a user
 * with none is absent. On a tab, pass only people the viewer pays
 * (`payableRecipientIds`).
 */
export async function getPaymentHandlesFor(
  userIds: number[],
): Promise<Map<number, PaymentHandle[]>> {
  if (userIds.length === 0) return new Map();
  const rows = await db
    .select({
      userId: paymentHandles.userId,
      service: paymentHandles.service,
      label: paymentHandles.label,
      handle: paymentHandles.handle,
    })
    .from(paymentHandles)
    .where(inArray(paymentHandles.userId, userIds));
  rows.sort((a, b) => PAYMENT_SERVICES.indexOf(a.service) - PAYMENT_SERVICES.indexOf(b.service));
  const byUser = new Map<number, PaymentHandle[]>();
  for (const { userId, ...handle } of rows) {
    byUser.set(userId, [...(byUser.get(userId) ?? []), handle]);
  }
  return byUser;
}

/** The user's own payment handles for the account page. */
export async function getPaymentHandles(userId: number): Promise<PaymentHandle[]> {
  return (await getPaymentHandlesFor([userId])).get(userId) ?? [];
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
  const membersByGroup = Map.groupBy(memberRows, (m) => m.groupId);
  for (const g of groupRows) {
    byEvent.get(g.eventId)?.push({
      id: g.id,
      name: g.name,
      memberIds: (membersByGroup.get(g.id) ?? []).map((m) => m.participantId),
    });
  }
  return byEvent;
}

export interface ClaimView {
  id: number;
  participantId: number;
  requesterUserId: number;
  requesterUsername: string;
  requesterDisplayName: string;
  requesterAvatar: string | null;
}

type ClaimWithStatus = ClaimView & { status: ClaimStatus };

const CLAIM_COLUMNS = {
  id: participantClaims.id,
  participantId: participantClaims.participantId,
  requesterUserId: participantClaims.requesterUserId,
  requesterUsername: users.username,
  requesterDisplayName: users.displayName,
  requesterAvatar: users.avatar,
};

export async function getPendingClaims(eventId: number): Promise<ClaimView[]> {
  return db
    .select(CLAIM_COLUMNS)
    .from(participantClaims)
    .innerJoin(participants, eq(participantClaims.participantId, participants.id))
    .innerJoin(users, eq(participantClaims.requesterUserId, users.id))
    .where(and(eq(participants.eventId, eventId), eq(participantClaims.status, "pending")))
    .orderBy(asc(participantClaims.id));
}

/** Every claim on the event, decided or not, whoever is asking. */
async function getClaimsForEvent(eventId: number): Promise<ClaimWithStatus[]> {
  return db
    .select({ ...CLAIM_COLUMNS, status: participantClaims.status })
    .from(participantClaims)
    .innerJoin(participants, eq(participantClaims.participantId, participants.id))
    .innerJoin(users, eq(participantClaims.requesterUserId, users.id))
    .where(eq(participants.eventId, eventId))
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

/** Tabs where the account has an unanswered invitation, newest first. */
export async function getPendingInvitations(account: Invitee) {
  const invited = db
    .select({ eventId: participants.eventId })
    .from(participants)
    .where(invitationFor(account));
  return db
    .select({ name: events.name, shareToken: events.shareToken })
    .from(events)
    .where(inArray(events.id, invited))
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
      draft: events.draft,
      settled: events.settled,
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
    weightType: WeightType;
    weightValue: number;
    /** Units of the line this person had; null unless it splits by units. */
    quantity: number | null;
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

  const itemsByExpense = Map.groupBy(itemRows, (item) => item.expenseId);
  const sharesByExpense = Map.groupBy(expenseShareRows, (share) => share.expenseId);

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
        weightType: s.weightType,
        weightValue: s.weightValue,
        quantity: s.quantity,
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

export interface TabSnapshot extends EventDetail {
  expenses: ExpenseWithItems[];
  groups: GroupView[];
  payments: PaymentRow[];
  claims: ClaimWithStatus[];
  /**
   * Each linked participant's handles, for `tabVersion` only: not every viewer
   * may see them, so the page loads its own with `payableRecipientIds`.
   */
  paymentHandles: PaymentHandle[][];
}

/**
 * Everything the event page shows from the tab, the same for every viewer; null
 * when the token matches nothing. `tabVersion` hashes it to notice changes, so
 * data newly shown on the page belongs here.
 */
export async function getTabSnapshot(token: string): Promise<TabSnapshot | null> {
  const detail = await getEventByToken(token);
  if (!detail) return null;
  const eventId = detail.event.id;
  const userIds = detail.participants.flatMap((p) => p.userId ?? []);
  const [expenseRows, groupRows, paymentRows, claims, handlesByUser] = await Promise.all([
    getExpenses(eventId),
    getGroupsForEvent(eventId),
    getPaymentsForEvent(eventId),
    getClaimsForEvent(eventId),
    getPaymentHandlesFor(userIds),
  ]);
  return {
    ...detail,
    expenses: expenseRows,
    groups: groupRows,
    payments: paymentRows,
    claims,
    // In participant order, since the query returns users in no fixed order.
    paymentHandles: userIds.map((id) => handlesByUser.get(id) ?? []),
  };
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
  const peopleByEvent = Map.groupBy(participantRows, (p) => p.eventId);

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

/**
 * The tabs the account is on, with everything `buildDashboard` needs, in a
 * fixed number of queries. Participants come in id order, like on the event
 * page, since that order decides who gets a spare cent.
 */
export async function getDashboardTabs(userId: number): Promise<DashboardTab[]> {
  const tabs = await getParticipatingEvents(userId);
  if (tabs.length === 0) return [];
  const eventIds = tabs.map((tab) => tab.id);
  const [participantRows, expensesByEvent, groupsByEvent, paymentsByEvent] = await Promise.all([
    db
      .select({
        id: participants.id,
        eventId: participants.eventId,
        name: participants.name,
        userId: participants.userId,
        displayName: users.displayName,
        username: users.username,
        avatar: users.avatar,
      })
      .from(participants)
      .leftJoin(users, eq(participants.userId, users.id))
      .where(inArray(participants.eventId, eventIds))
      .orderBy(asc(participants.id)),
    getExpensesForEvents(eventIds),
    getGroupsForEvents(eventIds),
    getPaymentsForEvents(eventIds),
  ]);
  const peopleByEvent = Map.groupBy(participantRows, (p) => p.eventId);

  return tabs.map((tab) => ({
    ...tab,
    participants: peopleByEvent.get(tab.id) ?? [],
    expenses: expensesByEvent.get(tab.id) ?? [],
    groups: groupsByEvent.get(tab.id) ?? [],
    payments: paymentsByEvent.get(tab.id) ?? [],
  }));
}

/** Whether a tab has receipts and unpaid balances, as the event page nets them. */
export async function getTabStanding(eventId: number): Promise<TabStanding> {
  const [people, expenseRows, groupRows, paymentRows] = await Promise.all([
    db
      .select({ id: participants.id, name: participants.name })
      .from(participants)
      .where(eq(participants.eventId, eventId))
      .orderBy(asc(participants.id)),
    getExpenses(eventId),
    getGroupsForEvent(eventId),
    getPaymentsForEvent(eventId),
  ]);
  return tabStanding({
    participants: people,
    expenses: expenseRows,
    groups: groupRows,
    payments: paymentRows,
  });
}

/** An unguessable token for a tab's share link, the only key to the tab. */
export function newShareToken(): string {
  return nanoid(16);
}

export async function createEventRecord(
  name: string,
  entries: Array<string | CreateParticipantEntry>,
  ownerId?: number | null,
  dates: EventDates = { startsOn: null, endsOn: null },
  currency: CurrencyCode = DEFAULT_CURRENCY,
  description: string | null = null,
) {
  // All or nothing: a rejected person must not leave a half-made tab behind.
  return db.transaction(async (tx) => {
    const [event] = await tx
      .insert(events)
      .values({
        name,
        shareToken: newShareToken(),
        ownerId: ownerId ?? null,
        startsOn: dates.startsOn,
        endsOn: dates.endsOn,
        currency,
        description,
      })
      .returning();

    // Same validation as the add-person flow: required names, email format,
    // and no duplicate emails/accounts (C10).
    const created = [];
    for (const entry of entries) {
      const normalized: CreateParticipantEntry =
        typeof entry === "string" ? { mode: "guest", name: entry } : entry;
      const input = toAddParticipantInput(normalized);
      // The creator is linked separately, not invited to their own tab.
      if (input.mode === "account" && input.userId === ownerId) continue;
      created.push(await addParticipant(event.id, input, tx));
    }
    return { event, participants: created };
  });
}

/** Each user's notification settings, with the defaults filled in, in one query. */
export async function getPreferencesFor(
  userIds: number[],
): Promise<Map<number, NotificationPrefs>> {
  const ids = [...new Set(userIds)];
  if (ids.length === 0) return new Map();
  const rows = await db
    .select()
    .from(notificationPreferences)
    .where(inArray(notificationPreferences.userId, ids));
  const byUser = Map.groupBy(rows, (r) => r.userId);
  return new Map(ids.map((id) => [id, resolvePreferences(byUser.get(id) ?? [])]));
}

/** The user's notification settings for the account page. */
export async function getNotificationPreferences(userId: number): Promise<NotificationPrefs> {
  return (await getPreferencesFor([userId])).get(userId) ?? resolvePreferences([]);
}

/** Something that happened to `recipientUserId`, before it's stored or emailed. */
export interface NotificationDraft {
  type: NotificationType;
  recipientUserId: number;
  /** Who did it; null when nobody signed in did. */
  actorUserId: number | null;
  eventId: number;
  claimId?: number;
  paymentId?: number;
}

/**
 * A notification as the bell, the page, and the email show it. Names, the
 * tab's name, and the amount are read live, so they're always current.
 */
export interface NotificationView {
  id: number;
  type: NotificationType;
  createdAt: Date;
  read: boolean;
  /** A claim request still pending on a tab the recipient still owns. */
  waiting: boolean;
  /** The tab it's about; null for a release. */
  tab: { name: string; shareToken: string; currency: string } | null;
  /** A release: its version (its notes are read live from content) and when it was announced. */
  release?: { version: string; announcedAt: Date };
  /** The acting account's display name; null once that account is gone. */
  actorName: string | null;
  /** Claim types: the person on the tab that was asked for. */
  guestName?: string;
  payment?: {
    amountCents: number;
    fromName: string;
    toName: string;
    direction: "to_you" | "from_you";
    /** The account that recorded it is the other person in the payment. */
    actorIsCounterpart: boolean;
  };
}

/**
 * What an email about a tab draft needs: the view without its stored state,
 * its tab, and where to send it. Releases are emailed by `announceRelease`.
 */
export type NotificationContext = Omit<NotificationView, "id" | "read" | "waiting" | "tab"> & {
  tab: NonNullable<NotificationView["tab"]>;
  recipientEmail: string;
};

/** The joined columns both the list and the email context are built from. */
interface NotificationRow {
  type: NotificationType;
  createdAt: Date;
  tabName: string | null;
  shareToken: string | null;
  currency: string | null;
  releaseVersion: string | null;
  releaseAnnouncedAt: Date | null;
  actorUserId: number | null;
  actorName: string | null;
  guestName: string | null;
  amountCents: number | null;
  fromName: string | null;
  toName: string | null;
  fromUserId: number | null;
  toUserId: number | null;
}

function toNotificationView(
  row: NotificationRow,
  recipientUserId: number,
): Omit<NotificationView, "id" | "read" | "waiting"> {
  const view: Omit<NotificationView, "id" | "read" | "waiting"> = {
    type: row.type,
    createdAt: row.createdAt,
    tab:
      row.tabName != null && row.shareToken != null && row.currency != null
        ? { name: row.tabName, shareToken: row.shareToken, currency: row.currency }
        : null,
    actorName: row.actorName,
  };
  if (row.releaseVersion != null && row.releaseAnnouncedAt != null) {
    view.release = { version: row.releaseVersion, announcedAt: row.releaseAnnouncedAt };
  }
  if (row.guestName != null) view.guestName = row.guestName;
  if (row.amountCents != null && row.fromName != null && row.toName != null) {
    const direction = row.fromUserId === recipientUserId ? "from_you" : "to_you";
    const counterpart = direction === "to_you" ? row.fromUserId : row.toUserId;
    view.payment = {
      amountCents: row.amountCents,
      fromName: row.fromName,
      toName: row.toName,
      direction,
      actorIsCounterpart: row.actorUserId != null && row.actorUserId === counterpart,
    };
  }
  return view;
}

const actorUser = alias(users, "actor_user");
const claimedPerson = alias(participants, "claimed_person");
const fromPerson = alias(participants, "from_person");
const toPerson = alias(participants, "to_person");
const fromUser = alias(users, "from_user");
const toUser = alias(users, "to_user");

/** Pending on a tab its recipient still owns: waits on them even once read. */
const waitingSql = and(
  eq(notifications.type, "claim_requested"),
  eq(participantClaims.status, "pending"),
  eq(events.ownerId, notifications.userId),
);

/** Payment parties by display name when linked, else the name on the tab. */
const fromNameSql = sql<string | null>`coalesce(${fromUser.displayName}, ${fromPerson.name})`;
const toNameSql = sql<string | null>`coalesce(${toUser.displayName}, ${toPerson.name})`;

/** The user's most recent notifications, newest first, for `/notifications`. */
export async function getNotifications(userId: number, limit = 50): Promise<NotificationView[]> {
  const rows = await db
    .select({
      id: notifications.id,
      type: notifications.type,
      createdAt: notifications.createdAt,
      readAt: notifications.readAt,
      waiting: sql<boolean>`coalesce(${waitingSql}, false)`,
      tabName: events.name,
      shareToken: events.shareToken,
      currency: events.currency,
      releaseVersion: releases.version,
      releaseAnnouncedAt: releases.announcedAt,
      actorUserId: notifications.actorUserId,
      actorName: actorUser.displayName,
      guestName: claimedPerson.name,
      amountCents: payments.amountCents,
      fromName: fromNameSql,
      toName: toNameSql,
      fromUserId: fromPerson.userId,
      toUserId: toPerson.userId,
    })
    .from(notifications)
    .leftJoin(events, eq(notifications.eventId, events.id))
    .leftJoin(releases, eq(notifications.releaseId, releases.id))
    .leftJoin(actorUser, eq(notifications.actorUserId, actorUser.id))
    .leftJoin(participantClaims, eq(notifications.claimId, participantClaims.id))
    .leftJoin(claimedPerson, eq(participantClaims.participantId, claimedPerson.id))
    .leftJoin(payments, eq(notifications.paymentId, payments.id))
    .leftJoin(fromPerson, eq(payments.fromParticipantId, fromPerson.id))
    .leftJoin(fromUser, eq(fromPerson.userId, fromUser.id))
    .leftJoin(toPerson, eq(payments.toParticipantId, toPerson.id))
    .leftJoin(toUser, eq(toPerson.userId, toUser.id))
    .where(eq(notifications.userId, userId))
    .orderBy(desc(notifications.createdAt), desc(notifications.id))
    .limit(limit);
  return rows.map((row) => ({
    id: row.id,
    read: row.readAt != null,
    waiting: row.waiting,
    ...toNotificationView(row, userId),
  }));
}

export interface NotificationSummary {
  /** Unread notifications plus claim requests still waiting on the user. */
  attentionCount: number;
  unreadCount: number;
  /** The five newest, newest first. */
  latest: NotificationView[];
}

/** What the header's bell shows. */
export async function getNotificationSummary(userId: number): Promise<NotificationSummary> {
  const [[counts], latest] = await Promise.all([
    db
      .select({
        attention:
          sql<number>`count(*) filter (where ${or(isNull(notifications.readAt), waitingSql)})`.mapWith(
            Number,
          ),
        unread: sql<number>`count(*) filter (where ${isNull(notifications.readAt)})`.mapWith(
          Number,
        ),
      })
      .from(notifications)
      .leftJoin(events, eq(notifications.eventId, events.id))
      .leftJoin(participantClaims, eq(notifications.claimId, participantClaims.id))
      .where(eq(notifications.userId, userId)),
    getNotifications(userId, 5),
  ]);
  return { attentionCount: counts.attention, unreadCount: counts.unread, latest };
}

/**
 * The names, tab, and amount for a draft that may never be stored (email
 * only), built the same way as the list so both say the same thing. Null when
 * the recipient or the tab is gone.
 */
export async function getNotificationContext(
  draft: NotificationDraft,
): Promise<NotificationContext | null> {
  const [[recipient], [tab], [actor], [claim], [payment]] = await Promise.all([
    db.select({ email: users.email }).from(users).where(eq(users.id, draft.recipientUserId)),
    db
      .select({ name: events.name, shareToken: events.shareToken, currency: events.currency })
      .from(events)
      .where(eq(events.id, draft.eventId)),
    draft.actorUserId == null
      ? Promise.resolve([])
      : db
          .select({ displayName: users.displayName })
          .from(users)
          .where(eq(users.id, draft.actorUserId)),
    draft.claimId == null
      ? Promise.resolve([])
      : db
          .select({ guestName: participants.name })
          .from(participantClaims)
          .innerJoin(participants, eq(participantClaims.participantId, participants.id))
          .where(eq(participantClaims.id, draft.claimId)),
    draft.paymentId == null
      ? Promise.resolve([])
      : db
          .select({
            amountCents: payments.amountCents,
            fromName: fromNameSql,
            toName: toNameSql,
            fromUserId: fromPerson.userId,
            toUserId: toPerson.userId,
          })
          .from(payments)
          .innerJoin(fromPerson, eq(payments.fromParticipantId, fromPerson.id))
          .leftJoin(fromUser, eq(fromPerson.userId, fromUser.id))
          .innerJoin(toPerson, eq(payments.toParticipantId, toPerson.id))
          .leftJoin(toUser, eq(toPerson.userId, toUser.id))
          .where(eq(payments.id, draft.paymentId)),
  ]);
  if (!recipient || !tab) return null;
  return {
    recipientEmail: recipient.email,
    ...toNotificationView(
      {
        type: draft.type,
        createdAt: new Date(),
        tabName: tab.name,
        shareToken: tab.shareToken,
        currency: tab.currency,
        releaseVersion: null,
        releaseAnnouncedAt: null,
        actorUserId: draft.actorUserId,
        actorName: actor?.displayName ?? null,
        guestName: claim?.guestName ?? null,
        amountCents: payment?.amountCents ?? null,
        fromName: payment?.fromName ?? null,
        toName: payment?.toName ?? null,
        fromUserId: payment?.fromUserId ?? null,
        toUserId: payment?.toUserId ?? null,
      },
      draft.recipientUserId,
    ),
    tab,
  };
}

/** Announced releases, newest first, for `/whats-new`. */
export async function getAnnouncedReleases(
  limit = 50,
): Promise<Array<{ version: string; announcedAt: Date }>> {
  return db
    .select({ version: releases.version, announcedAt: releases.announcedAt })
    .from(releases)
    .orderBy(desc(releases.announcedAt), desc(releases.id))
    .limit(limit);
}

// Admin reports: aggregate reads for the signed admin API (see src/lib/admin-reports.ts).

const DAY_MS = 24 * 60 * 60 * 1000;

/** `count(*) filter (where …)`, for several counts over one table in one query. */
const countWhere = (condition: SQL | undefined) =>
  sql<number>`count(*) filter (where ${condition})`.mapWith(Number);

export interface AdminOverviewCounts {
  accounts: { total: number; week: number; month: number };
  /** Accounts signed in on any device: those with an unexpired session. */
  activeAccounts: number;
  googleConnections: number;
  tabs: { total: number; week: number; month: number };
  /** People on tabs by state, as `participantState` decides it. */
  people: { linked: number; invited: number; guest: number };
  receipts: number;
  payments: number;
}

/** Platform-wide counts at `now`, a handful of queries with no per-tab loops. */
export async function getAdminOverviewCounts(now = new Date()): Promise<AdminOverviewCounts> {
  const weekAgo = new Date(now.getTime() - 7 * DAY_MS);
  const monthAgo = new Date(now.getTime() - 30 * DAY_MS);
  const windows = (createdAt: typeof users.createdAt | typeof events.createdAt) => ({
    total: count(),
    week: countWhere(gte(createdAt, weekAgo)),
    month: countWhere(gte(createdAt, monthAgo)),
  });
  // Mirrors `participantState` in src/lib/participants.ts.
  const invited = and(
    isNull(participants.userId),
    or(
      isNotNull(participants.invitedUserId),
      and(isNotNull(participants.email), isNotNull(participants.invitedAt)),
    ),
  );

  const [[accounts], [active], [google], [tabs], [people], [receipts], [paid]] = await Promise.all([
    db.select(windows(users.createdAt)).from(users),
    db
      .select({ n: countDistinct(sessions.userId) })
      .from(sessions)
      .where(gt(sessions.expiresAt, now)),
    db.select({ n: count() }).from(userIdentities).where(eq(userIdentities.provider, "google")),
    db.select(windows(events.createdAt)).from(events),
    db
      .select({
        linked: countWhere(isNotNull(participants.userId)),
        invited: countWhere(invited),
        guest: countWhere(and(isNull(participants.userId), sql`not (${invited})`)),
      })
      .from(participants),
    db.select({ n: count() }).from(expenses),
    db.select({ n: count() }).from(payments),
  ]);

  return {
    accounts,
    activeAccounts: active.n,
    googleConnections: google.n,
    tabs,
    people,
    receipts: receipts.n,
    payments: paid.n,
  };
}

export interface AdminAccountRow {
  displayName: string;
  username: string;
  email: string;
  createdAt: Date;
  /** Has an unexpired session, as `getAdminOverviewCounts` counts it. */
  active: boolean;
  /** Has a Google account connected. */
  google: boolean;
  /** Tabs the account owns or is linked to, each once: what its `/tabs` lists. */
  tabs: number;
}

export interface AdminAccountsPage {
  /** Every account, not just this page. */
  total: number;
  rows: AdminAccountRow[];
  hasMore: boolean;
}

/** One page of every account, newest first (ties by newest id). */
export async function getAdminAccountsPage(
  { limit, offset }: { limit: number; offset: number },
  now = new Date(),
): Promise<AdminAccountsPage> {
  const activeUsers = db
    .selectDistinct({ userId: sessions.userId })
    .from(sessions)
    .where(gt(sessions.expiresAt, now))
    .as("active_users");
  const [rows, [{ total }]] = await Promise.all([
    db
      .select({
        displayName: users.displayName,
        username: users.username,
        email: users.email,
        createdAt: users.createdAt,
        active: sql<boolean>`${activeUsers.userId} is not null`,
        google: sql<boolean>`${userIdentities.id} is not null`,
        // `union` drops the repeat when an owner is also on their own tab.
        tabs: sql<number>`(select count(*) from (
          select ${events.id} from ${events} where ${events.ownerId} = ${users.id}
          union
          select ${participants.eventId} from ${participants} where ${participants.userId} = ${users.id}
        ) as account_tabs)`.mapWith(Number),
      })
      .from(users)
      .leftJoin(activeUsers, eq(activeUsers.userId, users.id))
      // At most one Google identity per account, so this adds no rows.
      .leftJoin(
        userIdentities,
        and(eq(userIdentities.userId, users.id), eq(userIdentities.provider, "google")),
      )
      .orderBy(desc(users.createdAt), desc(users.id))
      .limit(limit + 1)
      .offset(offset),
    db.select({ total: count() }).from(users),
  ]);
  return {
    total,
    rows: rows.slice(0, limit),
    hasMore: rows.length > limit,
  };
}

export interface AdminTabRow {
  name: string;
  shareToken: string;
  createdAt: Date;
  currency: string;
  /** Null when the owner's account is gone. */
  ownerUsername: string | null;
  people: number;
  receipts: number;
  /** Sum of the tab's receipt totals, in its currency's minor unit. */
  totalCents: number;
}

export interface AdminTabsPage {
  /** Every tab on the platform, not just this page. */
  total: number;
  rows: AdminTabRow[];
  hasMore: boolean;
}

/** One page of every tab, newest first (ties by newest id). */
export async function getAdminTabsPage({
  limit,
  offset,
}: {
  limit: number;
  offset: number;
}): Promise<AdminTabsPage> {
  const [rows, [{ total }]] = await Promise.all([
    db
      .select({
        name: events.name,
        shareToken: events.shareToken,
        createdAt: events.createdAt,
        currency: events.currency,
        ownerUsername: users.username,
        people:
          sql<number>`(select count(*) from ${participants} where ${participants.eventId} = ${events.id})`.mapWith(
            Number,
          ),
        receipts:
          sql<number>`(select count(*) from ${expenses} where ${expenses.eventId} = ${events.id})`.mapWith(
            Number,
          ),
        totalCents:
          sql<number>`(select coalesce(sum(${expenses.totalCents}), 0) from ${expenses} where ${expenses.eventId} = ${events.id})`.mapWith(
            Number,
          ),
      })
      .from(events)
      .leftJoin(users, eq(users.id, events.ownerId))
      .orderBy(desc(events.createdAt), desc(events.id))
      .limit(limit + 1)
      .offset(offset),
    db.select({ total: count() }).from(events),
  ]);
  return {
    total,
    rows: rows.slice(0, limit),
    hasMore: rows.length > limit,
  };
}
