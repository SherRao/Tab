import { beforeEach, describe, expect, it, vi } from "vitest";
import { getTableName, type Table } from "drizzle-orm";

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));

// Records each insert by table, and whether it ran inside the transaction.
const inserted: { table: string; row: Record<string, unknown>; inTransaction: boolean }[] = [];
let usernameTaken = false;
vi.mock("@/db", () => {
  const connection = (inTransaction: boolean) => ({
    select: () => ({ from: () => ({ where: async () => (usernameTaken ? [{ id: 1 }] : []) }) }),
    insert: (table: Table) => ({
      values: (row: Record<string, unknown>) => {
        inserted.push({ table: getTableName(table), row, inTransaction });
        return { returning: async () => [{ id: 42, ...row }] };
      },
    }),
  });
  return {
    db: {
      ...connection(false),
      transaction: (run: (tx: unknown) => unknown) => run(connection(true)),
    },
  };
});

const consumeLoginToken = vi.fn();
const findUserByEmail = vi.fn();
const createSession = vi.fn();
vi.mock("@/lib/auth", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/lib/auth")>()),
  readSignupToken: async () => "tok123",
  clearSignupToken: async () => {},
  consumeLoginToken,
  findUserByEmail,
  createSession,
}));

const { completeSignUpAction } = await import("@/lib/auth-actions");

function form(fields: Record<string, string> = {}) {
  const data = new FormData();
  const all = { username: "Sam", displayName: "Sam S", avatar: "fox", ...fields };
  for (const [name, value] of Object.entries(all)) data.set(name, value);
  return data;
}

const handleRows = () => inserted.filter((i) => i.table === "payment_handles");

beforeEach(() => {
  inserted.length = 0;
  usernameTaken = false;
  consumeLoginToken.mockReset().mockResolvedValue({ email: "sam@test.dev", participantId: null });
  findUserByEmail.mockReset().mockResolvedValue(null);
  createSession.mockReset();
});

describe("completeSignUpAction payment handle", () => {
  it("saves a handle with the account, in one transaction", async () => {
    await expect(
      completeSignUpAction(null, form({ service: "interac", handle: " sam@example.com " })),
    ).rejects.toThrow(/^NEXT_REDIRECT:\/tabs$/);
    expect(inserted.map((i) => [i.table, i.inTransaction])).toEqual([
      ["users", true],
      ["payment_handles", true],
    ]);
    expect(handleRows()[0].row).toEqual({
      userId: 42,
      service: "interac",
      label: null,
      handle: "sam@example.com",
    });
  });

  it.each([
    ["the default service", { service: "interac", handle: "" }],
    ["another service", { service: "venmo", handle: "  " }],
    ["Other with a blank name", { service: "other", label: " ", handle: "" }],
    ["no payment fields at all", {}],
  ])("creates the account without one when left blank with %s", async (_, fields) => {
    await expect(completeSignUpAction(null, form(fields))).rejects.toThrow(
      /^NEXT_REDIRECT:\/tabs$/,
    );
    expect(inserted.map((i) => i.table)).toEqual(["users"]);
  });

  it.each([
    [
      "an invalid handle",
      { service: "interac", label: "", handle: "not an email" },
      "payment_interac_invalid",
    ],
    [
      "a card number",
      { service: "other", label: "Visa", handle: "4242 4242 4242 4242" },
      "payment_card_number",
    ],
    [
      "a service name without a handle",
      { service: "other", label: "Wise", handle: "" },
      "payment_other_invalid",
    ],
    [
      "an unknown service",
      { service: "bank", label: "", handle: "sam" },
      "payment_service_invalid",
    ],
  ])("returns %s with every field, and keeps the token", async (_, fields, error) => {
    expect(await completeSignUpAction(null, form(fields))).toEqual({
      error,
      values: { username: "Sam", displayName: "Sam S", avatar: "fox", ...fields },
      attempt: 1,
    });
    expect(consumeLoginToken).not.toHaveBeenCalled();
    expect(inserted).toEqual([]);
    expect(createSession).not.toHaveBeenCalled();
  });

  it("returns the handle when another field is rejected, counting attempts", async () => {
    usernameTaken = true;
    const fields = { service: "other", label: "Wise", handle: "@sam" };
    const first = await completeSignUpAction(null, form(fields));
    expect(first).toMatchObject({ error: "username", values: fields, attempt: 1 });
    expect(await completeSignUpAction(first, form(fields))).toMatchObject({ attempt: 2 });
  });

  it("signs in to an account the email already has, and writes nothing", async () => {
    findUserByEmail.mockResolvedValue({ id: 7 });
    await expect(
      completeSignUpAction(null, form({ service: "interac", handle: "sam@example.com" })),
    ).rejects.toThrow(/^NEXT_REDIRECT:\/tabs$/);
    expect(createSession).toHaveBeenCalledWith(7);
    expect(inserted).toEqual([]);
  });
});
