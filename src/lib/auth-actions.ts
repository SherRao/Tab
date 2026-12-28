"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { eq } from "drizzle-orm";
import { db } from "@/db";
import { paymentHandles, users } from "@/db/schema";
import {
  appBaseUrl,
  clearSignupToken,
  consumeLoginToken,
  createLoginToken,
  createSession,
  loginTokenRateOk,
  readSignupToken,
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
import { isUniqueViolation } from "./account";
import { isPresetSlug } from "./avatar-presets";
import { presetValue } from "./avatars";
import {
  parsePaymentHandle,
  type PaymentHandle,
  type PaymentHandleError,
} from "./payment-handle-rules";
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

export type SignUpError = "username" | "name" | "picture" | PaymentHandleError;

/** The signup form's fields exactly as submitted, to fill it in again. */
export interface SignUpValues {
  username: string;
  displayName: string;
  avatar: string;
  service: string;
  label: string;
  handle: string;
}

/** A rejected signup. Never log `values`: they hold a payment handle. */
export interface SignUpRejection {
  error: SignUpError;
  values: SignUpValues;
  /** Counts rejections, so the form can start over from each one's `values`. */
  attempt: number;
}

/**
 * Complete signup after a magic link or a first Google sign-in, for an email
 * without an account. Consumes the token atomically, creates the user with the
 * picture they chose (or the generated one) and the payment handle they
 * entered, if any, connects the Google account or honors the invite the token
 * carries, and signs them in. A rejected field is returned with everything that
 * was entered, never put in a URL.
 */
export async function completeSignUpAction(
  previous: SignUpRejection | null,
  formData: FormData,
): Promise<SignUpRejection> {
  // The token rides in an httpOnly cookie, not the URL (S10). The verify step or
  // the Google callback set it.
  const token = (await readSignupToken()) ?? "";
  const field = (name: string) => String(formData.get(name) ?? "");
  const values: SignUpValues = {
    username: field("username"),
    displayName: field("displayName"),
    avatar: field("avatar"),
    service: field("service"),
    label: field("label"),
    handle: field("handle"),
  };
  const username = normalizeUsername(values.username);
  const displayName = values.displayName.trim();
  const picture = values.avatar;
  const next = safeNextPath(field("next"));

  // A rejection keeps the token in its cookie, so the person can retry with a
  // corrected field without requesting a new link.
  const reject = (error: SignUpError): SignUpRejection => ({
    error,
    values,
    attempt: (previous?.attempt ?? 0) + 1,
  });

  if (!isValidUsername(username)) {
    return reject("username");
  }
  if (!isValidDisplayName(displayName)) {
    return reject("name");
  }
  // "" is the generated picture; anything else must be a preset in the set.
  if (picture !== "" && !isPresetSlug(picture)) {
    return reject("picture");
  }
  const avatar = picture === "" ? null : presetValue(picture);

  // Blank means no handle, whichever service is selected.
  let paymentHandle: PaymentHandle | null = null;
  if (values.handle.trim() !== "" || values.label.trim() !== "") {
    const parsed = parsePaymentHandle(values);
    if (!parsed.ok) return reject(parsed.error);
    paymentHandle = parsed.value;
  }

  // Check username availability before consuming the token so the person can
  // retry with a different name without requesting a new link.
  const [nameTaken] = await db
    .select({ id: users.id })
    .from(users)
    .where(eq(users.username, username));
  if (nameTaken) {
    return reject("username");
  }

  const consumed = await consumeLoginToken(token, SIGNUP_TOKEN_PURPOSES);
  await clearSignupToken();
  if (!consumed) {
    redirect("/signin?error=expired");
  }

  let user = await findUserByEmail(consumed.email);
  if (!user) {
    try {
      user = await db.transaction(async (tx) => {
        const [created] = await tx
          .insert(users)
          .values({ email: consumed.email, username, displayName, avatar })
          .returning();
        if (paymentHandle) {
          await tx.insert(paymentHandles).values({ userId: created.id, ...paymentHandle });
        }
        return created;
      });
    } catch (err) {
      const taken =
        isUniqueViolation(err, "users_email_unique") ||
        isUniqueViolation(err, "users_username_unique");
      if (!taken) throw err;
      // Someone registered this email or username mid-flight.
      user = await findUserByEmail(consumed.email);
    }
  }
  // Rare username race after token consumption; request a new link.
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
  redirect(notLinked ?? (next || "/tabs"));
}

export async function signOutAction(): Promise<void> {
  await destroySession();
  revalidatePath("/", "layout");
  redirect("/");
}
