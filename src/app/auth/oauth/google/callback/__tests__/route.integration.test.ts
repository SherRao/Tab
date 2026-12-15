import { afterAll, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { eq } from "drizzle-orm";
import { idTokenClaims, tokenResponse } from "@/lib/__tests__/fake-google";
import { hasDb } from "@/lib/__tests__/test-db";

vi.mock("next/cache", () => ({ revalidatePath: () => {} }));
vi.mock("next/navigation", () => ({
  redirect: (url: string) => {
    throw new Error(`NEXT_REDIRECT:${url}`);
  },
}));

const jar = new Map<string, { value: string; options: Record<string, unknown> }>();
vi.mock("next/headers", () => ({
  cookies: async () => ({
    get: (name: string) => jar.get(name),
    set: (name: string, value: string, options: Record<string, unknown>) => {
      if (options.maxAge === 0) jar.delete(name);
      else jar.set(name, { value, options });
    },
    delete: (name: string) => void jar.delete(name),
  }),
}));

let auth: typeof import("@/lib/auth");
let authActions: typeof import("@/lib/auth-actions");
let accountActions: typeof import("@/lib/account-actions");
let callback: typeof import("../route");
let schema: typeof import("@/db/schema");
let db: typeof import("@/db").db;

const run = Math.random().toString(36).slice(2, 8);
let seq = 0;

/** What the stubbed Google token endpoint answers, and what it was sent. */
let claims: Record<string, unknown> = {};
let tokenStatus = 200;
const tokenRequests: { url: string; body: URLSearchParams }[] = [];
const logged: string[] = [];

beforeAll(async () => {
  vi.stubEnv("GOOGLE_CLIENT_ID", "client-id");
  vi.stubEnv("GOOGLE_CLIENT_SECRET", "client-secret");
  vi.stubEnv("NEXT_APP_URL", "https://tab.test");
  vi.stubGlobal("fetch", async (url: string, init: { body: URLSearchParams }) => {
    tokenRequests.push({ url, body: init.body });
    if (tokenStatus !== 200) {
      return Response.json(
        { error: "invalid_grant", error_description: "secret-detail" },
        { status: tokenStatus },
      );
    }
    return tokenResponse(claims);
  });
  vi.spyOn(console, "error").mockImplementation((...args) => void logged.push(args.join(" ")));
  if (!hasDb) return;
  ({ db } = await import("@/db"));
  schema = await import("@/db/schema");
  auth = await import("@/lib/auth");
  authActions = await import("@/lib/auth-actions");
  accountActions = await import("@/lib/account-actions");
  callback = await import("../route");
});

afterAll(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

beforeEach(() => {
  jar.clear();
  tokenRequests.length = 0;
  logged.length = 0;
  tokenStatus = 200;
  vi.stubEnv("GOOGLE_CLIENT_ID", "client-id");
  vi.stubEnv("NEXT_APP_URL", "https://tab.test");
  vi.stubEnv("NODE_ENV", "test");
});

/** Where a server action or route handler redirected to. */
async function redirectOf(work: Promise<unknown>): Promise<string> {
  try {
    await work;
  } catch (err) {
    const message = (err as Error).message;
    if (message.startsWith("NEXT_REDIRECT:")) return message.slice("NEXT_REDIRECT:".length);
    throw err;
  }
  throw new Error("expected a redirect");
}

/** A Google account nobody has used yet, as ID token claims. */
function googleClaims(overrides: Record<string, unknown> = {}) {
  const n = ++seq;
  return idTokenClaims({
    sub: `cb-sub-${n}-${run}`,
    email: `cb-google-${n}-${run}@test.dev`,
    ...overrides,
  });
}

async function seedUser() {
  const n = ++seq;
  const [user] = await db
    .insert(schema.users)
    .values({ email: `cb-${n}-${run}@test.dev`, username: `cb${n}_${run}`, displayName: "CB" })
    .returning();
  return user;
}

async function startSignIn(next = "") {
  const form = new FormData();
  form.set("next", next);
  return new URL(await redirectOf(authActions.startGoogleSignInAction(form)));
}

const startConnect = async () => new URL(await redirectOf(accountActions.connectGoogleAction()));

/** Google sending the browser back, with the state it was given. */
function comeBack(start: URL, params: Record<string, string> = { code: "auth-code" }) {
  // Behind a proxy or an alias, the request's host isn't the one Google was given.
  const url = new URL("http://internal.test:3000/auth/oauth/google/callback");
  url.searchParams.set("state", start.searchParams.get("state")!);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  return redirectOf(callback.GET(new Request(url)));
}

const sessionUser = async () => {
  const token = jar.get("tab_session")?.value;
  if (!token) return null;
  const [row] = await db
    .select({ userId: schema.sessions.userId })
    .from(schema.sessions)
    .where(eq(schema.sessions.tokenHash, auth.hashToken(token)));
  return row?.userId ?? null;
};
const ownerOf = async (subject: unknown) => {
  const [row] = await db
    .select({ userId: schema.userIdentities.userId })
    .from(schema.userIdentities)
    .where(eq(schema.userIdentities.subject, String(subject)));
  return row?.userId ?? null;
};

describe.skipIf(!hasDb)("starting a Google sign-in", () => {
  it("sends a PKCE request and keeps its secrets in a short-lived httpOnly cookie", async () => {
    const url = await startSignIn("/e/abc");
    expect(url.origin + url.pathname).toBe("https://accounts.google.com/o/oauth2/v2/auth");
    expect(Object.fromEntries(url.searchParams)).toMatchObject({
      client_id: "client-id",
      redirect_uri: "https://tab.test/auth/oauth/google/callback",
      response_type: "code",
      scope: "openid email",
      code_challenge_method: "S256",
      prompt: "select_account",
    });
    const cookie = jar.get("tab_oauth")!;
    expect(cookie.options).toMatchObject({
      httpOnly: true,
      sameSite: "lax",
      path: "/auth/oauth",
      maxAge: 600,
    });
    const { verifier } = JSON.parse(cookie.value);
    expect(url.toString()).not.toContain(verifier);

    claims = googleClaims();
    await comeBack(url);
    const [request] = tokenRequests;
    expect(request.url).toBe("https://oauth2.googleapis.com/token");
    expect(request.body.get("code_verifier")).toBe(verifier);
    expect(request.body.get("code")).toBe("auth-code");
    // Google refuses the code unless this repeats the first request's exactly.
    expect(request.body.get("redirect_uri")).toBe(url.searchParams.get("redirect_uri"));
  });

  it("goes nowhere when Google isn't configured", async () => {
    vi.stubEnv("GOOGLE_CLIENT_ID", "");
    expect(await redirectOf(authActions.startGoogleSignInAction(new FormData()))).toBe(
      "/signin?error=google_failed",
    );
    expect(jar.size).toBe(0);
  });

  it("returns to where it started when production has no NEXT_APP_URL", async () => {
    await auth.createSession((await seedUser()).id);
    vi.stubEnv("NODE_ENV", "production");
    vi.stubEnv("VERCEL_ENV", "production");
    vi.stubEnv("NEXT_APP_URL", "");
    const form = new FormData();
    form.set("next", "/e/abc");
    expect(await redirectOf(authActions.startGoogleSignInAction(form))).toBe(
      "/signin?error=google_failed&next=%2Fe%2Fabc",
    );
    expect(await redirectOf(accountActions.connectGoogleAction())).toBe(
      "/account?error=google_failed",
    );
    expect(jar.has("tab_oauth")).toBe(false);
    expect(logged).toHaveLength(2);
    expect(logged[0]).toContain("NEXT_APP_URL must be set in production");
  });
});

describe.skipIf(!hasDb)("the sign-in callback", () => {
  it("takes a new person through signup, then straight in next time", async () => {
    claims = googleClaims();
    expect(await comeBack(await startSignIn("/e/abc"))).toBe("/auth/signup?next=%2Fe%2Fabc");
    expect(jar.has("tab_session")).toBe(false);
    expect(jar.has("tab_oauth")).toBe(false);

    const form = new FormData();
    form.set("username", `cbnew_${run}`);
    form.set("displayName", "New");
    form.set("next", "/e/abc");
    expect(await redirectOf(authActions.completeSignUpAction(form))).toBe(
      "/auth/welcome?next=%2Fe%2Fabc",
    );
    const userId = await sessionUser();
    expect(userId).not.toBeNull();
    expect(await ownerOf(claims.sub)).toBe(userId);

    jar.clear();
    expect(await comeBack(await startSignIn())).toBe("/tabs");
    expect(await sessionUser()).toBe(userId);
  });

  it("joins an existing account with the same verified email", async () => {
    const user = await seedUser();
    claims = googleClaims({ email: user.email });
    expect(await comeBack(await startSignIn("/account"))).toBe("/account");
    expect(await sessionUser()).toBe(user.id);
    expect(await ownerOf(claims.sub)).toBe(user.id);
  });

  it("refuses an unverified email and keeps the return path", async () => {
    const user = await seedUser();
    claims = googleClaims({ email: user.email, email_verified: false });
    expect(await comeBack(await startSignIn("/e/abc"))).toBe(
      "/signin?error=google_unverified&next=%2Fe%2Fabc",
    );
    expect(jar.size).toBe(0);
  });

  it("never follows an offsite return path", async () => {
    const user = await seedUser();
    claims = googleClaims({ email: user.email });
    expect(await comeBack(await startSignIn("//evil.test"))).toBe("/tabs");
  });

  it("returns quietly from a cancel", async () => {
    expect(await comeBack(await startSignIn(), { error: "access_denied" })).toBe("/signin");
    expect(await comeBack(await startSignIn("/e/abc"), { error: "access_denied" })).toBe(
      "/signin?next=%2Fe%2Fabc",
    );
    expect(tokenRequests).toEqual([]);
  });

  it("refuses a state this browser didn't start, cancel or not", async () => {
    const start = await startSignIn();
    start.searchParams.set("state", "forged");
    expect(await comeBack(start)).toBe("/signin?error=google_failed");
    // A forged cancel gets the error too, not the quiet return a real one gets.
    expect(await comeBack(await startSignIn(), { state: "x", error: "access_denied" })).toBe(
      "/signin?error=google_failed",
    );
    expect(tokenRequests).toEqual([]);
    expect(jar.size).toBe(0);
  });

  it("refuses a callback without the cookie, and a second use of one", async () => {
    claims = googleClaims();
    const start = await startSignIn();
    const cookie = jar.get("tab_oauth")!;
    jar.clear();
    expect(await comeBack(start)).toBe("/signin?error=google_failed");
    expect(tokenRequests).toEqual([]);

    jar.set("tab_oauth", cookie);
    await comeBack(start);
    expect(await comeBack(start)).toBe("/signin?error=google_failed");
    expect(tokenRequests).toHaveLength(1);
  });

  it.each([
    ["another app's token", { aud: "other" }],
    ["another issuer", { iss: "https://evil.test" }],
    ["an expired token", { exp: 1 }],
  ])("refuses %s", async (_name, overrides) => {
    const user = await seedUser();
    claims = googleClaims({ email: user.email, ...overrides });
    expect(await comeBack(await startSignIn())).toBe("/signin?error=google_failed");
    expect(jar.size).toBe(0);
    expect(await ownerOf(claims.sub)).toBeNull();
  });

  it("fails on a refused code or a missing one, and logs no secrets", async () => {
    tokenStatus = 400;
    const start = await startSignIn();
    const { verifier } = JSON.parse(jar.get("tab_oauth")!.value);
    expect(await comeBack(start)).toBe("/signin?error=google_failed");
    expect(await comeBack(await startSignIn(), {})).toBe("/signin?error=google_failed");
    expect(logged).toEqual([
      "[auth] google sign-in failed: server responded with an error in the response body (invalid_grant)",
      "[auth] google sign-in failed: invalid response encountered (OAUTH_INVALID_RESPONSE)",
    ]);
    expect(logged.join()).not.toContain(verifier);
    expect(tokenRequests).toHaveLength(1);
  });

  it("fails when Google was switched off meanwhile", async () => {
    const start = await startSignIn();
    vi.stubEnv("GOOGLE_CLIENT_ID", "");
    expect(await comeBack(start)).toBe("/signin?error=google_failed");
    expect(tokenRequests).toEqual([]);
  });
});

describe.skipIf(!hasDb)("the connect callback", () => {
  it("connects the session user, whatever the Google email", async () => {
    const user = await seedUser();
    await auth.createSession(user.id);
    claims = googleClaims({ email_verified: false });
    expect(await comeBack(await startConnect())).toBe("/account?saved=google_connected");
    expect(await ownerOf(claims.sub)).toBe(user.id);
    expect(await sessionUser()).toBe(user.id);
  });

  it("reports a Google account another user has", async () => {
    const holder = await seedUser();
    claims = googleClaims({ email: holder.email });
    await comeBack(await startSignIn());
    const user = await seedUser();
    await auth.createSession(user.id);
    expect(await comeBack(await startConnect())).toBe("/account?error=google_in_use");
    expect(await ownerOf(claims.sub)).toBe(holder.id);
  });

  it("returns quietly to the account page from a cancel", async () => {
    await auth.createSession((await seedUser()).id);
    expect(await comeBack(await startConnect(), { error: "access_denied" })).toBe("/account");
  });

  it("connects nobody when someone else is signed in by the time Google returns", async () => {
    await auth.createSession((await seedUser()).id);
    const start = await startConnect();
    const second = await seedUser();
    await auth.createSession(second.id);
    claims = googleClaims();
    expect(await comeBack(start)).toBe("/account?error=google_failed");
    expect(await ownerOf(claims.sub)).toBeNull();
    expect(tokenRequests).toEqual([]);
  });

  it("connects nobody when the session ended by the time Google returns", async () => {
    await auth.createSession((await seedUser()).id);
    const start = await startConnect();
    await auth.destroySession();
    claims = googleClaims();
    expect(await comeBack(start)).toBe("/signin?error=google_failed&next=%2Faccount");
    expect(await ownerOf(claims.sub)).toBeNull();
  });

  it("needs a session to start", async () => {
    expect(await redirectOf(accountActions.connectGoogleAction())).toBe("/signin?next=%2Faccount");
  });
});

describe.skipIf(!hasDb)("disconnectGoogleAction", () => {
  it("removes only the session user's Google account and keeps their sessions", async () => {
    const other = await seedUser();
    claims = googleClaims({ email: other.email });
    const othersSubject = claims.sub;
    await comeBack(await startSignIn());

    const user = await seedUser();
    claims = googleClaims({ email: user.email });
    await comeBack(await startSignIn());
    expect(await redirectOf(accountActions.disconnectGoogleAction())).toBe(
      "/account?saved=google_disconnected",
    );
    expect(await ownerOf(claims.sub)).toBeNull();
    expect(await ownerOf(othersSubject)).toBe(other.id);
    expect(await sessionUser()).toBe(user.id);
  });

  it("needs a session", async () => {
    expect(await redirectOf(accountActions.disconnectGoogleAction())).toBe(
      "/signin?next=%2Faccount",
    );
  });
});
