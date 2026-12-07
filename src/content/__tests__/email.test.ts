import { describe, expect, it } from "vitest";
import { invitationEmail, signInEmail } from "@/content/en/email";

describe("signInEmail", () => {
  it("renders the magic link without a return path", () => {
    expect(signInEmail({ url: "https://tab.test/auth/verify?token=abc", next: null })).toEqual({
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
    ).toEqual({
      subject: 'You\'re on "Beach weekend" — join your tab',
      text: [
        'You\'ve been added to "Beach weekend" on Tab.',
        "",
        "Open this link to join (it signs you in or creates your account):",
        "https://tab.test/auth/verify?token=t&next=%2Fe%2Fabc",
        "",
        "The link expires in 15 minutes — you can always reach the tab at:",
        "https://tab.test/e/abc",
      ].join("\n"),
    });
  });

  it("does not interpret braces inside the event name", () => {
    expect(
      invitationEmail({ eventName: "{eventName}", verifyUrl: "v", eventUrl: "e" }).subject,
    ).toBe('You\'re on "{eventName}" — join your tab');
  });
});
