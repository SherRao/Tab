import type { NotificationView } from "@/lib/queries";
import { EmptyState } from "@/components/ui/empty-state";
import { NotificationItem } from "@/components/notifications/notification-item";
import { notifications as copy } from "@/content/en/notifications";

/** Notifications newest first, or the empty state; in the bell's panel or on the page. */
export function NotificationList({
  notifications,
  variant,
}: {
  notifications: NotificationView[];
  variant: "menu" | "page";
}) {
  if (notifications.length === 0) {
    return variant === "page" ? (
      <EmptyState message={copy.empty} />
    ) : (
      <p className="px-4 py-6 text-center text-sm text-stone-500">{copy.empty}</p>
    );
  }
  const list = (
    <ul className="divide-y divide-dashed divide-foreground/15">
      {notifications.map((n) => (
        <NotificationItem key={n.id} notification={n} variant={variant} />
      ))}
    </ul>
  );
  return variant === "page" ? <div className="paper-card mt-6 overflow-hidden">{list}</div> : list;
}
