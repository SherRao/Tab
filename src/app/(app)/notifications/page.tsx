import type { Metadata } from "next";
import Link from "next/link";
import { requireSession } from "@/lib/auth";
import { getNotifications } from "@/lib/queries";
import AppFrame from "@/components/layout/app-frame";
import { NotificationList } from "@/components/notifications/notification-list";
import { MarkAllReadButton } from "@/components/notifications/mark-all-read-button";
import { meta } from "@/content/en/meta";
import { notifications as copy } from "@/content/en/notifications";

export const metadata: Metadata = meta.notifications;

export default async function NotificationsPage() {
  const user = await requireSession("/notifications");
  const notifications = await getNotifications(user.id);

  return (
    <AppFrame width="max-w-xl" className="pb-16">
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <h1 className="display text-4xl sm:text-5xl">{copy.page.heading}</h1>
          <p className="mt-2 text-stone-500">{copy.page.intro}</p>
        </div>
        {notifications.some((n) => !n.read) && (
          <MarkAllReadButton returnTo="/notifications" className="btn-ghost btn-sm" />
        )}
      </div>
      <NotificationList notifications={notifications} variant="page" />
      <Link
        href="/account#notifications"
        className="label-mono mt-6 inline-block text-accent-strong underline-offset-4 hover:underline"
      >
        {copy.page.settings}
      </Link>
    </AppFrame>
  );
}
