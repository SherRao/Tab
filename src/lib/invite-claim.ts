/**
 * Answering an invitation. Only the person invited can, on the tab: neither
 * signing in, nor following an emailed link, nor opening the tab accepts one.
 */
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { events, participants } from "@/db/schema";
import {
  findLinkedParticipant,
  invitationFor,
  linkAccount,
  lockAccount,
  NO_INVITATION,
  ParticipantError,
  type Invitee,
} from "./participants";
import { touchEvent } from "./tab-activity";

/** The dashboard of the event a participant belongs to. */
export async function invitedEventPath(participantId: number): Promise<string | null> {
  const [row] = await db
    .select({ shareToken: events.shareToken })
    .from(participants)
    .innerJoin(events, eq(participants.eventId, events.id))
    .where(eq(participants.id, participantId));
  return row ? `/e/${row.shareToken}` : null;
}

/** Put the invited account on the tab. Accepting twice is a harmless repeat. */
export async function acceptInvitation(
  eventId: number,
  participantId: number,
  userId: number,
): Promise<void> {
  await db.transaction(async (tx) => {
    const account = await lockAccount(userId, tx);
    const invitation = and(eq(participants.id, participantId), invitationFor(account));
    if (await linkAccount(eventId, account, invitation, tx)) return;
    const linked = await findLinkedParticipant(eventId, userId, tx);
    if (linked?.id === participantId) return;
    throw new ParticipantError(linked ? "already_participate" : "invitation_closed");
  });
}

/** Turn the invitation into a guest with the same name and money. */
export async function declineInvitation(
  eventId: number,
  participantId: number,
  account: Invitee,
): Promise<void> {
  const declined = await db
    .update(participants)
    .set(NO_INVITATION)
    .where(
      and(
        eq(participants.eventId, eventId),
        eq(participants.id, participantId),
        invitationFor(account),
      ),
    )
    .returning({ id: participants.id });
  if (declined.length > 0) await touchEvent(eventId);
}
