import { and, eq, isNull } from "drizzle-orm";
import { db } from "@/db";
import {
  events,
  notifications,
  participantClaims,
  releases,
  type NotificationType,
} from "@/db/schema";
import { appBaseUrl } from "./auth";
import { sendEmail } from "./email";
import type { Transfer } from "./ledger";
import { categoryOf } from "./notification-prefs";
import { getNotificationContext, getPreferencesFor, type NotificationDraft } from "./queries";
import { notificationEmail } from "@/content/en/email";

/**
 * Who hears about a recorded payment: the accounts linked to its sender and
 * recipient, never the account that recorded it, each once.
 */
export function paymentRecipients({
  fromUserId,
  toUserId,
  actorUserId,
}: {
  fromUserId: number | null;
  toUserId: number | null;
  actorUserId: number;
}): number[] {
  const ids = [fromUserId, toUserId].filter((id): id is number => id != null && id !== actorUserId);
  return [...new Set(ids)];
}

/**
 * Who hears that a tab is ready: the accounts linked to someone who pays or is
 * paid in the suggested transfers, never the account that marked it.
 */
export function tabReadyRecipients({
  transfers,
  participants,
  actorUserId,
}: {
  transfers: Transfer[];
  participants: { id: number; userId: number | null }[];
  actorUserId: number;
}): number[] {
  const involved = new Set(transfers.flatMap((t) => [t.fromId, t.toId]));
  return participants
    .filter((p) => involved.has(p.id))
    .map((p) => p.userId)
    .filter((id): id is number => id != null && id !== actorUserId);
}

/** The anchor of a release on `/whats-new`: `release-0-16-0` for 0.16.0. */
export function releaseAnchor(version: string): string {
  return `release-${version.replace(/[^0-9A-Za-z-]/g, "-")}`;
}

/** Where a release is on `/whats-new`. */
export function whatsNewPath(version: string): string {
  return `/whats-new#${releaseAnchor(version)}`;
}

/**
 * Where opening a notification lands: a release on `/whats-new`; on its tab,
 * a waiting claim request at the claim requests, a payment or a tab that's
 * ready or about to settle itself on the Settle up tab, anything else the top.
 * A notification whose target is gone opens the notifications page.
 */
export function notificationPath(
  type: NotificationType,
  target: { shareToken: string | null; version?: string | null },
  waiting: boolean,
): string {
  if (type === "release") return target.version ? whatsNewPath(target.version) : "/whats-new";
  if (target.shareToken == null) return "/notifications";
  const eventPath = `/e/${target.shareToken}`;
  if (type === "claim_requested" && waiting) return `${eventPath}#claims`;
  if (type === "payment_recorded" || type === "tab_ready" || type === "tab_settling") {
    return `${eventPath}?view=settle`;
  }
  return eventPath;
}

function draftKey(d: NotificationDraft): string {
  return [d.type, d.recipientUserId, d.eventId, d.claimId ?? "", d.paymentId ?? ""].join(":");
}

/**
 * Tell each draft's recipient, in the app and by email, as their settings for
 * its category allow. Never notifies someone about their own action. Every
 * step catches and logs its own failure (types only, never addresses or
 * message text), so the write that caused it always stands.
 */
export async function notify(drafts: NotificationDraft[]): Promise<void> {
  const unique = [
    ...new Map(
      drafts.filter((d) => d.recipientUserId !== d.actorUserId).map((d) => [draftKey(d), d]),
    ).values(),
  ];
  if (unique.length === 0) return;

  let prefs;
  try {
    prefs = await getPreferencesFor(unique.map((d) => d.recipientUserId));
  } catch (err) {
    console.error("[notify] reading preferences failed", err);
    return;
  }
  const channels = (d: NotificationDraft) => prefs.get(d.recipientUserId)?.[categoryOf(d.type)];

  const inApp = unique.filter((d) => channels(d)?.inApp);
  if (inApp.length > 0) {
    try {
      await db.insert(notifications).values(
        inApp.map((d) => ({
          userId: d.recipientUserId,
          type: d.type,
          eventId: d.eventId,
          actorUserId: d.actorUserId,
          claimId: d.claimId ?? null,
          paymentId: d.paymentId ?? null,
        })),
      );
    } catch (err) {
      console.error("[notify] saving notifications failed", err);
    }
  }

  for (const draft of unique.filter((d) => channels(d)?.email)) {
    await sendNotificationEmail(draft);
  }
}

async function sendNotificationEmail(draft: NotificationDraft): Promise<void> {
  try {
    const context = await getNotificationContext(draft);
    if (!context) return;
    const base = appBaseUrl();
    const sent = await sendEmail({
      to: context.recipientEmail,
      ...notificationEmail(context, {
        // A new claim request is pending when the email goes out.
        eventUrl: base + notificationPath(draft.type, context.tab, true),
        settingsUrl: `${base}/account#notifications`,
      }),
    });
    if (!sent) console.error(`[notify] ${draft.type} email not sent`);
  } catch (err) {
    console.error(`[notify] ${draft.type} email failed`, err);
  }
}

/** A decided claim no longer needs its owner: mark its request notifications read. */
export async function markClaimNotificationsRead(claimId: number): Promise<void> {
  try {
    await db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(
        and(
          eq(notifications.claimId, claimId),
          eq(notifications.type, "claim_requested"),
          isNull(notifications.readAt),
        ),
      );
  } catch (err) {
    console.error("[notify] marking claim notifications read failed", err);
  }
}

/** A tab back in draft is no longer ready: mark those notifications read. */
export async function markTabReadyNotificationsRead(eventId: number): Promise<void> {
  try {
    await db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(
        and(
          eq(notifications.eventId, eventId),
          eq(notifications.type, "tab_ready"),
          isNull(notifications.readAt),
        ),
      );
  } catch (err) {
    console.error("[notify] marking tab ready notifications read failed", err);
  }
}

/**
 * Mark one of the user's notifications read and return where it leads, or
 * null when the user has no notification with that id (nothing changes).
 */
export async function openNotification(userId: number, id: number): Promise<string | null> {
  const [row] = await db
    .select({
      type: notifications.type,
      readAt: notifications.readAt,
      shareToken: events.shareToken,
      ownerId: events.ownerId,
      version: releases.version,
      claimStatus: participantClaims.status,
    })
    .from(notifications)
    .leftJoin(events, eq(notifications.eventId, events.id))
    .leftJoin(releases, eq(notifications.releaseId, releases.id))
    .leftJoin(participantClaims, eq(notifications.claimId, participantClaims.id))
    .where(and(eq(notifications.id, id), eq(notifications.userId, userId)));
  if (!row) return null;
  if (row.readAt == null) {
    await db
      .update(notifications)
      .set({ readAt: new Date() })
      .where(and(eq(notifications.id, id), eq(notifications.userId, userId)));
  }
  const waiting = row.claimStatus === "pending" && row.ownerId === userId;
  return notificationPath(row.type, row, waiting);
}

/** Mark every unread notification of the user read. Waiting claims keep waiting. */
export async function markAllNotificationsRead(userId: number): Promise<void> {
  await db
    .update(notifications)
    .set({ readAt: new Date() })
    .where(and(eq(notifications.userId, userId), isNull(notifications.readAt)));
}
