import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));

let insertError: unknown;
vi.mock("@/db", () => {
  const db = {
    // The username availability check finds nobody.
    select: () => ({ from: () => ({ where: async () => [] }) }),
    insert: () => ({
      values: () => ({
        returning: async () => {
          throw insertError;
        },
      }),
    }),
    transaction: (run: (tx: unknown) => unknown) => run(db),
  };
  return { db };
});

const findUserByEmail = vi.fn();
const createSession = vi.fn();
vi.mock("@/lib/auth", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth")>();
  return {
    ...actual,
    readSignupToken: async () => "tok123",
    clearSignupToken: async () => {},
    consumeLoginToken: async () => ({ email: "someone@test.dev", participantId: null }),
    findUserByEmail,
    createSession,
  };
});

const { completeSignUpAction } = await import("@/lib/auth-actions");

function form() {
  const data = new FormData();
  data.set("username", "someone");
  data.set("displayName", "Someone");
  return data;
}

/** A Postgres unique violation, wrapped the way drizzle wraps driver errors. */
function uniqueViolation(constraint: string) {
  return new Error("Failed query", {
    cause: Object.assign(new Error("duplicate key"), {
      code: "23505",
      constraint_name: constraint,
    }),
  });
}

describe("completeSignUpAction when the user insert fails", () => {
  beforeEach(() => {
    findUserByEmail.mockReset().mockResolvedValue(null);
    createSession.mockReset();
  });

  it("signs in to the account that registered the email mid-flight", async () => {
    insertError = uniqueViolation("users_email_unique");
    findUserByEmail.mockResolvedValueOnce(null).mockResolvedValueOnce({ id: 7 });
    await expect(completeSignUpAction(null, form())).rejects.toThrow(/^NEXT_REDIRECT:\/tabs$/);
    expect(createSession).toHaveBeenCalledWith(7);
  });

  it("asks for a new link when the username was taken mid-flight", async () => {
    insertError = uniqueViolation("users_username_unique");
    await expect(completeSignUpAction(null, form())).rejects.toThrow(
      /^NEXT_REDIRECT:\/signin\?error=expired$/,
    );
    expect(createSession).not.toHaveBeenCalled();
  });

  it("rethrows any other database error", async () => {
    insertError = new Error("connection refused");
    await expect(completeSignUpAction(null, form())).rejects.toBe(insertError);
    expect(createSession).not.toHaveBeenCalled();
  });
});
