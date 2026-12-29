import {
  and,
  count,
  desc,
  eq,
  ilike,
  isNotNull,
  isNull,
  max,
  ne,
  or,
  sql,
  type SQL,
} from "drizzle-orm";
import { alias } from "drizzle-orm/pg-core";
import { db } from "@/db";
import { events, participants, users } from "@/db/schema";
import { isUniqueViolation } from "./account";
import { isValidEmail } from "./account-rules";
import type { EventErrorCode } from "./event-errors";
import {
  compareFamiliarity,
  parsePeopleQuery,
  rankMatches,
  type PeopleQuery,
} from "./people-match";
import { touchEvent } from "./tab-activity";

export type ParticipantRow = typeof participants.$inferSelect;

/** The database or an open transaction. */
type Connection = Pick<typeof db, "select" | "insert" | "update">;

export type ParticipantState = "linked" | "invited" | "guest";

/** One entry of the shared "add people" payload used by create + add flows. */
export interface CreateParticipantEntry {
  mode: "account" | "guest" | "invite";
  userId?: number;
  name?: string;
  email?: string;
}

type InvitationFields = Pick<ParticipantRow, "userId" | "invitedUserId" | "email" | "invitedAt">;

export function participantState(p: InvitationFields): ParticipantState {
  if (p.userId != null) return "linked";
  if (p.invitedUserId != null || (p.email != null && p.invitedAt != null)) return "invited";
  return "guest";
}

/** An account as invitations address it: by id, or by its email. */
export interface Invitee {
  id: number;
  email: string;
}

/**
 * Whether a participant is an invitation this account may answer. Every way of
 * creating an account proves its email, so matching on it is safe. A guest who
 * only has an email on file was never invited. `invitationFor` is the same rule
 * in SQL.
 */
export function isInvitationFor(p: InvitationFields, account: Invitee): boolean {
  return (
    p.userId == null &&
    (p.invitedUserId === account.id || (p.invitedAt != null && p.email === account.email))
  );
}

/** `isInvitationFor` as a condition on `participants`. */
export function invitationFor(account: Invitee) {
  return and(
    isNull(participants.userId),
    or(
      eq(participants.invitedUserId, account.id),
      and(eq(participants.email, account.email), isNotNull(participants.invitedAt)),
    ),
  );
}

export interface AccountSuggestion {
  id: number;
  username: string;
  displayName: string;
  /** Stored picture choice (see `resolveAvatar`). */
  avatar: string | null;
}

const SEARCH_LIMIT = 8;
/** More than the chooser shows, because it hides the people already added. */
const SUGGESTION_LIMIT = 50;

const accountColumns = {
  id: users.id,
  username: users.username,
  displayName: users.displayName,
  avatar: users.avatar,
};

/**
 * Signed-in-only account search (matching and order: `people-match.ts`).
 * People who share a tab with the viewer are matched loosely, everyone else
 * strictly. Email is matched whole but never returned — returning addresses
 * would let any signed-in user enumerate every registered email.
 */
export async function searchAccounts(
  viewerId: number,
  query: string,
): Promise<AccountSuggestion[]> {
  const parsed = parsePeopleQuery(query);
  if (!parsed) return [];
  const [shared, strict] = await Promise.all([
    parsed.kind === "name" ? accountsSharingTabs(viewerId) : [],
    strictMatches(viewerId, parsed),
  ]);
  return rankMatches(parsed, shared, strict).slice(0, SEARCH_LIMIT).map(toSuggestion);
}

/** The accounts the viewer shares a tab with, most familiar first. */
export async function suggestAccounts(viewerId: number): Promise<AccountSuggestion[]> {
  const shared = await accountsSharingTabs(viewerId);
  return shared.toSorted(compareFamiliarity).slice(0, SUGGESTION_LIMIT).map(toSuggestion);
}

/** Only these fields may leave the server. */
function toSuggestion({ id, username, displayName, avatar }: AccountSuggestion): AccountSuggestion {
  return { id, username, displayName, avatar };
}

