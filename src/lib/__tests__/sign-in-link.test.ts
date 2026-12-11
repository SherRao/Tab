import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));

const sent: { to: string; text: string }[] = [];
let delivers = true;
vi.mock("@/lib/email", () => ({
  sendEmail: async (email: { to: string; text: string }) => {
    sent.push(email);
    return delivers;
  },
}));

vi.mock("@/lib/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth")>();
  return {
    ...actual,
    appBaseUrl: () => "https://tab.test",
    loginTokenRateOk: async () => true,
    createLoginToken: async () => "tok123",
  };
});

const { requestSignInAction } = await import("@/lib/auth-actions");

function form(next?: string) {
  const data = new FormData();
  data.set("email", "someone@test.dev");
  if (next != null) data.set("next", next);
  return data;
}

describe("requestSignInAction", () => {
  beforeEach(() => {
    sent.length = 0;
    delivers = true;
  });

  it("puts the return path in the magic link", async () => {
    await expect(requestSignInAction(form("/account"))).rejects.toThrow("NEXT_REDIRECT");
    expect(sent[0].text).toContain("https://tab.test/auth/verify?token=tok123&next=%2Faccount");
  });

  it("sends a plain link when there's no return path", async () => {
    await expect(requestSignInAction(form())).rejects.toThrow("NEXT_REDIRECT");
    expect(sent[0].text).toMatch(/https:\/\/tab\.test\/auth\/verify\?token=tok123$/m);
    expect(sent[0].text).not.toContain("next=");
  });

  it("drops an unsafe return path", async () => {
    await expect(requestSignInAction(form("//evil.test"))).rejects.toThrow("NEXT_REDIRECT");
    expect(sent[0].text).not.toContain("next=");
  });

  it("keeps the return path on the redirect back to sign-in", async () => {
    await expect(requestSignInAction(form("/account"))).rejects.toThrow(
      /^NEXT_REDIRECT:\/signin\?sent=1&next=%2Faccount$/,
    );
    await expect(requestSignInAction(form())).rejects.toThrow(/^NEXT_REDIRECT:\/signin\?sent=1$/);
  });

  it("keeps the return path when the email can't be sent", async () => {
    delivers = false;
    await expect(requestSignInAction(form("/account"))).rejects.toThrow(
      /^NEXT_REDIRECT:\/signin\?error=send&next=%2Faccount$/,
    );
  });
});
