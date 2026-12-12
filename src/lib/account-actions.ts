"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { currentSessionTokenHash, requireSession } from "./auth";
import {
  disconnectGoogle,
  signOutOtherSessions,
  updateDefaultCurrency,
  updateProfile,
} from "./account";
import { googleEnabled, startGoogleRequest } from "./google-oauth";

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

/** Send the signed-in user to Google to connect it. Only they can finish it. */
export async function connectGoogleAction(): Promise<void> {
  const user = await requireSession(ACCOUNT_PATH);
  if (!googleEnabled()) redirect(`${ACCOUNT_PATH}?error=google_failed`);
  redirect(await startGoogleRequest({ kind: "connect", userId: user.id }));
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
  if (!tokenHash) redirect(`/signin?next=${encodeURIComponent(ACCOUNT_PATH)}`);
  await signOutOtherSessions(user.id, tokenHash);
  redirect(`${ACCOUNT_PATH}?saved=sessions`);
}
