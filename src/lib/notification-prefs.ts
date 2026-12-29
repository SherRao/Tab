import {
  NOTIFICATION_CATEGORIES,
  type NotificationCategory,
  type NotificationType,
} from "@/db/schema";

/** One category's channels. */
export interface ChannelPrefs {
  inApp: boolean;
  email: boolean;
}

export type NotificationPrefs = Record<NotificationCategory, ChannelPrefs>;

const CATEGORY_OF: Record<NotificationType, NotificationCategory> = {
  added_to_tab: "added",
  claim_requested: "claim_requests",
  claim_approved: "claim_answers",
  claim_denied: "claim_answers",
  payment_recorded: "payments",
  tab_ready: "payments",
  tab_settling: "payments",
  release: "releases",
};

/** The settings category a notification type is switched by. */
export function categoryOf(type: NotificationType): NotificationCategory {
  return CATEGORY_OF[type];
}

/**
 * What a user gets before saving anything: both channels on for every
 * category, except Tab updates, which come by email only to people who turn
 * that on.
 */
export const DEFAULT_PREFERENCES: Readonly<NotificationPrefs> = Object.freeze(
  Object.fromEntries(
    NOTIFICATION_CATEGORIES.map((c) => [
      c,
      Object.freeze({ inApp: true, email: c !== "releases" }),
    ]),
  ) as NotificationPrefs,
);

function isNotificationCategory(value: string): value is NotificationCategory {
  return (NOTIFICATION_CATEGORIES as readonly string[]).includes(value);
}

/** A user's saved rows with the defaults filled in for any category not saved. */
export function resolvePreferences(
  rows: ReadonlyArray<{ category: string; inApp: boolean; email: boolean }>,
): NotificationPrefs {
  const prefs = Object.fromEntries(
    NOTIFICATION_CATEGORIES.map((c) => [c, { ...DEFAULT_PREFERENCES[c] }]),
  ) as NotificationPrefs;
  for (const row of rows) {
    if (isNotificationCategory(row.category)) {
      prefs[row.category] = { inApp: row.inApp, email: row.email };
    }
  }
  return prefs;
}
