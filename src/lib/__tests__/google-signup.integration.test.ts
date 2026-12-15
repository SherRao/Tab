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

let auth: typeof import("@/lib/auth");
let authActions: typeof import("@/lib/auth-actions");
let verify: typeof import("@/app/auth/verify/route");
let schema: typeof import("@/db/schema");
let db: typeof import("@/db").db;

const run = Math.random().toString(36).slice(2, 8);
const emailFor = (label: string) => `gsignup-${label}-${run}@test.dev`;

beforeAll(async () => {
  if (!hasDb) return;
  ({ db } = await import("@/db"));
  schema = await import("@/db/schema");
  auth = await import("@/lib/auth");
  authActions = await import("@/lib/auth-actions");
  verify = await import("@/app/auth/verify/route");
});

beforeEach(() => jar.clear());

function signUp(username: string) {
  const form = new FormData();
  form.set("username", username);
  form.set("displayName", "Sam");
  return authActions.completeSignUpAction(form);
}

const usersWith = (email: string) =>
  db.select().from(schema.users).where(eq(schema.users.email, email));
const identitiesWith = (subject: string) =>
  db.select().from(schema.userIdentities).where(eq(schema.userIdentities.subject, subject));

describe.skipIf(!hasDb)("google_signup tokens", () => {
  it("don't use up the email-link quota", async () => {
    const email = emailFor("quota");
    for (let i = 0; i < 6; i++) await auth.createGoogleSignupToken(email, `sub-${run}-quota`);
    expect(await auth.loginTokenRateOk(email)).toBe(true);
    for (let i = 0; i < 5; i++) await auth.createLoginToken(email);
    expect(await auth.loginTokenRateOk(email)).toBe(false);
  });

  it("carry the Google account, once, and only where signup asks for them", async () => {
    const email = emailFor("purpose");
    const token = await auth.createGoogleSignupToken(email.toUpperCase(), `sub-${run}-purpose`);
    expect(await auth.peekLoginToken(token)).toBeNull();
    expect(await auth.consumeLoginToken(token)).toBeNull();

    expect(await auth.peekLoginToken(token, auth.SIGNUP_TOKEN_PURPOSES)).toMatchObject({ email });
    expect(await auth.consumeLoginToken(token, auth.SIGNUP_TOKEN_PURPOSES)).toEqual({
      email,
      participantId: null,
      googleSubject: `sub-${run}-purpose`,
    });
    expect(await auth.consumeLoginToken(token, auth.SIGNUP_TOKEN_PURPOSES)).toBeNull();
  });

  it.each([["with an account"], ["without an account"]])(
    "don't work as a magic link for an address %s",
    async (label) => {
      const email = emailFor(label.replaceAll(" ", "-"));
      if (label === "with an account") {
        await db
          .insert(schema.users)
          .values({ email, username: `gv_${run}`, displayName: "Already here" });
      }
      const token = await auth.createGoogleSignupToken(email, `sub-${run}-${label}`);
      await expect(
        verify.GET(new Request(`https://tab.test/auth/verify?token=${token}`)),
      ).rejects.toThrow(/^NEXT_REDIRECT:\/signin\?error=expired$/);
      expect(jar.size).toBe(0);
    },
  );
});

describe.skipIf(!hasDb)("completeSignUpAction after Google", () => {
  it("creates one user connected to the Google account and signs them in", async () => {
    const email = emailFor("new");
    const subject = `sub-${run}-new`;
    await auth.setSignupToken(await auth.createGoogleSignupToken(email, subject));
    await expect(signUp(`gnew_${run}`)).rejects.toThrow(
      /^NEXT_REDIRECT:\/auth\/welcome\?next=%2Ftabs$/,
    );

    const created = await usersWith(email);
    expect(created).toHaveLength(1);
    const identities = await identitiesWith(subject);
    expect(identities).toHaveLength(1);
    expect(identities[0]).toMatchObject({ userId: created[0].id, provider: "google", email });
    expect(jar.has("tab_session")).toBe(true);
    expect(jar.has("tab_signup")).toBe(false);
  });

  it("connects the account that took the email while the form was open", async () => {
    const email = emailFor("race");
    const subject = `sub-${run}-race`;
    await auth.setSignupToken(await auth.createGoogleSignupToken(email, subject));
    const [winner] = await db
      .insert(schema.users)
      .values({ email, username: `gwin_${run}`, displayName: "Winner" })
      .returning();
    await expect(signUp(`glose_${run}`)).rejects.toThrow(/^NEXT_REDIRECT:\/tabs$/);

    expect(await usersWith(email)).toHaveLength(1);
    expect((await identitiesWith(subject))[0].userId).toBe(winner.id);
  });

  it("leaves a connection made mid-flight in place", async () => {
    const subject = `sub-${run}-held`;
    const [holder] = await db
      .insert(schema.users)
      .values({ email: emailFor("holder"), username: `ghold_${run}`, displayName: "Holder" })
      .returning();
    await auth.setSignupToken(await auth.createGoogleSignupToken(emailFor("late"), subject));
    await db
      .insert(schema.userIdentities)
      .values({ userId: holder.id, provider: "google", subject, email: "x@test.dev" });
    await expect(signUp(`glate_${run}`)).rejects.toThrow(
      /^NEXT_REDIRECT:\/auth\/welcome\?next=%2Ftabs$/,
    );

    const identities = await identitiesWith(subject);
    expect(identities.map((i) => i.userId)).toEqual([holder.id]);
  });

  it("connects nothing after an emailed link", async () => {
    const email = emailFor("link");
    await auth.setSignupToken(await auth.createLoginToken(email));
    await expect(signUp(`glink_${run}`)).rejects.toThrow(
      /^NEXT_REDIRECT:\/auth\/welcome\?next=%2Ftabs$/,
    );
    const [user] = await usersWith(email);
    const identities = await db
      .select()
      .from(schema.userIdentities)
      .where(eq(schema.userIdentities.userId, user.id));
    expect(identities).toEqual([]);
  });
});