/** Everyone linked to a participant on a tab the viewer is also linked on. */
async function accountsSharingTabs(viewerId: number) {
  const viewer = alias(participants, "viewer");
  const rows = await db
    .select({
      ...accountColumns,
      sharedTabs: count(),
      newestSharedTab: max(events.createdAt),
    })
    .from(viewer)
    .innerJoin(
      participants,
      and(eq(participants.eventId, viewer.eventId), ne(participants.userId, viewerId)),
    )
    .innerJoin(users, eq(users.id, participants.userId))
    .innerJoin(events, eq(events.id, viewer.eventId))
    .where(eq(viewer.userId, viewerId))
    .groupBy(users.id);
  // `max` is typed nullable, but every group has at least one tab.
  return rows.map((row) => ({ ...row, newestSharedTab: row.newestSharedTab! }));
}

/**
 * Matches anyone may see: a whole email, part of a username, or the start of
 * a word in a display name.
 */
function strictMatches(viewerId: number, query: PeopleQuery): Promise<AccountSuggestion[]> {
  const { text } = query;
  const literal = text.replace(/[\\%_]/g, "\\$&");
  const matches =
    query.kind === "email"
      ? eq(users.email, text)
      : or(
          ilike(users.username, `%${literal}%`),
          ...(query.usernameOnly
            ? []
            : [`${literal}%`, `% ${literal}%`, `%-${literal}%`].map((pattern) =>
                ilike(users.displayName, pattern),
              )),
        );
  return (
    db
      .select(accountColumns)
      .from(users)
      .where(and(ne(users.id, viewerId), matches))
      // An exact username first, so the limit can't drop it. "C" orders
      // usernames the same way on every database, and as JavaScript does.
      .orderBy(desc(sql`${users.username} = ${text}`), sql`${users.username} collate "C"`)
      .limit(SEARCH_LIMIT)
  );
}

export type AddParticipantInput =
  | { mode: "account"; userId: number }
  | { mode: "guest"; name: string; email?: string }
  | { mode: "invite"; name: string; email: string };

/** Narrow a loose add-people entry to the strict input `addParticipant` validates. */
export function toAddParticipantInput(entry: CreateParticipantEntry): AddParticipantInput {
  if (entry.mode === "account") return { mode: "account", userId: Number(entry.userId) };
  if (entry.mode === "invite") {
    return { mode: "invite", name: String(entry.name ?? ""), email: String(entry.email ?? "") };
  }
  return {
    mode: "guest",
    name: String(entry.name ?? ""),
    email: entry.email ? String(entry.email) : undefined,
  };
}

export class ParticipantError extends Error {
  constructor(readonly code: EventErrorCode) {
    super(code);
  }
}

/**
 * Add a guest, or invite an account or an email address. Nobody is linked: an
 * invited person joins by accepting. Pass the transaction as `conn` when the
 * event is created in one.
 */
export async function addParticipant(
  eventId: number,
  input: AddParticipantInput,
  conn: Connection = db,
): Promise<ParticipantRow> {
  if (input.mode === "account") {
    const [user] = await conn.select().from(users).where(eq(users.id, input.userId));
    if (!user) throw new ParticipantError("account_not_found");
    const [existing] = await conn
      .select({ id: participants.id })
      .from(participants)
      .where(
        and(
          eq(participants.eventId, eventId),
          or(eq(participants.userId, user.id), invitationFor(user)),
        ),
      );
    if (existing) throw new ParticipantError("account_already_in_event");
    const [row] = await conn
      .insert(participants)
      .values({ eventId, name: user.displayName, invitedUserId: user.id, invitedAt: new Date() })
      .returning();
    return row;
  }

  const name = input.name.trim();
  if (!name) throw new ParticipantError("name_required");

  if (input.mode === "guest") {
    const email = input.email?.trim().toLowerCase() || undefined;
    if (email) await assertUsableEmail(eventId, email, conn);
    const [row] = await conn
      .insert(participants)
      .values({ eventId, name, email: email ?? null })
      .returning();
    return row;
  }

  const email = input.email.trim().toLowerCase();
  await assertUsableEmail(eventId, email, conn);
  // Only invited accounts: refusing a linked one would tell whose address it is.
  const [invited] = await conn
    .select({ id: participants.id })
    .from(participants)
    .innerJoin(users, eq(users.id, participants.invitedUserId))
    .where(and(eq(participants.eventId, eventId), eq(users.email, email)));
  if (invited) throw new ParticipantError("account_already_in_event");
  const [row] = await conn
    .insert(participants)
    .values({ eventId, name, email, invitedAt: new Date() })
    .returning();
  return row;
}

