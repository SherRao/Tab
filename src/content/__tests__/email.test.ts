import { describe, expect, it } from "vitest";
import { invitationEmail, signInEmail } from "@/content/en/email";

describe("signInEmail", () => {
  it("renders the magic link without a return path", () => {
    expect(
      signInEmail({ url: "https://tab.test/auth/verify?token=abc", next: null }),
    ).toMatchObject({
      subject: "Your Tab sign-in link",
      text: "Open this link to sign in to Tab (valid for 15 minutes):\n\nhttps://tab.test/auth/verify?token=abc",
    });
  });

  it("appends the return path when there is one", () => {
    expect(signInEmail({ url: "https://tab.test/v", next: "/e/xyz" }).text).toBe(
      "Open this link to sign in to Tab (valid for 15 minutes):\n\nhttps://tab.test/v\n\nAfter signing in you will return to /e/xyz",
    );
  });
});

describe("invitationEmail", () => {
  it("renders the exact subject and body", () => {
    expect(
      invitationEmail({
        eventName: "Beach weekend",
        verifyUrl: "https://tab.test/auth/verify?token=t&next=%2Fe%2Fabc",
        eventUrl: "https://tab.test/e/abc",
      }),
    ).toMatchObject({
      subject: 'You\'re invited to the "Beach weekend" tab',
      text: [
        'You\'ve been invited to "Beach weekend" on Tab.',
        "",
        "Open this link and accept to join (it signs you in or creates your account):",
        "https://tab.test/auth/verify?token=t&next=%2Fe%2Fabc",
        "",
        "Once you accept, people who owe you money on that tab can see your payment handles.",
        "",
        "The link expires in 15 minutes. After that, sign in with this email address and accept on the tab:",
        "https://tab.test/e/abc",
      ].join("\n"),
    });
  });

  it("does not interpret braces inside the event name", () => {
    expect(
      invitationEmail({ eventName: "{eventName}", verifyUrl: "v", eventUrl: "e" }).subject,
    ).toBe('You\'re invited to the "{eventName}" tab');
  });
});

describe("HTML versions", () => {
  it("links the sign-in button to the magic link", () => {
    const { html } = signInEmail({ url: "https://tab.test/v?token=t&next=%2Fe", next: "/e" });
    expect(html).toContain('href="https://tab.test/v?token=t&amp;next=%2Fe"');
  });

  it("links an invitation to both the join link and the tab", () => {
    const { html } = invitationEmail({
      eventName: "Trip",
      verifyUrl: "https://tab.test/v?token=t",
      eventUrl: "https://tab.test/e/abc",
    });
    expect(html).toContain('href="https://tab.test/v?token=t"');
    expect(html).toContain('href="https://tab.test/e/abc"');
  });

  it("escapes markup in the tab name", () => {
    const { html, subject } = invitationEmail({
      eventName: `<a href="https://evil.test">Tom & Jo's</a>`,
      verifyUrl: "https://tab.test/v",
      eventUrl: "https://tab.test/e/abc",
    });
    expect(html).not.toContain('<a href="https://evil.test');
    expect(html).toContain(
      "&lt;a href=&quot;https://evil.test&quot;&gt;Tom &amp; Jo&#39;s&lt;/a&gt;",
    );
    expect(subject).toContain("Tom & Jo's");
  });
});
