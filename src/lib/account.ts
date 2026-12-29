import { and, eq, isNotNull, ne, or, sql } from "drizzle-orm";
import { db } from "@/db";
import {
  authTokens,
  events,
  NOTIFICATION_CATEGORIES,
  notificationPreferences,
  participants,
  paymentHandles,
  sessions,
  userIdentities,
  users,
} from "@/db/schema";
import { isValidDisplayName, isValidUsername, normalizeUsername } from "@/lib/account-rules";
import { isPresetSlug } from "@/lib/avatar-presets";
import { presetValue } from "@/lib/avatars";
import { isCurrencyCode } from "@/lib/currency";
import type { ChannelPrefs } from "@/lib/notification-prefs";
import {
  isPaymentService,
  parsePaymentHandle,
  type PaymentHandleResult,
} from "@/lib/payment-handle-rules";

/** Error codes the account page maps to copy (`/account?error=<code>`). */
export type ProfileError =
  | "display_name_required"
  | "username_invalid"
  | "username_taken"
  | "avatar_invalid";

export type ProfileResult = { ok: true } | { ok: false; error: ProfileError };

export interface ProfileInput {
  displayName: string;
  username: string;
  /** `""` for the generated identicon, or a preset slug. */
  avatar: string;
}

/** True when a Postgres error (possibly wrapped by drizzle) is a unique violation on `constraint`. */
export function isUniqueViolation(err: unknown, constraint: string): boolean {
  for (let e: unknown = err; e && typeof e === "object"; e = (e as { cause?: unknown }).cause) {
    const { code, constraint_name } = e as { code?: unknown; constraint_name?: unknown };
    if (code === "23505") return constraint_name === constraint;
  }
  return false;
}

/**
 * Save the user's display name, username, and picture together. The unique
 * index on `username` decides whether a new username is free, so saving one's
 * own unchanged username never reports it as taken.
 */
export async function updateProfile(userId: number, input: ProfileInput): Promise<ProfileResult> {
  const displayName = input.displayName.trim();
  if (!isValidDisplayName(displayName)) return { ok: false, error: "display_name_required" };

  const username = normalizeUsername(input.username);
  if (!isValidUsername(username)) return { ok: false, error: "username_invalid" };

  let avatar: string | null = null;
  if (input.avatar !== "") {
    if (!isPresetSlug(input.avatar)) return { ok: false, error: "avatar_invalid" };
    avatar = presetValue(input.avatar);
  }

  try {
    await db.update(users).set({ displayName, username, avatar }).where(eq(users.id, userId));
  } catch (err) {
    if (isUniqueViolation(err, "users_username_unique")) {
      return { ok: false, error: "username_taken" };
    }
    throw err;
  }
  return { ok: true };
}

/**
 * Set the currency new tabs start in. Existing tabs keep theirs. Returns
 * false, changing nothing, for a code outside the supported list.
 */
export async function updateDefaultCurrency(userId: number, currency: string): Promise<boolean> {
  if (!isCurrencyCode(currency)) return false;
  await db.update(users).set({ currency }).where(eq(users.id, userId));
  return true;
}

/** Disconnect the user's Google account. Sessions and the email link keep working. */
export async function disconnectGoogle(userId: number): Promise<void> {
  await db
    .delete(userIdentities)
    .where(and(eq(userIdentities.userId, userId), eq(userIdentities.provider, "google")));
}

/** End every session of this user except the one making the request. */
export async function signOutOtherSessions(
  userId: number,
  currentTokenHash: string,
): Promise<void> {
  await db
    .delete(sessions)
    .where(and(eq(sessions.userId, userId), ne(sessions.tokenHash, currentTokenHash)));
}

/**
 * Save the user's notification settings: for each known category present in
 * `prefs`, whether to tell them in the app and by email. Anything else in
 * `prefs` is ignored, so a tampered form can't write other keys.
 */
