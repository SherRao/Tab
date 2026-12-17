import { NOTIFICATION_CATEGORIES } from "@/db/schema";
import { updateNotificationPreferencesAction } from "@/lib/account-actions";
import type { NotificationPrefs } from "@/lib/notification-prefs";
import { SectionCard } from "@/components/ui/section-card";
import { SubmitButton } from "@/components/ui/submit-button";
import { fill } from "@/content/format";
import { common } from "@/content/en/common";
import { account } from "@/content/en/account";

const copy = account.notifications;

/** Two fixed checkbox columns beside the category; shared by the header and each row. */
const GRID = "grid grid-cols-[minmax(0,1fr)_4.5rem_4.5rem] items-center gap-x-2";

/**
 * Notification settings: for each category, whether Tab tells the user in
 * the app and by email. One form saves all eight boxes; an unchecked box is
 * absent from the form and saved as off.
 */
export function NotificationsCard({ prefs }: { prefs: NotificationPrefs }) {
  return (
    <SectionCard id="notifications" heading={copy.heading}>
      <p className="text-sm leading-relaxed text-stone-500">{copy.intro}</p>
      <form action={updateNotificationPreferencesAction} className="mt-4">
        {/* Each checkbox carries its own full name, so the column labels are visual only. */}
        <div aria-hidden className={`${GRID} pb-2 text-xs text-stone-500`}>
          <span />
          <span className="text-center">{copy.inApp}</span>
          <span className="text-center">{copy.email}</span>
        </div>
        <div className="divide-y divide-dashed divide-foreground/15 border-t border-dashed border-foreground/15">
          {NOTIFICATION_CATEGORIES.map((category) => {
            const { label, hint } = copy.categories[category];
            return (
              <div key={category} className={`${GRID} py-3`}>
                <div className="min-w-0">
                  <p className="text-sm font-medium">{label}</p>
                  <p className="mt-0.5 text-sm leading-relaxed break-words text-stone-500">
                    {hint}
                  </p>
                </div>
                <label className="flex cursor-pointer justify-center py-2">
                  <input
                    type="checkbox"
                    name={`inApp.${category}`}
                    defaultChecked={prefs[category].inApp}
                    aria-label={fill(copy.inAppLabel, { category: label })}
                    className="size-4 cursor-pointer accent-accent"
                  />
                </label>
                <label className="flex cursor-pointer justify-center py-2">
                  <input
                    type="checkbox"
                    name={`email.${category}`}
                    defaultChecked={prefs[category].email}
                    aria-label={fill(copy.emailLabel, { category: label })}
                    className="size-4 cursor-pointer accent-accent"
                  />
                </label>
              </div>
            );
          })}
        </div>
        <SubmitButton pendingText={common.pending.saving} className="btn-ink mt-4">
          {common.actions.save}
        </SubmitButton>
      </form>
    </SectionCard>
  );
}
