"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { currentSessionTokenHash, destroySession, requireSession } from "./auth";
import { signInPath } from "./sign-in-path";
import {
  deleteAccount,
  disconnectGoogle,
  removePaymentHandle,
  savePaymentHandle,
  signOutOtherSessions,
  updateDefaultCurrency,
  updateNotificationPreferences,
  updateProfile,
  uploadAvatar,
} from "./account";
import {
  ActionError,
  toActionResult,
  type ActionResult,
  type PictureErrorCode,
} from "./action-errors";
import { NOTIFICATION_CATEGORIES } from "@/db/schema";
import { startGoogleRequest } from "./google-oauth";

const ACCOUNT_PATH = "/account";

/**
 * Save the signed-in user's display name, username, and picture. Acts only
 * on the session's own account; the form never carries a user id.
 */
export async function updateProfileAction(formData: FormData): Promise<void> {
  const user = await requireSession(ACCOUNT_PATH);
  const result = await updateProfile(user.id, {
    displayName: String(formData.get("displayName") ?? ""),
    username: String(formData.get("username") ?? ""),
    avatar: String(formData.get("avatar") ?? ""),
  });
  if (!result.ok) redirect(`${ACCOUNT_PATH}?error=${result.error}`);

  // Names and pictures show in the header and inside every tab.
  revalidatePath("/", "layout");
  redirect(`${ACCOUNT_PATH}?saved=profile`);
}

/**
 * Make the submitted `picture` file the signed-in user's picture, without
 * saving the profile form. Acts only on the session's own account and reads
 * nothing else from the form.
 */
export async function uploadAvatarAction(
  formData: FormData,
): Promise<ActionResult<object, PictureErrorCode>> {
  const user = await requireSession(ACCOUNT_PATH);
  return toActionResult<object, PictureErrorCode>(async () => {
    const file = formData.get("picture");
    if (!(file instanceof Blob)) throw new ActionError("picture_type");
    await uploadAvatar(user.id, file);
    // Pictures show in the header and inside every tab.
    revalidatePath("/", "layout");
  });
}

/**
 * Save the signed-in user's default currency for new tabs. Acts only on the
 * session's own account; the form never carries a user id.
 */
export async function updateDefaultCurrencyAction(formData: FormData): Promise<void> {
  const user = await requireSession(ACCOUNT_PATH);
  const saved = await updateDefaultCurrency(user.id, String(formData.get("currency") ?? ""));
  if (!saved) redirect(`${ACCOUNT_PATH}?error=currency_invalid`);
  revalidatePath("/create");
  redirect(`${ACCOUNT_PATH}?saved=currency`);
}

/**
 * Save the signed-in user's notification settings from the account page's
 * notifications card. Reads `inApp.<category>` and `email.<category>` for the
 * known categories only; an unchecked box is absent from the form, so absent
 * is off. Acts only on the session's own account.
 */
export async function updateNotificationPreferencesAction(formData: FormData): Promise<void> {
  const user = await requireSession(ACCOUNT_PATH);
  await updateNotificationPreferences(
    user.id,
    Object.fromEntries(
      NOTIFICATION_CATEGORIES.map((category) => [
        category,
        {
          inApp: formData.get(`inApp.${category}`) != null,
          email: formData.get(`email.${category}`) != null,
        },
      ]),
    ),
  );
  // The bell in the header can change.
  revalidatePath("/", "layout");
  redirect(`${ACCOUNT_PATH}?saved=notifications`);
}

/**
 * Save one of the signed-in user's payment handles. Acts only on the
 * session's own account; the form never carries a user id.
 */
export async function savePaymentHandleAction(formData: FormData): Promise<void> {
  const user = await requireSession(ACCOUNT_PATH);
  const result = await savePaymentHandle(user.id, {
    service: String(formData.get("service") ?? ""),
    label: String(formData.get("label") ?? ""),
    handle: String(formData.get("handle") ?? ""),
  });
  if (!result.ok) redirect(`${ACCOUNT_PATH}?error=${result.error}`);
  // Handles show inside tabs, to whoever owes this user.
  revalidatePath("/", "layout");
  redirect(`${ACCOUNT_PATH}?saved=payment_handle`);
}

/** Remove the signed-in user's own payment handle for the submitted service. */
export async function removePaymentHandleAction(formData: FormData): Promise<void> {
  const user = await requireSession(ACCOUNT_PATH);
  await removePaymentHandle(user.id, String(formData.get("service") ?? ""));
  revalidatePath("/", "layout");
  redirect(`${ACCOUNT_PATH}?saved=payment_handle_removed`);
}

/** Send the signed-in user to Google to connect it. Only they can finish it. */
export async function connectGoogleAction(): Promise<void> {
  const user = await requireSession(ACCOUNT_PATH);
  const url = await startGoogleRequest({ kind: "connect", userId: user.id });
  redirect(url ?? `${ACCOUNT_PATH}?error=google_failed`);
}

/** Disconnect the signed-in user's own Google account. */
export async function disconnectGoogleAction(): Promise<void> {
  const user = await requireSession(ACCOUNT_PATH);
  await disconnectGoogle(user.id);
  revalidatePath(ACCOUNT_PATH);
  redirect(`${ACCOUNT_PATH}?saved=google_disconnected`);
}

/** End every session of the signed-in user except this one. */
export async function signOutOtherSessionsAction(): Promise<void> {
  const user = await requireSession(ACCOUNT_PATH);
  const tokenHash = await currentSessionTokenHash();
  // requireSession found a session, so the cookie is present.
  if (!tokenHash) redirect(signInPath(ACCOUNT_PATH));
  await signOutOtherSessions(user.id, tokenHash);
  redirect(`${ACCOUNT_PATH}?saved=sessions`);
}

/**
 * Permanently delete the signed-in user's own account after they type their
 * username. Takes no user id from the form. A refusal goes back to the
 * account page with its error code; success ends the session and goes home.
 */
export async function deleteAccountAction(formData: FormData): Promise<void> {
  const user = await requireSession(ACCOUNT_PATH);
  const result = await deleteAccount(user.id, String(formData.get("username") ?? ""));
  if (!result.ok) redirect(`${ACCOUNT_PATH}?error=${result.error}`);
  // The session went with the account; clear the cookie the browser still holds.
  await destroySession();
  redirect("/");
}
