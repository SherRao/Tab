/**
 * Email subjects and bodies. Server-only: imported by server actions, never by
 * a "use client" module (enforced by src/content/__tests__/client-imports.test.ts).
 */
import { renderEmailHtml } from "@/lib/email-html";
import type { NotificationContext } from "@/lib/queries";
import type { ReleaseNote } from "@/lib/release-note-rules";
import { fill } from "../format";
import { common } from "./common";
import { notificationLine, type LineKey } from "./notifications";

export interface EmailContent {
  subject: string;
  text: string;
  html: string;
}

/** Above the button's bare URL, in the HTML version of every email. */
const buttonFallback = "If the button doesn't work, open this link:";

const signIn = {
  subject: "Your Tab sign-in link",
  intro: "Open this link to sign in to Tab (valid for 15 minutes):",
  returnTo: "After signing in you will return to {next}",
  html: {
    heading: "Sign in to Tab",
    body: "Use this button to sign in. It works for 15 minutes.",
  },
};

const invitation = {
  subject: 'You\'re invited to the "{eventName}" tab',
  invited: 'You\'ve been invited to "{eventName}" on Tab.',
  open: "Open this link and accept to join (it signs you in or creates your account):",
  handles: "Once you accept, people who owe you money on that tab can see your payment handles.",
  fallback:
    "The link expires in 15 minutes. After that, sign in with this email address and accept on the tab:",
  html: {
    body: "Accept on the tab to add receipts and settle up. The button signs you in or creates your account.",
    button: "See the invitation",
  },
};

/** Magic-link sign-in email; `next` is the safe path the person returns to. */
export function signInEmail({ url, next }: { url: string; next: string | null }): EmailContent {
  const lines = [signIn.intro, "", url];
  if (next) lines.push("", fill(signIn.returnTo, { next }));
  return {
    subject: signIn.subject,
    text: lines.join("\n"),
    html: renderEmailHtml({
      wordmark: common.brand.wordmark,
      heading: signIn.html.heading,
      body: signIn.html.body,
      button: { label: common.nav.signIn, url },
      notes: [{ text: buttonFallback, url }],
    }),
  };
}

/** For someone invited to a tab by email. The link leads to the invitation; it accepts nothing. */
export function invitationEmail({
  eventName,
  verifyUrl,
  eventUrl,
}: {
  eventName: string;
  verifyUrl: string;
  eventUrl: string;
}): EmailContent {
  const subject = fill(invitation.subject, { eventName });
  return {
    subject,
    text: [
      fill(invitation.invited, { eventName }),
      "",
      invitation.open,
      verifyUrl,
      "",
      invitation.handles,
      "",
      invitation.fallback,
      eventUrl,
    ].join("\n"),
    html: renderEmailHtml({
      wordmark: common.brand.wordmark,
      heading: subject,
      body: `${invitation.html.body} ${invitation.handles}`,
      button: { label: invitation.html.button, url: verifyUrl },
      notes: [
        { text: buttonFallback, url: verifyUrl },
        { text: invitation.fallback, url: eventUrl },
      ],
    }),
  };
}

const notification = {
  /** One subject per notification sentence in `notifications.lines`. */
  subjects: {
    added_to_tab: '{actor} invited you to "{eventName}"',
    claim_requested: '{actor} asked to join "{eventName}" as "{guest}"',
    claim_approved: 'You\'re in "{eventName}" as "{guest}"',
    claim_denied: 'Your request to join "{eventName}" was declined',
    tab_ready: '"{eventName}" is ready to settle up',
    tab_settling: '"{eventName}" will be marked settled soon',
    paidYou: '{from} paid you {amount} in "{eventName}"',
    youPaid: 'You paid {to} {amount} in "{eventName}"',
  } satisfies Record<Exclude<LineKey, "release">, string>,
  /** Ends a notification's sentence (or its recorded-by line) in the email. */
  sentence: "{text}.",
  /** Names the tab after the notification's own sentence. */
  tab: 'In "{eventName}" on Tab.',
  /** After the sentence that a tab is about to settle itself: what that means, and how to stop it. */
  settling: [
    "Some balances on it are still unpaid. Once it's settled, nobody can change its receipts or payments until you reopen it.",
    "To keep it open, change anything on the tab, or open its settings and save them as they are.",
  ],
  button: "Open the tab",
  settings: "Change which emails you get:",
};

/**
 * An email about something that happened in a tab, with the same sentence
 * the bell shows. `eventUrl` already points at the right part of the tab.
 */
export function notificationEmail(
  view: Omit<NotificationContext, "recipientEmail" | "createdAt">,
  { eventUrl, settingsUrl }: { eventUrl: string; settingsUrl: string },
): EmailContent {
  const { key, line, recordedBy } = notificationLine(view);
  if (key === "release") throw new Error("A release is emailed with releaseEmail.");
  const eventName = view.tab.name;
  const subject = fill(notification.subjects[key], { ...line.values, eventName });
  const sentences = [line, ...(recordedBy ? [recordedBy] : [])].map((part) =>
    fill(notification.sentence, { text: fill(part.template, part.values) }),
  );
  sentences.push(fill(notification.tab, { eventName }));
  if (key === "tab_settling") sentences.push(...notification.settling);
  return {
    subject,
    text: [...sentences, "", eventUrl, "", notification.settings, settingsUrl].join("\n"),
    html: renderEmailHtml({
      wordmark: common.brand.wordmark,
      heading: subject,
      body: sentences.join(" "),
      button: { label: notification.button, url: eventUrl },
      notes: [
        { text: buttonFallback, url: eventUrl },
        { text: notification.settings, url: settingsUrl },
      ],
    }),
  };
}

const release = {
  subject: "What's new in Tab: {headline}",
  body: "Here's what changed in Tab.",
  item: "- {item}",
  button: "See what's new",
  settings: "Change which emails you get:",
};

/**
 * An email about a Tab release, the same for every recipient: the headline,
 * the sentences as a list, and links to the release on What's new and to the
 * notification settings. It names no person, tab, amount, or version.
 */
export function releaseEmail(
  note: ReleaseNote,
  { whatsNewUrl, settingsUrl }: { whatsNewUrl: string; settingsUrl: string },
): EmailContent {
  return {
    subject: fill(release.subject, { headline: note.headline }),
    text: [
      note.headline,
      "",
      ...note.items.map((item) => fill(release.item, { item })),
      "",
      whatsNewUrl,
      "",
      release.settings,
      settingsUrl,
    ].join("\n"),
    html: renderEmailHtml({
      wordmark: common.brand.wordmark,
      heading: note.headline,
      body: release.body,
      list: note.items,
      button: { label: release.button, url: whatsNewUrl },
      notes: [
        { text: buttonFallback, url: whatsNewUrl },
        { text: release.settings, url: settingsUrl },
      ],
    }),
  };
}
