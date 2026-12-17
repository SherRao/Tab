import Link from "next/link";
import { getNotificationSummary } from "@/lib/queries";
import { NotificationList } from "@/components/notifications/notification-list";
import { MarkAllReadButton } from "@/components/notifications/mark-all-read-button";
import { fillPlural } from "@/content/format";
import { notifications as copy } from "@/content/en/notifications";

const PANEL_LINK =
  "label-mono rounded-sm text-stone-600 underline-offset-4 transition-colors hover:text-foreground hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent";

/**
 * The header's bell: a badge with how many notifications are unread or
 * waiting on the viewer, and a panel with the five newest. A `<details>`, so
 * it opens without client JS; `name="header-menu"` closes it when the picture
 * menu opens. Below `sm` the panel anchors to the header's right edge so it
 * stays on screen.
 */
export async function NotificationBell({ userId }: { userId: number }) {
  const { attentionCount, unreadCount, latest } = await getNotificationSummary(userId);
  const label =
    attentionCount === 0 ? copy.bell.none : fillPlural(attentionCount, copy.bell.withCount);
  return (
    <details name="header-menu" className="group sm:relative">
      <summary
        aria-label={label}
        className="relative flex size-8 cursor-pointer list-none items-center justify-center rounded-md text-stone-500 transition-colors group-open:bg-foreground/5 group-open:text-foreground hover:bg-foreground/5 hover:text-foreground focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent [&::-webkit-details-marker]:hidden"
      >
        <svg
          aria-hidden
          viewBox="0 0 24 24"
          className="size-5"
          fill="none"
          stroke="currentColor"
          strokeWidth={1.5}
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9" />
          <path d="M10.3 21a1.94 1.94 0 0 0 3.4 0" />
        </svg>
        {attentionCount > 0 && (
          <span
            aria-hidden
            className="absolute -top-1 -right-1 h-4 min-w-4 rounded-full bg-accent px-1 text-center text-xs leading-4 font-medium text-white tabular-nums ring-2 ring-background"
          >
            {attentionCount > 9 ? copy.bell.overflow : attentionCount}
          </span>
        )}
      </summary>
      <div className="paper-card absolute right-0 z-30 mt-2 w-80 max-w-[calc(100vw-3rem)] overflow-hidden">
        <h2 className="border-b border-dashed border-foreground/15 px-4 pt-3 pb-2.5 text-sm font-medium">
          {copy.panel.heading}
        </h2>
        <NotificationList notifications={latest} variant="menu" />
        <div className="flex items-center justify-between gap-4 border-t border-dashed border-foreground/15 px-4 py-2.5">
          <Link href="/notifications" className={PANEL_LINK}>
            {copy.panel.seeAll}
          </Link>
          {unreadCount > 0 && <MarkAllReadButton className={`${PANEL_LINK} cursor-pointer`} />}
        </div>
      </div>
    </details>
  );
}