export async function updateNotificationPreferences(
  userId: number,
  prefs: Partial<Record<string, ChannelPrefs>>,
): Promise<void> {
  const rows = NOTIFICATION_CATEGORIES.flatMap((category) => {
    const chosen = Object.hasOwn(prefs, category) ? prefs[category] : undefined;
    return chosen ? [{ userId, category, inApp: chosen.inApp, email: chosen.email }] : [];
  });
  if (rows.length === 0) return;
  await db
    .insert(notificationPreferences)
    .values(rows)
    .onConflictDoUpdate({
      target: [notificationPreferences.userId, notificationPreferences.category],
      set: { inApp: sql`excluded.in_app`, email: sql`excluded.email` },
    });
}

/** Save how the user likes to be paid, replacing their handle for the same service. */
export async function savePaymentHandle(
  userId: number,
  input: { service: string; label: string; handle: string },
): Promise<PaymentHandleResult> {
  const result = parsePaymentHandle(input);
  if (!result.ok) return result;
  const { service, label, handle } = result.value;
  await db
    .insert(paymentHandles)
    .values({ userId, service, label, handle })
    .onConflictDoUpdate({
      target: [paymentHandles.userId, paymentHandles.service],
      set: { label, handle },
    });
  return result;
}

/** Remove the user's handle for `service`. An unknown service removes nothing. */
export async function removePaymentHandle(userId: number, service: string): Promise<void> {
  if (!isPaymentService(service)) return;
  await db
    .delete(paymentHandles)
    .where(and(eq(paymentHandles.userId, userId), eq(paymentHandles.service, service)));
}

/** The tabs an account owns, as the account page lists them for deletion. */
export async function ownedTabsFor(userId: number) {
  return db
    .select({ id: events.id, name: events.name, shareToken: events.shareToken })
    .from(events)
    .where(eq(events.ownerId, userId))
    .orderBy(events.createdAt);
}

/** True when a Postgres error (possibly wrapped by drizzle) is a foreign-key violation on `constraint`. */
export function isForeignKeyViolation(err: unknown, constraint: string): boolean {
  for (let e: unknown = err; e && typeof e === "object"; e = (e as { cause?: unknown }).cause) {
    const { code, constraint_name } = e as { code?: unknown; constraint_name?: unknown };
    if (code === "23503") return constraint_name === constraint;
  }
  return false;
}

export const OWNER_CONSTRAINT = "events_owner_id_users_id_fk";

export type DeleteAccountResult =
  | { ok: true }
  | { ok: false; error: "owns_tabs" | "username_mismatch" };

/**
 * Permanently delete the account. The typed username must match after
 * lowercasing. A tab the account owns blocks the delete, both by a check
 * up front and by the `RESTRICT` foreign key, which catches a tab created
 * mid-flight. Participants keep their place on other tabs as guests, with
 * the display name and no email or invitation; no amount changes, and
 * deletion does not touch `lastActivityAt` (see AGENTS.md).
 */
export async function deleteAccount(
  userId: number,
  typedUsername: string,
): Promise<DeleteAccountResult> {
  const [user] = await db
    .select({
      email: users.email,
      username: users.username,
      displayName: users.displayName,
    })
    .from(users)
    .where(eq(users.id, userId));
  if (!user) throw new Error(`No account ${userId}`);
  if (normalizeUsername(typedUsername) !== user.username) {
    return { ok: false, error: "username_mismatch" };
  }
  if ((await ownedTabsFor(userId)).length > 0) return { ok: false, error: "owns_tabs" };

  try {
    await db.transaction(async (tx) => {
      // Linked participants stay on their tabs as guests, named as they were.
      await tx
        .update(participants)
        .set({ name: user.displayName, email: null })
        .where(eq(participants.userId, userId));
      // Invitations to the account, or to its email, become guests.
      await tx
        .update(participants)
        .set({ invitedUserId: null, invitedAt: null, email: null })
        .where(
          or(
            eq(participants.invitedUserId, userId),
            and(eq(participants.email, user.email), isNotNull(participants.invitedAt)),
          ),
        );
      await tx.delete(authTokens).where(eq(authTokens.email, user.email));
      // Cascades and set-nulls across the schema run here.
      await tx.delete(users).where(eq(users.id, userId));
    });
  } catch (err) {
    if (isForeignKeyViolation(err, OWNER_CONSTRAINT)) return { ok: false, error: "owns_tabs" };
    throw err;
  }
  return { ok: true };
}
