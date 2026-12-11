import { describe, expect, it, vi } from "vitest";

vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));
vi.mock("@/lib/auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth")>()),
  getSessionUser: async () => ({ id: 1 }),
}));
vi.mock("@/components/auth/sign-in-form", () => ({ SignInForm: () => null }));

const { default: SignInPage } = await import("../page");

const open = (next?: string) => SignInPage({ searchParams: Promise.resolve({ next }) });

describe("SignInPage for a signed-in visitor", () => {
  it("goes on to the page named by next", async () => {
    await expect(open("/e/abc")).rejects.toThrow(/^NEXT_REDIRECT:\/e\/abc$/);
  });

  it("goes to /tabs without a safe next", async () => {
    for (const next of [undefined, "//evil.test", "https://evil.test"]) {
      await expect(open(next)).rejects.toThrow(/^NEXT_REDIRECT:\/tabs$/);
    }
  });
});
