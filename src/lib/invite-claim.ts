/**
 * Linking an account to the participant it was invited as, through the invite
 * link or by the invited email. A conflict never blocks sign-in: it is logged,
 * and an invite link also reports it on the event page.
 */
import { and, asc, eq, isNotNull, isNull } from "drizzle-orm";
import { db } from "@/db";
import { events, participants, users } from "@/db/schema";
import { eventErrorPath, type EventErrorCode } from "./event-errors";
import { linkAccountToParticipant, ParticipantError } from "./participants";

/** The dashboard of the event a participant belongs to. */
export async function invitedEventPath(participantId: number): Promise<string | null> {
  const [row] = await db
    .select({ shareToken: events.shareToken })
    .from(participants)
    .innerJoin(events, eq(participants.eventId, events.id))
    .where(eq(participants.id, participantId));
  return row ? `/e/${row.shareToken}` : null;
}

/** Link, or log why not. Returns the reason for a conflict, which is never thrown. */
async function tryLink(participantId: number, userId: number): Promise<EventErrorCode | null> {
  try {
    await linkAccountToParticipant(participantId, userId);
    return null;
  } catch (e) {
    if (!(e instanceof ParticipantError)) throw e;
    console.warn(
      `[auth] participant not linked: participant=${participantId} user=${userId} reason=${e.code}`,
    );
    return e.code;
  }
}

/**
 * Link the account. If that fails and the person is headed to the invited
 * event (no `next`, or a `next` naming its dashboard), returns the URL that
 * shows why; otherwise null, and the caller redirects as usual. `next` must
 * already have been through `safeNextPath`.
 */
export async function claimInvite(
  participantId: number,
  userId: number,
  next: string | null,
): Promise<string | null> {
  const refused = await tryLink(participantId, userId);
  if (!refused) return null;
  const path = await invitedEventPath(participantId);
  if (!path || (next && next.split(/[?#]/)[0] !== path)) return null;
  // Built from the stored token, not from `next`.
  return eventErrorPath(path.slice("/e/".length), "link", refused);
}

/**
 * Link every invitation sent to the account's email, on one event or on all of
 * them. Every way of creating an account proves its email, so matching on it is
 * as good as the emailed link. Guests who only have an email on file were never
 * invited and stay as they are. Returns how many were linked.
 */
export async function linkInvitesByEmail(userId: number, eventId?: number): Promise<number> {
  const invites = await db
    .select({ id: participants.id })
    .from(participants)
    .innerJoin(users, eq(users.email, participants.email))
    .where(
      and(
        eq(users.id, userId),
        isNull(participants.userId),
        isNotNull(participants.invitedAt),
        eventId == null ? undefined : eq(participants.eventId, eventId),
      ),
    )
    .orderBy(asc(participants.id));

  let linked = 0;
  for (const { id } of invites) {
    if (!(await tryLink(id, userId))) linked += 1;
  }
  return linked;
}
