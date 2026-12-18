import type { ReactNode } from "react";
import type { NotificationView } from "@/lib/queries";
import { openNotificationAction } from "@/lib/notification-actions";
import { formatTimestampDay, SERVER_TIME_ZONE } from "@/lib/timestamps";
import { Fill } from "@/components/ui/fill";
import { notificationLine, notifications as copy } from "@/content/en/notifications";

/** Names in medium weight, the amount in mono figures. */
function styled(values: Record<string, string>): Record<string, ReactNode> {
  return Object.fromEntries(
    Object.entries(values).map(([key, value]) => [
      key,
      key === "amount" ? (
        <span className="font-mono tabular-nums">{value}</span>
      ) : (
        <span className="font-medium">{value}</span>
      ),
    ]),
  );
}

/**
 * One notification. Opening it is a form post, so it's only marked read when
 * the person chooses it, never by a prefetch. The page variant adds the day.
 */
export function NotificationItem({
  notification,
  variant,
}: {
  notification: NotificationView;
  variant: "menu" | "page";
}) {
  const { line, recordedBy } = notificationLine(notification);
  const { read, waiting } = notification;
  return (
    <li>
      <form action={openNotificationAction}>
        <input type="hidden" name="id" value={notification.id} />
        <button
          type="submit"
          className="flex w-full cursor-pointer gap-3 px-4 py-3 text-left transition-colors hover:bg-foreground/5 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-accent"
        >
          {/* The unread dot; its meaning is also in the hidden text below. */}
          <span
            aria-hidden
            className={`mt-1.5 size-2 shrink-0 rounded-full ${read ? "" : "bg-accent"}`}
          />
          <span className="min-w-0 flex-1">
            <span
              className={`block text-sm leading-snug break-words ${read ? "text-stone-600" : "text-foreground"}`}
            >
              {!read && <span className="sr-only">{copy.unread} </span>}
              <Fill template={line.template} values={styled(line.values)} />
            </span>
            {recordedBy && (
              <span className="mt-0.5 block text-xs text-stone-500">
                <Fill template={recordedBy.template} values={styled(recordedBy.values)} />
              </span>
            )}
            {/* A release is about Tab itself, so it has no tab line. */}
            {(notification.tab || variant === "page") && (
              <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-stone-500">
                {notification.tab && (
                  <span className="min-w-0 truncate">{notification.tab.name}</span>
                )}
                {variant === "page" && (
                  <time dateTime={notification.createdAt.toISOString()}>
                    {formatTimestampDay(notification.createdAt, SERVER_TIME_ZONE)}
                  </time>
                )}
              </span>
            )}
            {waiting && (
              <span className="mt-1 block text-xs font-medium text-accent-strong">
                {copy.needsAnswer}
              </span>
            )}
          </span>
        </button>
      </form>
    </li>
  );
}
