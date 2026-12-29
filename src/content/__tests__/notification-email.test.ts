import { describe, expect, it } from "vitest";
import { notificationEmail } from "@/content/en/email";
import type { NotificationContext } from "@/lib/queries";

type View = Omit<NotificationContext, "recipientEmail" | "createdAt">;

const tab = { name: "Tofino weekend", shareToken: "tok", currency: "CAD" };
const links = {
  eventUrl: "https://tab.test/e/tok",
  settingsUrl: "https://tab.test/account#notifications",
};

const views: Record<string, View> = {
  added_to_tab: { type: "added_to_tab", tab, actorName: "Maya" },
  claim_requested: { type: "claim_requested", tab, actorName: "Sam", guestName: "Sammy" },
  claim_approved: { type: "claim_approved", tab, actorName: "Maya", guestName: "Sammy" },
  claim_denied: { type: "claim_denied", tab, actorName: "Maya", guestName: "Sammy" },
  tab_ready: { type: "tab_ready", tab, actorName: "Maya" },
  payment_recorded: {
    type: "payment_recorded",
    tab,
    actorName: "Maya",
    payment: {
      amountCents: 2050,
      fromName: "Jo",
      toName: "Sam",
      direction: "to_you",
      actorIsCounterpart: false,
    },
  },
};

describe("notificationEmail", () => {
  it.each(Object.entries(views))("names the actor and the tab for %s", (_, view) => {
    const email = notificationEmail(view, links);
    expect(email.subject).toContain("Tofino weekend");
    expect(email.text).toContain(view.actorName);
    expect(email.text).toContain('In "Tofino weekend" on Tab.');
    expect(email.text).toContain(links.eventUrl);
    expect(email.html).toContain("Open the tab");
  });

  it("renders the exact claim request and payment wording", () => {
    expect(notificationEmail(views.claim_requested, links)).toMatchObject({
      subject: 'Sam asked to join "Tofino weekend" as "Sammy"',
      text: [
        "Sam asked to join as Sammy.",
        'In "Tofino weekend" on Tab.',
        "",
        links.eventUrl,
        "",
        "Change which emails you get:",
        links.settingsUrl,
      ].join("\n"),
    });
    const payment = notificationEmail(views.payment_recorded, links);
    expect(payment.subject).toBe('Jo paid you CA$20.50 in "Tofino weekend"');
    expect(payment.text).toContain("Jo paid you CA$20.50.\nRecorded by Maya.");
  });

  it("says a tab is ready, with no amount and an escaped name", () => {
    const email = notificationEmail(
      { ...views.tab_ready, tab: { ...tab, name: "<b>Trip</b>" } },
      links,
    );
    expect(email.subject).toBe('"<b>Trip</b>" is ready to settle up');
    expect(email.text).toContain("Maya marked this tab ready to settle up.");
    expect(email.text).not.toContain("CA$");
    expect(email.html).not.toContain("<b>Trip");
  });

  it("warns that a tab will settle and how to keep it open, naming no one and no amount", () => {
    const email = notificationEmail(
      { type: "tab_settling", tab: { ...tab, name: "<b>Trip</b>" }, actorName: null },
      links,
    );
    expect(email.subject).toBe('"<b>Trip</b>" will be marked settled soon');
    for (const body of [email.text, email.html]) {
      expect(body).toContain("in about 3 days.");
      expect(body).toContain("To keep it open, change anything on the tab");
      expect(body).toContain("save them as they are");
      expect(body).not.toMatch(/CA\$|Someone/);
    }
    expect(email.html).not.toContain("<b>Trip");
  });

  it("shows a JPY amount in whole yen", () => {
    const email = notificationEmail(
      {
        ...views.payment_recorded,
        tab: { ...tab, currency: "JPY" },
        payment: { ...views.payment_recorded.payment!, actorIsCounterpart: true },
      },
      links,
    );
    expect(email.subject).toBe('Jo paid you ¥2,050 in "Tofino weekend"');
    expect(email.text).not.toContain("Recorded by");
  });

  it("words a payment the recipient made", () => {
    const email = notificationEmail(
      {
        ...views.payment_recorded,
        payment: { ...views.payment_recorded.payment!, direction: "from_you" },
      },
      links,
    );
    expect(email.subject).toBe('You paid Sam CA$20.50 in "Tofino weekend"');
  });

  it("names a deleted actor with the fallback", () => {
    expect(notificationEmail({ ...views.added_to_tab, actorName: null }, links).subject).toBe(
      'Someone invited you to "Tofino weekend"',
    );
  });

  it("links to the settings and to the right part of the tab", () => {
    const html = notificationEmail(views.claim_requested, {
      eventUrl: "https://tab.test/e/tok#claims",
      settingsUrl: links.settingsUrl,
    }).html;
    expect(html).toContain('href="https://tab.test/e/tok#claims"');
    expect(html).toContain("/account#notifications");
    const payment = notificationEmail(views.payment_recorded, {
      eventUrl: "https://tab.test/e/tok?view=settle",
      settingsUrl: links.settingsUrl,
    });
    expect(payment.text).toContain("https://tab.test/e/tok?view=settle");
    expect(payment.text.endsWith("/account#notifications")).toBe(true);
  });

  it("escapes markup in the tab and actor names", () => {
    const html = notificationEmail(
      { ...views.added_to_tab, tab: { ...tab, name: "<b>Trip</b>" }, actorName: "Maya & Co" },
      links,
    ).html;
    expect(html).not.toContain("<b>Trip</b>");
    expect(html).toContain("&lt;b&gt;Trip&lt;/b&gt;");
    expect(html).toContain("Maya &amp; Co");
  });
});
