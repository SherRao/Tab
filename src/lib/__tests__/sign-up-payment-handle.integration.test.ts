import { beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { hasDb } from "./test-db";

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));

const jar = new Map<string, string>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => (jar.has(name) ? { name, value: jar.get(name)! } : undefined),
    set: (name: string, value: string, options?: { maxAge?: number }) => {
      if (options?.maxAge === 0) jar.delete(name);
      else jar.set(name, value);
    },
  }),
}));

// Lets one test hand the insert a handle the database refuses.
const rules = vi.hoisted(() => ({ parsed: null as unknown }));
vi.mock("@/lib/payment-handle-rules", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/payment-handle-rules")>();
  return {
    ...actual,
    parsePaymentHandle: (input: Parameters<typeof actual.parsePaymentHandle>[0]) =>
      rules.parsed ?? actual.parsePaymentHandle(input),
  };
});

let auth: typeof import("@/lib/auth");
let authActions: typeof import("@/lib/auth-actions");
let queries: typeof import("@/lib/queries");
let schema: typeof import("@/db/schema");
let db: typeof import("@/db").db;

const run = Math.random().toString(36).slice(2, 8);
const emailFor = (label: string) => `handle-${label}-${run}@test.dev`;

beforeAll(async () => {
  if (!hasDb) return;
  ({ db } = await import("@/db"));
  schema = await import("@/db/schema");
  auth = await import("@/lib/auth");
  authActions = await import("@/lib/auth-actions");
  queries = await import("@/lib/queries");
});

beforeEach(() => {
  jar.clear();
  rules.parsed = null;
});

function signUp(username: string, handle: string) {
  const form = new FormData();
  form.set("username", username);
  form.set("displayName", "Sam");
  form.set("service", "interac");
  form.set("handle", handle);
  return authActions.completeSignUpAction(null, form);
}

const usersWith = (email: string) =>
  db.select().from(schema.users).where(eq(schema.users.email, email));

describe.skipIf(!hasDb)("signing up with a payment handle", () => {
  it("saves both, after a rejected handle on the same link", async () => {
    const email = emailFor("both");
    await auth.setSignupToken(await auth.createLoginToken(email));

    expect(await signUp(`hboth_${run}`, "not an email")).toMatchObject({
      error: "payment_interac_invalid",
    });
    expect(await usersWith(email)).toEqual([]);

    await expect(signUp(`hboth_${run}`, "sam@example.com")).rejects.toThrow(
      /^NEXT_REDIRECT:\/tabs$/,
    );
    const [user] = await usersWith(email);
    expect(await queries.getPaymentHandles(user.id)).toEqual([
      { service: "interac", label: null, handle: "sam@example.com" },
    ]);
  });

  it("creates no account when the handle can't be saved", async () => {
    const email = emailFor("neither");
    await auth.setSignupToken(await auth.createLoginToken(email));
    // Breaks the column's NOT NULL.
    rules.parsed = { ok: true, value: { service: "interac", label: null, handle: null } };

    await expect(signUp(`hnone_${run}`, "sam@example.com")).rejects.toMatchObject({
      cause: { code: "23502" },
    });
    expect(await usersWith(email)).toEqual([]);
    expect(jar.has("tab_session")).toBe(false);
  });

  it("leaves an existing account's handles alone", async () => {
    const email = emailFor("existing");
    await auth.setSignupToken(await auth.createLoginToken(email));
    const [user] = await db
      .insert(schema.users)
      .values({ email, username: `hold_${run}`, displayName: "Here first" })
      .returning();
    await db
      .insert(schema.paymentHandles)
      .values({ userId: user.id, service: "interac", handle: "first@example.com" });

    await expect(signUp(`hnew_${run}`, "sam@example.com")).rejects.toThrow(
      /^NEXT_REDIRECT:\/tabs$/,
    );
    expect(await queries.getPaymentHandles(user.id)).toEqual([
      { service: "interac", label: null, handle: "first@example.com" },
    ]);
  });
});
