"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { currentSessionTokenHash, requireSession } from "./auth";
import { signOutOtherSessions, updateProfile } from "./account";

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

/** End every session of the signed-in user except this one. */
export async function signOutOtherSessionsAction(): Promise<void> {
  const user = await requireSession(ACCOUNT_PATH);
  const tokenHash = await currentSessionTokenHash();
  // requireSession found a session, so the cookie is present.
  if (!tokenHash) redirect(`/signin?next=${encodeURIComponent(ACCOUNT_PATH)}`);
  await signOutOtherSessions(user.id, tokenHash);
  redirect(`${ACCOUNT_PATH}?saved=sessions`);
}
