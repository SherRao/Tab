"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { requireSession, safeNextPath } from "./auth";
import { markAllNotificationsRead, openNotification } from "./notifications";

const NOTIFICATIONS_PATH = "/notifications";

/**
 * Open one of the signed-in user's notifications: mark it read and go to its
 * tab. An id that isn't theirs changes nothing and lands on their own list.
 */
export async function openNotificationAction(formData: FormData): Promise<void> {
  const user = await requireSession(NOTIFICATIONS_PATH);
  const id = Number(formData.get("id"));
  const target = Number.isSafeInteger(id) ? await openNotification(user.id, id) : null;
  // The bell in every page's header counts unread notifications.
  revalidatePath("/", "layout");
  redirect(target ?? NOTIFICATIONS_PATH);
}

/**
 * Mark every notification of the signed-in user read, then return to
 * `returnTo` when it's a path on this site, or to `/notifications`.
 */
export async function markAllNotificationsReadAction(formData: FormData): Promise<void> {
  const user = await requireSession(NOTIFICATIONS_PATH);
  await markAllNotificationsRead(user.id);
  revalidatePath("/", "layout");
  redirect(safeNextPath(String(formData.get("returnTo") ?? "")) ?? NOTIFICATIONS_PATH);
}
