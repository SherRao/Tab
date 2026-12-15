import { and, eq, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { events, participants, users } from "@/db/schema";
import { isValidEmail } from "./account-rules";
import type { EventErrorCode } from "./event-errors";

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

export function participantState(p: {
  userId: number | null;
  email: string | null;
  invitedAt: Date | null;
}): ParticipantState {
  if (p.userId != null) return "linked";
  if (p.email != null && p.invitedAt != null) return "invited";
  return "guest";
}

export interface AccountSuggestion {
  id: number;
  username: string;
  displayName: string;
  /** Stored picture choice (see `resolveAvatar`). */
  avatar: string | null;
}

/**
 * Signed-in-only account search: username substring or exact email. Email is
 * matched but never returned — the add-person UI only needs id/username/
 * displayName, and returning addresses would let any signed-in user enumerate
 * every registered email.
 */
export async function searchAccounts(query: string): Promise<AccountSuggestion[]> {
  const q = query.trim().toLowerCase();
  if (q.length < 2) return [];
  const rows = await db
    .select({
      id: users.id,
      username: users.username,
      displayName: users.displayName,
      avatar: users.avatar,
    })
    .from(users)
    .where(or(sql`${users.username} ilike ${"%" + q + "%"}`, eq(users.email, q)))
    .limit(8);
  return rows;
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

/** Pass the transaction as `conn` when the event is created in one. */
export async function addParticipant(
  eventId: number,
  input: AddParticipantInput,
  conn: Connection = db,
): Promise<ParticipantRow> {
  if (input.mode === "account") {
    const [user] = await conn.select().from(users).where(eq(users.id, input.userId));
    if (!user) throw new ParticipantError("account_not_found");
    const existing = await findLinkedParticipant(eventId, user.id, conn);
    if (existing) throw new ParticipantError("account_already_in_event");
    const [row] = await conn
      .insert(participants)
      .values({ eventId, name: user.displayName, userId: user.id })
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
  const [row] = await conn
    .insert(participants)
    .values({ eventId, name, email, invitedAt: new Date() })
    .returning();
  return row;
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

/**
 * Link an account to a participant ("merge"/claim primitive).
 * Idempotent for the same pairing; enforces one-account-per-event.
 */
export async function linkAccountToParticipant(
  participantId: number,
  userId: number,
  conn: Connection = db,
): Promise<void> {
  const [participant] = await conn
    .select()
    .from(participants)
    .where(eq(participants.id, participantId));
  if (!participant) throw new ParticipantError("participant_not_found");
  if (participant.userId === userId) return;

  if (participant.userId != null) {
    throw new ParticipantError("already_linked");
  }
  const existing = await findLinkedParticipant(participant.eventId, userId, conn);
  if (existing) throw new ParticipantError("already_participate");

  await conn
    .update(participants)
    .set({ userId, email: null, invitedAt: null })
    .where(eq(participants.id, participantId));
}

export async function getEventOwnerId(eventId: number): Promise<number | null> {
  const [event] = await db
    .select({ ownerId: events.ownerId })
    .from(events)
    .where(eq(events.id, eventId));
  return event?.ownerId ?? null;
}
