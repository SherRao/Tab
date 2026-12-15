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
  requireSession,
  safeNextPath,
  SIGNUP_TOKEN_PURPOSES,
  destroySession,
  findUserByEmail,
  normalizeEmail,
} from "./auth";
import { withNext } from "./sign-in-path";
import {
  isValidDisplayName,
  isValidEmail,
  isValidUsername,
  normalizeUsername,
} from "./account-rules";
import { isUniqueViolation, updateProfile } from "./account";
import { claimInvite } from "./invite-claim";
import { startGoogleRequest } from "./google-oauth";
import { insertIdentity } from "./oauth";
import { sendEmail } from "./email";
import { signInEmail } from "@/content/en/email";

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

/** Send the person to Google to sign in; its callback route finishes the job. */
export async function startGoogleSignInAction(formData: FormData): Promise<void> {
  const next = safeNextPath(String(formData.get("next") ?? ""));
  const url = await startGoogleRequest({ kind: "signin", next });
  redirect(url ?? withNext("/signin?error=google_failed", next));
}

/** The optional picture step a new account sees right after signup. */
const SIGNUP_PICTURE_PATH = "/auth/welcome";

/**
 * Complete signup after a magic link or a first Google sign-in, for an email
 * without an account. Consumes the token atomically, creates the user,
 * connects the Google account or honors the invite the token carries, and
 * signs them in.
 */
export async function completeSignUpAction(formData: FormData): Promise<void> {
  // The token rides in an httpOnly cookie, not the URL (S10). The verify step or
  // the Google callback set it.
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

  const consumed = await consumeLoginToken(token, SIGNUP_TOKEN_PURPOSES);
  await clearSignupToken();
  if (!consumed) {
    redirect("/signin?error=expired");
  }

  let user = await findUserByEmail(consumed.email);
  let created = false;
  if (!user) {
    try {
      [user] = await db
        .insert(users)
        .values({ email: consumed.email, username, displayName })
        .returning();
      created = true;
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

  if (consumed.googleSubject != null) {
    // A conflict means this Google account, or another one for this user, got
    // connected mid-flight; that connection stands.
    await insertIdentity(user.id, { subject: consumed.googleSubject, email: consumed.email });
  }

  await createSession(user.id);

  const notLinked =
    consumed.participantId != null
      ? await claimInvite(consumed.participantId, user.id, next)
      : null;

  revalidatePath("/", "layout");
  const destination = notLinked ?? (next || "/tabs");
  // A new account is offered a picture first; anyone else goes straight on.
  redirect(created ? withNext(SIGNUP_PICTURE_PATH, destination) : destination);
}

/**
 * Save the picture a new account picked on the optional step after signup.
 * Only the signed-in user's own row is written, and the name and username
 * come from the session, so the form carries just the picture and the
 * destination. Skipping this step never calls it.
 */
export async function chooseSignUpPictureAction(formData: FormData): Promise<void> {
  const next = safeNextPath(String(formData.get("next") ?? "")) ?? "/tabs";
  const user = await requireSession(SIGNUP_PICTURE_PATH);
  const result = await updateProfile(user.id, {
    displayName: user.displayName,
    username: user.username,
    avatar: String(formData.get("avatar") ?? ""),
  });
  if (!result.ok) redirect(withNext(`${SIGNUP_PICTURE_PATH}?error=picture`, next));

  revalidatePath("/", "layout");
  redirect(next);
}

export async function signOutAction(): Promise<void> {
  await destroySession();
  revalidatePath("/", "layout");
  redirect("/");
}
