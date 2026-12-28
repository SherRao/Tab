import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));

// Records what the account insert was given; the username check finds nobody.
const inserted: Record<string, unknown>[] = [];
vi.mock("@/db", () => {
  const db = {
    select: () => ({ from: () => ({ where: async () => [] }) }),
    insert: () => ({
      values: (row: Record<string, unknown>) => {
        inserted.push(row);
        return {
          returning: async () => [{ id: 42, ...row, avatar: row.avatar ?? null }],
        };
      },
    }),
    transaction: (run: (tx: unknown) => unknown) => run(db),
  };
  return { db };
});

const createSession = vi.fn();
vi.mock("@/lib/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth")>();
  return {
    ...actual,
    readSignupToken: async () => "tok123",
    clearSignupToken: async () => {},
    consumeLoginToken: async () => ({ email: "newbie@test.dev", participantId: null }),
    findUserByEmail: async () => null,
    createSession,
  };
});

const { completeSignUpAction } = await import("@/lib/auth-actions");

function form(avatar?: string) {
  const data = new FormData();
  data.set("username", "newbie");
  data.set("displayName", "Newbie");
  data.set("next", "/e/abc");
  if (avatar !== undefined) data.set("avatar", avatar);
  return data;
}

describe("completeSignUpAction picture choice", () => {
  beforeEach(() => {
    inserted.length = 0;
    createSession.mockReset();
  });

  it("creates the account with the chosen preset and goes to the destination", async () => {
    await expect(completeSignUpAction(null, form("fox"))).rejects.toThrow(
      /^NEXT_REDIRECT:\/e\/abc$/,
    );
    expect(inserted[0]).toMatchObject({ username: "newbie", avatar: "preset:fox" });
    expect(createSession).toHaveBeenCalledWith(42);
  });

  it("creates the account with the generated picture when none is chosen", async () => {
    await expect(completeSignUpAction(null, form(""))).rejects.toThrow(/^NEXT_REDIRECT:\/e\/abc$/);
    expect(inserted[0].avatar).toBeNull();
  });

  it("treats a missing picture field as the generated picture", async () => {
    await expect(completeSignUpAction(null, form())).rejects.toThrow(/^NEXT_REDIRECT:\/e\/abc$/);
    expect(inserted[0].avatar).toBeNull();
  });

  it("refuses a preset outside the set and creates nothing", async () => {
    expect(await completeSignUpAction(null, form("not-a-preset"))).toMatchObject({
      error: "picture",
      values: { username: "newbie", displayName: "Newbie", avatar: "not-a-preset" },
    });
    expect(inserted).toHaveLength(0);
    expect(createSession).not.toHaveBeenCalled();
  });
});
