import type { PrivacySection } from "../types";

export const privacy = {
  heading: "Privacy",
  updated: "Last updated December 29, 2026",
  intro:
    "Tab is a shared expense tracker. Here is what it keeps, who can see it, and what you can do about it.",
  sections: [
    {
      heading: "What Tab keeps",
      items: [
        "Your account: email address, username, display name, picture choice, and default currency.",
        "A picture you upload, if you do. Tab crops it to a square, shrinks it, and removes hidden details such as where it was taken. It doesn't keep the original file.",
        "Your tabs: the name, the description, optional dates, currency, the people on it or invited to it, receipts with their items, tax, tip, and optional date and time, payments and their notes, groups, requests to be linked to a person, and when something on it last changed.",
        "Emails of people you add by email, so Tab can invite them, and show them the invitation when they sign in with that address. They don't need an account yet. If you enter only an email, the part before the @ becomes their name on the tab.",
        "Sign-in links and sessions, which keep you signed in.",
        "Notifications: which tab each is about, who did what, when, and whether you've read it. Notifications about Tab's own updates say only which update. Also your notification settings.",
        "Payment handles, if you add them: the service, and the email, phone number, or username you want to be paid at. Tab shows them as you typed them. It doesn't check that they're yours, and it doesn't move money.",
        "If you choose Google sign-in: your Google account id and the email Google has for it.",
        "If you scan receipts: that you made a scan and when, to count it against the scan limits. Tab doesn't keep the photo.",
      ],
    },
    {
      heading: "Why",
      paragraphs: [
        "To sign you in, work out who owes whom, and send sign-in links, invitations, and notifications, including news about Tab's own updates.",
        "Tab doesn't sell your data, and it doesn't show ads.",
      ],
    },
    {
      heading: "Who can see it",
      items: [
        "Anyone with a tab's link can open it without signing in. They see its people, receipts, payments, and balances. Share the link only with people on the tab.",
        "Signed-in people can find your account by part of your username, the start of a word in your display name, or your exact email address. People who share a tab with you can also find you by any part of your name, or with a typo in it, and when either of you adds people, Tab can suggest the other. Results and suggestions show the username, display name, and picture, never the email. An exact email match does reveal that an account exists.",
        "Anyone who can open a tab you're on can see a picture you uploaded, and so can anyone who has the picture's own address. The address is random and says nothing about you.",
        "Tab doesn't show your email address to other people who use Tab, unless you add it as a payment handle.",
        "Adding you to a tab only invites you. You join it when you accept, and if you decline, your name stays there without your account.",
        "Your payment handles show only to a signed-in person who owes you money on a tab you've joined, beside the payment they'd make to you. Tabs marked as a draft or settled don't show them.",
        "Whoever runs Tab has a private admin view that only they can reach. It lists every tab with its name, its owner's username, its link, how many people and receipts it has, and its total, and they can open any tab from it. It also lists every account with its display name, username, email address, the day it joined, whether it's signed in on any device, whether Google is connected, and how many tabs it's on. And it shows overall counts, such as how many accounts and tabs there are.",
        "Whoever runs Tab can reach the stored data. The companies below handle only the parts described there.",
      ],
    },
    {
      heading: "Companies involved",
      items: [
        "Vercel hosts Tab and counts page views with Vercel Analytics.",
        "Vercel also stores pictures people upload, in its Vercel Blob service. Tab fetches a picture from there and serves it itself, so the browsers of people who see it never contact the storage.",
        "Resend delivers the emails Tab sends. It gets the recipient's address and the message, which includes the sign-in link.",
        "Resend also delivers notification emails, which Tab sends to your account's email address when someone invites you to a tab, asks to join or answers a request to join, records a payment with you, or marks a tab you pay or are paid on ready to settle up, and when a tab you own with unpaid balances is about to be marked settled, unless you turn them off. They include the tab's name, the other person's display name if someone did it, and for a payment its amount.",
        "Resend also delivers update emails about new features and improvements in Tab, only to people who turn them on in their notification settings. They go to your account's email address and carry nothing about anyone's tabs.",
        "Google, only if you choose Google sign-in. Tab asks Google for your account id and email address and nothing else. It uses them to sign you in, and a new account uses that email as its Tab email. Tab keeps no Google access tokens. Google knows you signed in to Tab, and its own privacy policy covers that.",
        "Microsoft Azure, only if you scan a receipt. It gets the photo, and nothing about your account. See the next section.",
      ],
    },
    {
      heading: "Receipt scanning",
      paragraphs: [
        "Scanning is optional. If you enter a receipt manually, no photo is sent anywhere.",
        "When you scan one, your browser shrinks the photo and removes hidden details such as where it was taken. It sends the photo to Tab's server, which sends it on to Microsoft Azure to be read.",
        "Tab never stores the photo. As soon as the scan ends, whether or not it worked, Tab asks Azure to delete the photo and what it read. If that request fails, Azure deletes them by itself after 24 hours.",
        "Receipt details you save are stored like any other expense.",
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
        "A tab nobody changes for a while is marked settled, which locks it but deletes nothing. Its owner can reopen it.",
        "A picture you uploaded is deleted when you upload another, choose a different picture and save, or delete your account. A browser that already loaded it can keep its own copy.",
        "Sign-in links expire after 15 minutes.",
        "A session stops working after 30 days without use, or when you sign out.",
        "The record of a scan is kept for one to two months, then removed the next time anyone scans a receipt.",
        "Deleting a tab removes its people, receipts, payments, groups, and notifications. Deleting a payment removes its notifications.",
        "Notifications about Tab's updates are removed with your account.",
        "Deleting your account removes it, its sign-in links, its connected Google account, its payment handles, its uploaded picture, and its notifications. Tabs you were on keep your name as a guest, and no amounts change. Payments you recorded keep their amounts, and only the person who paid can change them.",
      ],
    },
    {
      heading: "What you can do",
      items: [
        "Change your name, username, picture, and default currency on your account page, and sign out your other sessions there.",
        "Replace a picture you uploaded there, or remove it by choosing another one and saving.",
        "Choose there whether Tab tells you about each kind of activity, and about Tab's updates, in the app, by email, both, or neither. Update emails are off until you turn them on.",
        "Add, replace, or remove your payment handles there. A removed handle stops showing on every tab.",
        "Disconnect Google there, if you use it. Tab then removes the stored Google account id and email, and your Tab account and its email stay.",
        "If you own a tab, hand it to another participant or delete it in its settings. Your account can't be deleted while you own one.",
        "Delete your account on your account page. Downloading your data isn't available yet.",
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