/** Put a tab's creator on it, linked at once. Anyone else is invited: see `addParticipant`. */
export async function addCreator(
  eventId: number,
  creator: { id: number; displayName: string },
): Promise<void> {
  await db.insert(participants).values({ eventId, name: creator.displayName, userId: creator.id });
}

export async function findLinkedParticipant(
  eventId: number,
  userId: number,
  conn: Connection = db,
) {
  const [row] = await conn
    .select()
    .from(participants)
    .where(and(eq(participants.eventId, eventId), eq(participants.userId, userId)));
  return row ?? null;
}

/** Throws unless `email` is well formed and not yet on the event. */
async function assertUsableEmail(eventId: number, email: string, conn: Connection) {
  if (!isValidEmail(email)) throw new ParticipantError("invalid_email");
  const [dupe] = await conn
    .select({ id: participants.id })
    .from(participants)
    .where(and(eq(participants.eventId, eventId), eq(participants.email, email)));
  if (dupe) throw new ParticipantError("email_already_invited");
}

/** An open transaction. */
type Transaction = Parameters<Parameters<typeof db.transaction>[0]>[0];

/** What an invitation leaves behind once it is accepted, declined, or retired. */
export const NO_INVITATION = { invitedUserId: null, email: null, invitedAt: null };

/**
 * The account, locked until the transaction ends. Whatever links an account
 * takes this first, so two links at once can't deadlock over each other's rows.
 */
export async function lockAccount(userId: number, tx: Transaction): Promise<Invitee> {
  const [account] = await tx
    .select({ id: users.id, email: users.email })
    .from(users)
    .where(eq(users.id, userId))
    .for("no key update");
  if (!account) throw new ParticipantError("account_not_found");
  return account;
}

/**
 * Link a locked account to the unlinked participant matching `condition`, and
 * turn its other invitations on the tab into guests. Returns false when
 * nothing matched.
 */
export async function linkAccount(
  eventId: number,
  account: Invitee,
  condition: SQL | undefined,
  tx: Transaction,
): Promise<boolean> {
  let linked;
  try {
    linked = await tx
      .update(participants)
      .set({ userId: account.id, ...NO_INVITATION })
      .where(and(eq(participants.eventId, eventId), isNull(participants.userId), condition))
      .returning({ id: participants.id });
  } catch (e) {
    if (isUniqueViolation(e, "participants_user_unique")) {
      throw new ParticipantError("already_participate");
    }
    throw e;
  }
  if (linked.length === 0) return false;
  await tx
    .update(participants)
    .set(NO_INVITATION)
    .where(and(eq(participants.eventId, eventId), invitationFor(account)));
  await touchEvent(eventId, tx);
  return true;
}

/**
 * Link the account whose claim on a guest was approved. An invited participant
 * can't be claimed: only the person invited may join as them.
 */
export async function linkClaimedGuest(
  participantId: number,
  userId: number,
  tx: Transaction,
): Promise<void> {
  const account = await lockAccount(userId, tx);
  // Locked, so the guest can't change state before the link below.
  const [participant] = await tx
    .select()
    .from(participants)
    .where(eq(participants.id, participantId))
    .for("update");
  if (!participant) throw new ParticipantError("participant_not_found");
  if (participant.userId === userId) return;
  if (participant.userId != null) throw new ParticipantError("already_linked");
  if (participantState(participant) === "invited") throw new ParticipantError("cannot_claim");
  await linkAccount(participant.eventId, account, eq(participants.id, participantId), tx);
}

export async function getEventOwnerId(eventId: number): Promise<number | null> {
  const [event] = await db
    .select({ ownerId: events.ownerId })
    .from(events)
    .where(eq(events.id, eventId));
  return event?.ownerId ?? null;
}
