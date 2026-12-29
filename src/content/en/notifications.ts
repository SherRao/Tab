import type { NotificationView } from "@/lib/queries";
import { formatCents } from "@/lib/format";
import { releaseNotes } from "./releases";

/**
 * Notifications: the header's bell and its panel, and `/notifications`, in
 * render order. `lines` is also the wording of each notification email.
 */
export const notifications = {
  bell: {
    /** Accessible name of the bell with nothing new. */
    none: "Notifications",
    /** Accessible name of the bell when something needs attention. */
    withCount: {
      one: "Notifications, {count} needs your attention",
      other: "Notifications, {count} need your attention",
    },
    /** The badge above nine. */
    overflow: "9+",
  },

  panel: {
    heading: "Notifications",
    seeAll: "See all",
  },

  page: {
    heading: "Notifications",
    intro: "What happened in your tabs, newest first.",
    settings: "Notification settings",
  },

  empty: "No notifications yet.",
  markAllRead: "Mark all read",
  marking: "Marking…",

  /** Hidden text beside an unread item's dot. */
  unread: "Unread",
  /** On a claim request still waiting on the viewer. */
  needsAnswer: "Needs your answer",
  /** Stands in for an account that has since been deleted. */
  actorFallback: "Someone",

  /** One sentence per notification; the tab's name is shown with it (a release has none). */
  lines: {
    added_to_tab: "{actor} invited you to this tab",
    claim_requested: "{actor} asked to join as {guest}",
    claim_approved: "{actor} let you in as {guest}",
    claim_denied: "{actor} declined your request to join as {guest}",
    tab_ready: "{actor} marked this tab ready to settle up",
    /** To the owner of a tab with unpaid balances, 3 days or more before it settles itself. */
    tab_settling:
      "Nothing has changed on this tab in a while, so it will be marked settled in about 3 days",
    paidYou: "{from} paid you {amount}",
    youPaid: "You paid {to} {amount}",
    release: "What's new in Tab: {headline}",
  },
  /** A release whose notes have since been removed. */
  releaseFallback: "Tab has been updated",
  /** Under a payment when someone other than the other person recorded it. */
  recordedBy: "Recorded by {actor}",
};

/** Which of `notifications.lines` a notification reads as. */
export type LineKey = keyof typeof notifications.lines;

/** A sentence's template and the plain values for its slots. */
export interface FilledLine {
  template: string;
  /** `amount` is money; every other slot is a name. */
  values: Record<string, string>;
}

/**
 * The sentence for a notification, and the recorded-by line when someone
 * other than the other person recorded a payment. Shared by the bell, the
 * page, and the email so each event has one wording.
 */
export function notificationLine(
  view: Pick<NotificationView, "type" | "actorName" | "guestName" | "payment" | "tab" | "release">,
): { key: LineKey; line: FilledLine; recordedBy: FilledLine | null } {
  const actor = view.actorName ?? notifications.actorFallback;
  const { lines } = notifications;
  if (view.type === "release") {
    // Read live, so a corrected headline reaches notifications already sent.
    const note = view.release ? releaseNotes[view.release.version] : null;
    return {
      key: "release",
      line: note
        ? { template: lines.release, values: { headline: note.headline } }
        : { template: notifications.releaseFallback, values: {} },
      recordedBy: null,
    };
  }
  if (view.type === "payment_recorded" && view.payment && view.tab) {
    const p = view.payment;
    const amount = formatCents(p.amountCents, view.tab.currency);
    const key = p.direction === "to_you" ? "paidYou" : "youPaid";
    return {
      key,
      line: {
        template: lines[key],
        values: key === "paidYou" ? { from: p.fromName, amount } : { to: p.toName, amount },
      },
      recordedBy: p.actorIsCounterpart
        ? null
        : { template: notifications.recordedBy, values: { actor } },
    };
  }
  if (view.type === "tab_ready") {
    return {
      key: "tab_ready",
      line: { template: lines.tab_ready, values: { actor } },
      recordedBy: null,
    };
  }
  if (view.type === "tab_settling") {
    return {
      key: "tab_settling",
      line: { template: lines.tab_settling, values: {} },
      recordedBy: null,
    };
  }
  const guest = view.guestName ?? notifications.actorFallback;
  switch (view.type) {
    case "claim_requested":
    case "claim_approved":
    case "claim_denied":
      return {
        key: view.type,
        line: { template: lines[view.type], values: { actor, guest } },
        recordedBy: null,
      };
    default:
      return {
        key: "added_to_tab",
        line: { template: lines.added_to_tab, values: { actor } },
        recordedBy: null,
      };
  }
}
