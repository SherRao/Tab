"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { users } from "@/db/schema";
import {
  appBaseUrl,
  clearSignupToken,
  consumeLoginToken,
  createLoginToken,
  createSession,
  loginTokenRateOk,
  readSignupToken,
  safeNextPath,
  destroySession,
  findUserByEmail,
  normalizeEmail,
} from "./auth";
import {
  isValidDisplayName,
  isValidEmail,
  isValidUsername,
  normalizeUsername,
} from "./account-rules";
import { isUniqueViolation } from "./account";
import { linkAccountToParticipant, ParticipantError } from "./participants";
import { sendEmail } from "./email";
import { signInEmail } from "@/content/en/email";

/** Append the return path, if any, to a URL that already has a query string. */
function withNext(url: string, next: string | null): string {
  return next ? `${url}&next=${encodeURIComponent(next)}` : url;
}

/**
 * Request a magic link. The response is identical whether or not the email
 * has an account, so account existence is not revealed.
 */
export async function requestSignInAction(formData: FormData) {
  const email = normalizeEmail(String(formData.get("email") ?? ""));
  const next = safeNextPath(String(formData.get("next") ?? ""));
  if (!isValidEmail(email)) {
    redirect("/signin?error=invalid");
  }

  // Throttle per email. When over the limit we skip sending but still return
  // the same "sent" response, so the throttle reveals nothing about the address.
  if (await loginTokenRateOk(email)) {
    let delivered = false;
    try {
      const token = await createLoginToken(email);
      delivered = await sendEmail({
        to: email,
        ...signInEmail({ url: withNext(`${appBaseUrl()}/auth/verify?token=${token}`, next), next }),
      });
    } catch (err) {
      // e.g. NEXT_APP_URL missing in production — surface it as a send failure.
      console.error("[auth] sign-in email failed", err);
    }
    // Sends happen for any valid address (account or not), so reporting a
    // delivery failure does not reveal whether an account exists.
    if (!delivered) {
      redirect(withNext("/signin?error=send", next));
    }
  }
  redirect(withNext("/signin?sent=1", next));
}

/**
 * Complete signup after following a magic link for an email without an
 * account. Consumes the token atomically, creates the user, signs them in,
 * and honors any invite binding on the token.
 */
export async function completeSignUpAction(formData: FormData): Promise<void> {
  // The token rides in an httpOnly cookie set at the verify step, not the URL (S10).
  const token = (await readSignupToken()) ?? "";
  const username = normalizeUsername(String(formData.get("username") ?? ""));
  const displayName = String(formData.get("displayName") ?? "").trim();
  const next = safeNextPath(String(formData.get("next") ?? ""));

  // Validation redirects keep the token in its cookie, so the person can retry
  // with a corrected field without requesting a new link.
  const retryUrl = (error: string) => withNext(`/auth/signup?error=${error}`, next);

  if (!isValidUsername(username)) {
    redirect(retryUrl("username"));
  }
  if (!isValidDisplayName(displayName)) {
    redirect(retryUrl("name"));
  }

  // Check username availability before consuming the token so the person can
  // retry with a different name without requesting a new link.
  const [nameTaken] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.username, username));
  if (nameTaken) {
    redirect(retryUrl("username"));
  }

  const consumed = await consumeLoginToken(token);
  await clearSignupToken();
  if (!consumed) {
    redirect("/signin?error=expired");
  }

  let user = await findUserByEmail(consumed.email);
  if (!user) {
    try {
      [user] = await db
        .insert(users)
        .values({ email: consumed.email, username, displayName })
        .returning();
    } catch (err) {
      const taken =
        isUniqueViolation(err, "users_email_unique") ||
        isUniqueViolation(err, "users_username_unique");
      if (!taken) throw err;
      // Someone registered this email or username mid-flight.
      const existing = await findUserByEmail(consumed.email);
      if (existing) {
        user = existing;
      } else {
        // Rare username race after token consumption; request a new link.
        redirect("/signin?error=expired");
      }
    }
  }
  if (!user) redirect("/signin?error=expired");

  await createSession(user.id);

  if (consumed.participantId != null) {
    try {
      await linkAccountToParticipant(consumed.participantId, user.id);
    } catch (e) {
      if (!(e instanceof ParticipantError)) throw e;
      // Claim conflicts are non-fatal; the person still gets signed in.
      console.warn(
        `[auth] participant not linked: participant=${consumed.participantId} user=${user.id} reason=${e.code}`,
      );
    }
  }

  revalidatePath("/", "layout");
  redirect(next || "/tabs");
}

export async function signOutAction(): Promise<void> {
  await destroySession();
  revalidatePath("/", "layout");
  redirect("/");
}
