/**
 * Linking a new session's account to the participant it was invited as. A
 * conflict never blocks sign-in: it is logged and reported on the event page.
 */
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { events, participants } from "@/db/schema";
import { eventErrorPath } from "./event-errors";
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
  try {
    await linkAccountToParticipant(participantId, userId);
    return null;
  } catch (e) {
    if (!(e instanceof ParticipantError)) throw e;
    console.warn(
      `[auth] participant not linked: participant=${participantId} user=${userId} reason=${e.code}`,
    );
    const path = await invitedEventPath(participantId);
    if (!path || (next && next.split(/[?#]/)[0] !== path)) return null;
    // Built from the stored token, not from `next`.
    return eventErrorPath(path.slice("/e/".length), "link", e.code);
  }
}
