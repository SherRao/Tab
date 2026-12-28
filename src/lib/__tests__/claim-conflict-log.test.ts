import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));
// No username is taken; the invited participant's event has token "evt".
vi.mock("@/db", () => ({
  db: {
    select: () => ({
      from: () => ({
        where: async () => [],
        innerJoin: () => ({ where: async () => [{ shareToken: "evt" }] }),
      }),
    }),
  },
}));

const login = { email: "someone@test.dev", participantId: 7 };
const createSession = vi.hoisted(() => vi.fn());
vi.mock("@/lib/auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth")>()),
  peekLoginToken: async () => ({ ...login, hasAccount: true }),
  consumeLoginToken: async () => login,
  findUserByEmail: async () => ({ id: 42 }),
  readSignupToken: async () => "tok123",
  clearSignupToken: async () => {},
  createSession,
}));

const linkAccountToParticipant = vi.hoisted(() => vi.fn());
vi.mock("@/lib/participants", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/participants")>()),
  linkAccountToParticipant,
}));

const { GET } = await import("@/app/auth/verify/route");
const { completeSignUpAction } = await import("@/lib/auth-actions");
const { ParticipantError } = await import("@/lib/participants");

function signIn(next: string | null = "/tabs") {
  const url = new URL("https://tab.test/auth/verify?token=tok123");
  if (next) url.searchParams.set("next", next);
  return GET(new Request(url));
}

function signUp(next: string | null = "/tabs") {
  const data = new FormData();
  if (next) data.set("next", next);
  data.set("username", "someone");
  data.set("displayName", "Someone");
  return completeSignUpAction(null, data);
}

describe.each([
  ["magic-link sign-in", signIn],
  ["sign-up", signUp],
])("a claim conflict during %s", (_flow, run) => {
  const warn = vi.spyOn(console, "warn").mockImplementation(() => {});

  beforeEach(() => {
    warn.mockClear();
    createSession.mockClear();
    linkAccountToParticipant.mockReset();
  });

  it("is logged with ids and reason only, and the person is still signed in", async () => {
    linkAccountToParticipant.mockRejectedValue(new ParticipantError("already_participate"));
    await expect(run()).rejects.toThrow("NEXT_REDIRECT:/tabs");
    expect(createSession).toHaveBeenCalledWith(42);
    expect(warn.mock.calls).toEqual([
      ["[auth] participant not linked: participant=7 user=42 reason=already_participate"],
    ]);
  });

  it.each([
    ["no next", null],
    ["the invited event as next", "/e/evt"],
    ["a query on the invited event", "/e/evt?linkError=x"],
    ["an offsite next", "//evil.test/e/evt"],
  ])("shows the reason on the invited event with %s", async (_name, next) => {
    linkAccountToParticipant.mockRejectedValue(new ParticipantError("already_linked"));
    await expect(run(next)).rejects.toThrow(/^NEXT_REDIRECT:\/e\/evt\?linkError=already_linked$/);
  });

  it.each(["/tabs", "/e/other", "/e/evt/../other", "/e/evtx"])(
    "leaves a next of %s alone",
    async (next) => {
      linkAccountToParticipant.mockRejectedValue(new ParticipantError("already_linked"));
      await expect(run(next)).rejects.toThrow(`NEXT_REDIRECT:${next}`);
    },
  );

  it("adds no notice when the link succeeds", async () => {
    await expect(run("/e/evt")).rejects.toThrow(/^NEXT_REDIRECT:\/e\/evt$/);
  });

  it("logs nothing when the link succeeds", async () => {
    await expect(run()).rejects.toThrow("NEXT_REDIRECT:/tabs");
    expect(warn).not.toHaveBeenCalled();
  });
});
