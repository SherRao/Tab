/** The `/privacy` page: short sections, each a few plain sentences or a list. */
export interface PrivacySection {
  heading: string;
  /** Paragraphs shown before the list. */
  paragraphs?: string[];
  items?: string[];
  /** Label of a link to the public issue form, shown after the paragraphs. */
  link?: string;
}

export const privacy = {
  heading: "Privacy",
  updated: "Last updated December 13, 2026",
  intro:
    "Tab is a shared expense tracker. Here is what it keeps, who can see it, and what you can do about it.",
  sections: [
    {
      heading: "What Tab keeps",
      items: [
        "Your account: email address, username, display name, picture choice, and default currency.",
        "Your tabs: the name, optional dates, currency, the people on it, receipts with their items, tax and tip, payments and their notes, groups, and requests to be linked to a person.",
        "Emails of people you add by email, so Tab can invite them. They don't need an account yet. If you enter only an email, the part before the @ becomes their name on the tab.",
        "Sign-in links and sessions, which keep you signed in.",
        "If you choose Google sign-in: your Google account id and the email Google has for it.",
      ],
    },
    {
      heading: "Why",
      paragraphs: [
        "To sign you in, work out who owes whom, and send sign-in links and invitations.",
        "Tab doesn't sell your data, and it doesn't show ads.",
      ],
    },
    {
      heading: "Who can see it",
      items: [
        "Anyone with a tab's link can open it without signing in. They see its people, receipts, payments, and balances. Share the link only with people on the tab.",
        "Signed-in people can search for accounts by part of a username, or by an exact email address. Results show the username, display name, and picture, never the email. An exact email match does reveal that an account exists.",
        "Tab doesn't show your email address to other people.",
        "Whoever runs Tab can reach the stored data. The companies below handle only the parts described there.",
      ],
    },
    {
      heading: "Companies involved",
      items: [
        "Vercel hosts Tab and counts page views with Vercel Analytics.",
        "Resend delivers the emails Tab sends. It gets the recipient's address and the message, which includes the sign-in link.",
        "Google, only if you choose Google sign-in. Tab asks Google for your account id and email address and nothing else. It uses them to sign you in, and a new account uses that email as its Tab email. Tab keeps no Google access tokens. Google knows you signed in to Tab, and its own privacy policy covers that.",
        "jsDelivr, a public content network, when you scan a receipt for the first time. See the next section.",
      ],
    },
    {
      heading: "Receipt scanning",
      paragraphs: [
        "Scanning reads the photo on your device. The photo is never sent to Tab. Your browser does download the scanning software and English language data from jsDelivr (cdn.jsdelivr.net), which can see your IP address and browser details, as any site you visit would. Receipt details you save are stored like any other expense.",
      ],
    },
    {
      heading: "Cookies",
      paragraphs: ["Tab sets only the cookies it needs to work. There are no advertising cookies."],
      items: [
        "tab_session keeps you signed in. It lasts 30 days and renews as you keep using Tab.",
        "tab_signup holds a new account's sign-in link for up to 15 minutes while you pick a username.",
        "tab_oauth, only for Google sign-in, remembers the request for up to 10 minutes.",
      ],
    },
    {
      heading: "How long",
      items: [
        "Accounts and tabs stay until they are deleted. Tab doesn't delete old ones on a schedule.",
        "Sign-in links expire after 15 minutes.",
        "A session stops working after 30 days without use, or when you sign out.",
        "Deleting a tab removes its people, receipts, payments, and groups.",
      ],
    },
    {
      heading: "What you can do",
      items: [
        "Change your name, username, picture, and default currency on your account page, and sign out your other sessions there.",
        "Disconnect Google there, if you use it. Tab then removes the stored Google account id and email, and your Tab account and its email stay.",
        "If you own a tab, delete it in its settings.",
        "Deleting your account and downloading your data aren't available yet.",
      ],
    },
    {
      heading: "Get in touch",
      paragraphs: [
        "Tab has no private contact address yet. Questions go through the project's public issue form on GitHub.",
        "Anyone can read what you post there, so leave out your email, receipts, and other personal details.",
      ],
      link: "Open the issue form",
    },
  ] satisfies PrivacySection[],
};
