import { and, asc, eq, gt, lte, sql } from "drizzle-orm";
import { db } from "@/db";
import { notificationPreferences, releases, users } from "@/db/schema";
import { EMAIL_BATCH_MAX, sendEmailBatch } from "@/lib/email";
import { DEFAULT_PREFERENCES } from "@/lib/notification-prefs";

/** Batches of release email sent per call; the workflow calls again while `in_progress`. */
export const EMAIL_ROUNDS_PER_CALL = 5;

/** The finished release email, the same for every recipient (see `releaseEmail`). */
export interface ReleaseEmailContent {
  subject: string;
  text: string;
  html: string;
}

export type AnnounceResult =
  /** Recorded, and every opted-in account has been emailed. */
  | { status: "done"; notified: number; emailed: number }
  /** Recorded; more release email remains for the next call. */
  | { status: "in_progress"; notified: number; emailed: number }
  /** Another call is sending this release's email right now. */
  | { status: "busy"; notified: number }
  /** Resend rejected a batch; the cursor stays before it, so a retry resends it with the same key. */
  | { status: "email_failed"; notified: number; emailed: number };

const LOCK_NOT_AVAILABLE = "55P03";

class ReleaseBusy extends Error {}

function isLockNotAvailable(err: unknown): boolean {
  for (let e: unknown = err; e instanceof Error; e = e.cause) {
    if ((e as { code?: unknown }).code === LOCK_NOT_AVAILABLE) return true;
  }
  return false;
}

/**
 * Announces a release once, however often or concurrently it's called.
 *
 * 1. Records the version and, in the same transaction, gives one `release`
 *    notification to every account whose Tab updates in-app setting is on.
 *    A version already recorded adds nothing.
 * 2. Emails accounts whose Tab updates email setting is on and that existed
 *    when it was recorded, in id order from the release's cursor: up to
 *    `EMAIL_ROUNDS_PER_CALL` batches per call, each with the idempotency key
 *    `release-<version>-<cursor>`, the cursor advanced after each batch.
 *
 * The caller checks that the version is deployed and has notes, and passes
 * the finished email; this adds only each recipient's address. It never logs
 * an address.
 */
export async function announceRelease(
  version: string,
  { email }: { email: ReleaseEmailContent },
): Promise<AnnounceResult> {
  const defaults = DEFAULT_PREFERENCES.releases;

  const notified = await db.transaction(async (tx) => {
    const [recorded] = await tx
      .insert(releases)
      .values({ version, announcedAt: new Date() })
      .onConflictDoNothing({ target: releases.version })
      .returning({ id: releases.id });
    if (!recorded) return 0;
    const inserted = await tx.execute(sql`
      INSERT INTO notifications (user_id, type, release_id, created_at)
      SELECT u.id, 'release', r.id, r.announced_at
      FROM users u
      CROSS JOIN releases r
      LEFT JOIN notification_preferences p ON p.user_id = u.id AND p.category = 'releases'
      WHERE r.id = ${recorded.id}
        AND u.created_at <= r.announced_at
        AND coalesce(p.in_app, ${defaults.inApp})
      ON CONFLICT DO NOTHING`);
    return inserted.count;
  });

  try {
    return await db.transaction(async (tx) => {
      let release: typeof releases.$inferSelect | undefined;
      try {
        [release] = await tx
          .select()
          .from(releases)
          .where(eq(releases.version, version))
          .for("update", { noWait: true });
      } catch (err) {
        if (isLockNotAvailable(err)) throw new ReleaseBusy();
        throw err;
      }
      if (!release) throw new Error(`Release ${version} was not recorded.`);
      if (release.emailsDoneAt) return { status: "done", notified, emailed: 0 };

      let cursor = release.emailCursor;
      let emailed = 0;
      for (let round = 0; round < EMAIL_ROUNDS_PER_CALL; round++) {
        const recipients = await tx
          .select({ id: users.id, email: users.email })
          .from(users)
          .leftJoin(
            notificationPreferences,
            and(
              eq(notificationPreferences.userId, users.id),
              eq(notificationPreferences.category, "releases"),
            ),
          )
          .where(
            and(
              gt(users.id, cursor),
              lte(users.createdAt, release.announcedAt),
              sql`coalesce(${notificationPreferences.email}, ${defaults.email})`,
            ),
          )
          .orderBy(asc(users.id))
          .limit(EMAIL_BATCH_MAX);

        if (recipients.length === 0) {
          await tx
            .update(releases)
            .set({ emailsDoneAt: new Date() })
            .where(eq(releases.id, release.id));
          return { status: "done", notified, emailed };
        }

        const sent = await sendEmailBatch(
          recipients.map((r) => ({ to: r.email, ...email })),
          { idempotencyKey: `release-${version}-${cursor}` },
        );
        if (!sent) {
          console.error(`[release] email batch failed for ${version} (count=${recipients.length})`);
          return { status: "email_failed", notified, emailed };
        }
        cursor = recipients[recipients.length - 1].id;
        await tx.update(releases).set({ emailCursor: cursor }).where(eq(releases.id, release.id));
        emailed += recipients.length;
      }
      return { status: "in_progress", notified, emailed };
    });
  } catch (err) {
    if (err instanceof ReleaseBusy) return { status: "busy", notified };
    throw err;
  }
}
