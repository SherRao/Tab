import type { ReleaseNote } from "@/lib/release-note-rules";

/**
 * What changed for people, per release, newest first. A missing or null entry
 * is not announced. When a maintainer comments `/release-notes` on the release
 * PR, a workflow drafts an entry onto it from its changelog; a person reviews
 * it in the PR and merges to publish it.
 * Every entry must pass `validateReleaseNote` (see the content test).
 */
export const releaseNotes: Record<string, ReleaseNote | null> = {
  "0.24.0": {
    headline: "A new dashboard for your money across tabs",
    items: [
      "You now have a personal dashboard that shows your own money across all the tabs you're on.",
      "Clicking the tab mark in the header now takes you to the landing page.",
    ],
  },
  "0.23.0": {
    headline: "Delete your account and add a profile picture",
    items: [
      "You can now delete your account whenever you like.",
      "You can upload your own profile picture, so friends recognize you on every tab.",
      "If you own a tab, you can replace its share link with a new one, which stops the old link from working.",
    ],
  },
  "0.22.0": {
    headline: "Tabs can now be settled, and invitations work differently",
    items: [
      "You can mark a tab as settled once everyone has paid up, and reopen it later if something changes.",
      "Open tabs now settle on their own after a stretch with no activity, and the owner gets a heads-up first.",
      "You now join a tab only by accepting an invitation, so nobody is added to a tab without saying yes.",
    ],
  },
  "0.20.0": {
    headline: "A simpler way to add receipts",
    items: [
      "You can now start a receipt by entering the total, then add items only if you want to split things line by line.",
      "You no longer have to pick a split mode before adding a receipt, so sharing a bill takes fewer steps.",
    ],
  },
  "0.19.0": {
    headline: "Draft tabs, live updates, and payment help",
    items: [
      "You can keep a tab as a draft while it's still being set up, so no payments can be made until it's ready.",
      "An open tab page now updates by itself when someone else changes it, so you always see the latest.",
      "When you owe someone, you can now see how they like to be paid.",
      "The header and page no longer jump around as you move between pages.",
    ],
  },
  "0.18.0": {
    headline: "Easier people search and fairer splits",
    items: [
      "You can now find people by their display name when adding them to a tab, and small typos are forgiven.",
      "When you open the add-people search, you'll see suggestions of people you already share tabs with.",
      "Spare cents on a split are now shared more fairly across the whole tab, so nobody keeps ending up with the extra penny.",
    ],
  },
  "0.16.1": {
    headline: "Notifications are here",
    items: [
      "A bell in the header now shows activity on your tabs, like being added or a payment sent to you.",
      "Owners are told when someone asks to claim a guest, and people hear back when it is approved.",
      "Choose what you get in the app and by email from the notifications section of your account.",
      "Updates about Tab itself will show up here too, and email for them is off unless you turn it on.",
    ],
  },
};
