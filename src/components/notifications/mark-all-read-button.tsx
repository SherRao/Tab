import { markAllNotificationsReadAction } from "@/lib/notification-actions";
import { SubmitButton } from "@/components/ui/submit-button";
import { notifications as copy } from "@/content/en/notifications";

/** Marks every notification read; claim requests still pending keep waiting. */
export function MarkAllReadButton({
  returnTo,
  className,
}: {
  /** Where to land afterwards; `/notifications` when unset. */
  returnTo?: string;
  className: string;
}) {
  return (
    <form action={markAllNotificationsReadAction}>
      {returnTo && <input type="hidden" name="returnTo" value={returnTo} />}
      <SubmitButton pendingText={copy.marking} className={className}>
        {copy.markAllRead}
      </SubmitButton>
    </form>
  );
}
