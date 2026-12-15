/**
 * Email subjects and bodies. Server-only: imported by server actions, never by
 * a "use client" module (enforced by src/content/__tests__/client-imports.test.ts).
 */
import { renderEmailHtml } from "@/lib/email-html";
import { fill } from "../format";
import { common } from "./common";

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
  subject: 'You\'re on the "{eventName}" tab',
  added: 'You\'ve been added to "{eventName}" on Tab.',
  join: "Open this link to join (it signs you in or creates your account):",
  fallback:
    "The link expires in 15 minutes. After that, sign in with this email address to join. The tab is here:",
  html: {
    body: "Join to add receipts and see who owes what. The button signs you in or creates your account.",
    button: "Join the tab",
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

/** Invitation for someone added to a tab by email. */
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
      fill(invitation.added, { eventName }),
      "",
      invitation.join,
      verifyUrl,
      "",
      invitation.fallback,
      eventUrl,
    ].join("\n"),
    html: renderEmailHtml({
      wordmark: common.brand.wordmark,
      heading: subject,
      body: invitation.html.body,
      button: { label: invitation.html.button, url: verifyUrl },
      notes: [
        { text: buttonFallback, url: verifyUrl },
        { text: invitation.fallback, url: eventUrl },
      ],
    }),
  };
}
