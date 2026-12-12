/** Which Tab account a Google account signs in to or joins. All linking rules live here. */
import { and, eq } from "drizzle-orm";
import { db } from "@/db";
import { userIdentities } from "@/db/schema";
import { createGoogleSignupToken, findUserByEmail, normalizeEmail } from "./auth";
import type { GoogleClaims, GoogleIntent } from "./google-oauth";

/** Codes the sign-in and account pages map to copy (`?error=<code>`). */
export type GoogleError = "google_unverified" | "google_in_use" | "google_already_connected";

export type GoogleOutcome =
  | { kind: "signIn"; userId: number }
  | { kind: "signUp"; token: string }
  | { kind: "connected" }
  | { kind: "error"; code: GoogleError };

const isGoogleAccount = (subject: string) =>
  and(eq(userIdentities.provider, "google"), eq(userIdentities.subject, subject));

/** The Tab user this Google account is connected to. */
async function findOwner(subject: string): Promise<number | null> {
  const [row] = await db
    .select({ userId: userIdentities.userId })
    .from(userIdentities)
    .where(isGoogleAccount(subject));
  return row?.userId ?? null;
}

/**
 * Connect, unless the Google account is taken or the user already has one.
 * The unique indexes decide, so two requests at once can't both win.
 */
export async function insertIdentity(
  userId: number,
  { subject, email }: Pick<GoogleClaims, "subject" | "email">,
): Promise<void> {
  await db
    .insert(userIdentities)
    .values({
      userId,
      provider: "google",
      subject,
      email: normalizeEmail(email),
    })
    .onConflictDoNothing();
}

async function resolveSignIn(claims: GoogleClaims): Promise<GoogleOutcome> {
  const owner = await findOwner(claims.subject);
  if (owner != null) {
    await db
      .update(userIdentities)
      .set({ email: normalizeEmail(claims.email) })
      .where(isGoogleAccount(claims.subject));
    return { kind: "signIn", userId: owner };
  }

  // Anyone can claim an address Google hasn't verified, so it proves nothing
  // about who owns the Tab account with that email.
  if (!claims.emailVerified) return { kind: "error", code: "google_unverified" };

  const user = await findUserByEmail(claims.email);
  if (!user) {
    return { kind: "signUp", token: await createGoogleSignupToken(claims.email, claims.subject) };
  }
  // A user who already has another Google account keeps it: the verified email
  // signs them in just as a link to it would.
  await insertIdentity(user.id, claims);
  return { kind: "signIn", userId: (await findOwner(claims.subject)) ?? user.id };
}

async function resolveConnect(claims: GoogleClaims, userId: number): Promise<GoogleOutcome> {
  await insertIdentity(userId, claims);
  const owner = await findOwner(claims.subject);
  if (owner === userId) return { kind: "connected" };
  return { kind: "error", code: owner == null ? "google_already_connected" : "google_in_use" };
}

/** Apply the linking rules to someone who just proved they own a Google account. */
export async function resolveGoogleSignIn(
  claims: GoogleClaims,
  intent: GoogleIntent,
): Promise<GoogleOutcome> {
  return intent.kind === "signin" ? resolveSignIn(claims) : resolveConnect(claims, intent.userId);
}
