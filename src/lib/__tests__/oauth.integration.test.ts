import { beforeAll, describe, expect, it } from "vitest";
import { and, eq } from "drizzle-orm";
import { hasDb } from "./test-db";

let oauth: typeof import("@/lib/oauth");
let auth: typeof import("@/lib/auth");
let schema: typeof import("@/db/schema");
let db: typeof import("@/db").db;

const run = Math.random().toString(36).slice(2, 8);
let seq = 0;

beforeAll(async () => {
  if (!hasDb) return;
  ({ db } = await import("@/db"));
  schema = await import("@/db/schema");
  auth = await import("@/lib/auth");
  oauth = await import("@/lib/oauth");
});

async function seedUser() {
  const n = ++seq;
  const [user] = await db
    .insert(schema.users)
    .values({
      email: `oauth-${n}-${run}@test.dev`,
      username: `oa${n}_${run}`,
      displayName: `OAuth ${n}`,
    })
    .returning();
  return user;
}

/** A Google account nobody has used yet. */
function google(overrides: { email?: string; emailVerified?: boolean } = {}) {
  const n = ++seq;
  return {
    subject: `oauth-sub-${n}-${run}`,
    email: `oauth-google-${n}-${run}@test.dev`,
    emailVerified: true,
    ...overrides,
  };
}

const signIn = (claims: ReturnType<typeof google>) =>
  oauth.resolveGoogleSignIn(claims, { kind: "signin", next: null });
const connect = (claims: ReturnType<typeof google>, userId: number) =>
  oauth.resolveGoogleSignIn(claims, { kind: "connect", userId });

const identitiesOf = (userId: number) =>
  db
    .select({ subject: schema.userIdentities.subject, email: schema.userIdentities.email })
    .from(schema.userIdentities)
    .where(
      and(eq(schema.userIdentities.userId, userId), eq(schema.userIdentities.provider, "google")),
    );
const signupTokensFor = (email: string) =>
  db.select().from(schema.authTokens).where(eq(schema.authTokens.email, email));

describe.skipIf(!hasDb)("continuing with Google", () => {
  it("sends a new verified email to signup and creates no account", async () => {
    const claims = google();
    const outcome = await signIn(claims);
    if (outcome.kind !== "signUp") throw new Error(`unexpected ${outcome.kind}`);
    expect(await auth.peekLoginToken(outcome.token, auth.SIGNUP_TOKEN_PURPOSES)).toEqual({
      email: claims.email,
      participantId: null,
      hasAccount: false,
    });
    expect(await auth.findUserByEmail(claims.email)).toBeNull();
  });

  it("joins the account with the same email, whatever its case", async () => {
    const user = await seedUser();
    const claims = google({ email: user.email.toUpperCase() });
    expect(await signIn(claims)).toEqual({ kind: "signIn", userId: user.id });
    expect(await identitiesOf(user.id)).toEqual([{ subject: claims.subject, email: user.email }]);
  });

  it("knows a returning Google account by id after its email changed", async () => {
    const user = await seedUser();
    const other = await seedUser();
    const claims = google({ email: user.email });
    await signIn(claims);

    // The new email belongs to another account, and isn't even verified.
    const changed = { ...claims, email: other.email, emailVerified: false };
    expect(await signIn(changed)).toEqual({ kind: "signIn", userId: user.id });
    expect(await identitiesOf(user.id)).toEqual([{ subject: claims.subject, email: other.email }]);
    expect(await identitiesOf(other.id)).toEqual([]);
  });

  it("refuses an unverified email that matches an account", async () => {
    const user = await seedUser();
    const claims = google({ email: user.email, emailVerified: false });
    expect(await signIn(claims)).toEqual({ kind: "error", code: "google_unverified" });
    expect(await identitiesOf(user.id)).toEqual([]);
  });

  it("refuses an unverified email that matches no account", async () => {
    const claims = google({ emailVerified: false });
    expect(await signIn(claims)).toEqual({ kind: "error", code: "google_unverified" });
    expect(await signupTokensFor(claims.email)).toEqual([]);
  });

  it("signs in by email without replacing the connected Google account", async () => {
    const user = await seedUser();
    const first = google();
    await connect(first, user.id);
    expect(await signIn(google({ email: user.email }))).toEqual({
      kind: "signIn",
      userId: user.id,
    });
    expect((await identitiesOf(user.id)).map((i) => i.subject)).toEqual([first.subject]);
  });

  it("resolves two first sign-ins at once to one connection", async () => {
    const user = await seedUser();
    const claims = google({ email: user.email });
    const outcomes = await Promise.all([signIn(claims), signIn(claims), signIn(claims)]);
    expect(outcomes).toEqual(Array(3).fill({ kind: "signIn", userId: user.id }));
    expect(await identitiesOf(user.id)).toHaveLength(1);
  });
});

describe.skipIf(!hasDb)("connecting Google", () => {
  it("accepts any unused Google account and leaves the account's email alone", async () => {
    const user = await seedUser();
    const claims = google({ emailVerified: false });
    expect(await connect(claims, user.id)).toEqual({ kind: "connected" });
    expect(await signIn(claims)).toEqual({ kind: "signIn", userId: user.id });
    expect((await auth.findUserByEmail(user.email))?.id).toBe(user.id);
  });

  it("is a no-op for the Google account already connected", async () => {
    const user = await seedUser();
    const claims = google();
    await connect(claims, user.id);
    expect(await connect(claims, user.id)).toEqual({ kind: "connected" });
    expect(await identitiesOf(user.id)).toHaveLength(1);
  });

  it("refuses a Google account another user has, even with the same email", async () => {
    const holder = await seedUser();
    const user = await seedUser();
    const claims = google({ email: user.email });
    await connect(claims, holder.id);
    expect(await connect(claims, user.id)).toEqual({ kind: "error", code: "google_in_use" });
    expect(await identitiesOf(user.id)).toEqual([]);
    expect(await identitiesOf(holder.id)).toHaveLength(1);
  });

  it("refuses a second Google account for the same user", async () => {
    const user = await seedUser();
    const first = google();
    await connect(first, user.id);
    expect(await connect(google(), user.id)).toEqual({
      kind: "error",
      code: "google_already_connected",
    });
    expect((await identitiesOf(user.id)).map((i) => i.subject)).toEqual([first.subject]);
  });
});
