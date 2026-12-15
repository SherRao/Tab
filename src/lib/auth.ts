import { createHash, randomBytes } from "node:crypto";
import { cache } from "react";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { and, eq, gt, inArray, isNull, lt, or, sql } from "drizzle-orm";
import { db } from "@/db";
import { authTokens, sessions, users, type AuthTokenPurpose } from "@/db/schema";
import { linkInvitesByEmail } from "./invite-claim";
import { SESSION_COOKIE, SESSION_TTL_MS, sessionCookieOptions } from "./session-cookie";
import { signInPath } from "./sign-in-path";

/**
 * Holds the login token during signup completion. Scoped to the signup path so
 * the token stays out of the URL — where it would otherwise leak (with the
 * email) through browser history or a Referer header while still being a
 * working credential. See S10.
 */
const SIGNUP_TOKEN_COOKIE = "tab_signup";
const SIGNUP_TOKEN_COOKIE_PATH = "/auth/signup";
const LOGIN_TOKEN_TTL_MS = 15 * 60 * 1000;
/** Renew the session row at most this often, so most page loads don't write. */
const SESSION_RENEW_INTERVAL_MS = 24 * 60 * 60 * 1000;
/** Sliding window and cap for login/invite tokens issued per email address. */
const LOGIN_TOKEN_RATE_WINDOW_MS = 15 * 60 * 1000;
const LOGIN_TOKEN_RATE_MAX = 5;

/** Tokens sent by email, the only ones that work as a link at `/auth/verify`. */
const EMAILED_TOKEN_PURPOSES = ["signin", "invite"] as const satisfies AuthTokenPurpose[];
/** Tokens that may finish `/auth/signup`: an emailed link, or a first Google sign-in. */
export const SIGNUP_TOKEN_PURPOSES = [
  ...EMAILED_TOKEN_PURPOSES,
  "google_signup",
] as const satisfies AuthTokenPurpose[];

/** The optional picture step a new account sees right after signup. */
export const SIGNUP_PICTURE_PATH = "/auth/welcome";

export function generateToken(): string {
  return randomBytes(32).toString("base64url");
}

export function hashToken(token: string): string {
  return createHash("sha256").update(token).digest("hex");
}

export function normalizeEmail(email: string): string {
  return email.trim().toLowerCase();
}

/**
 * Sanitize a post-auth `next` redirect target. Only same-origin absolute
 * paths are allowed: rejects offsite/protocol-relative URLs (open redirect)
 * and anything with whitespace (keeps attacker text out of the email body,
 * where `next` is also interpolated). Returns null if unusable.
 */
export function safeNextPath(next: string | null | undefined): string | null {
  if (!next) return null;
  if (!next.startsWith("/")) return null;
  if (next.startsWith("//") || next.startsWith("/\\")) return null;
  if (/\s/.test(next)) return null;
  return next;
}

export function appBaseUrl(): string {
  const url = process.env.NEXT_APP_URL;
  if (url) return url.replace(/\/+$/, "");
  // Vercel preview deployments: VERCEL_URL is set by the platform (not by the
  // request), so it is safe to put in emailed links.
  if (process.env.VERCEL_ENV === "preview" && process.env.VERCEL_URL) {
    return `https://${process.env.VERCEL_URL}`;
  }
  // Links built here go into emails; silently pointing them at localhost in
  // production produces dead magic links, so fail loudly instead.
  if (process.env.NODE_ENV === "production") {
    throw new Error("NEXT_APP_URL must be set in production (e.g. https://tab.example.com)");
  }
  return "http://localhost:3000";
}

/**
 * True if another login/invite token may be issued for this email right now.
 * Caps the number of tokens (and therefore emails) an unauthenticated caller
 * can trigger for a single address within the sliding window; Google signups
 * send no email and don't count. Opportunistically purges stale tokens so
 * the table does not grow unbounded.
 */
export async function loginTokenRateOk(email: string): Promise<boolean> {
  await purgeStaleAuthTokens();
  const since = new Date(Date.now() - LOGIN_TOKEN_RATE_WINDOW_MS);
  const [row] = await db
    .select({ n: sql<number>`cast(count(*) as integer)` })
    .from(authTokens)
    .where(
      and(
        eq(authTokens.email, normalizeEmail(email)),
        gt(authTokens.createdAt, since),
        inArray(authTokens.purpose, EMAILED_TOKEN_PURPOSES),
      ),
    );
  return (row?.n ?? 0) < LOGIN_TOKEN_RATE_MAX;
}

export async function createLoginToken(email: string, participantId?: number): Promise<string> {
  const token = generateToken();
  await db.insert(authTokens).values({
    email: normalizeEmail(email),
    tokenHash: hashToken(token),
    purpose: participantId != null ? "invite" : "signin",
    participantId: participantId ?? null,
    expiresAt: new Date(Date.now() + LOGIN_TOKEN_TTL_MS),
  });
  return token;
}

/**
 * Hold a verified Google identity while its owner chooses a username. The
 * token only ever travels in the signup cookie, and only `/auth/signup`
 * accepts it.
 */
export async function createGoogleSignupToken(email: string, subject: string): Promise<string> {
  await purgeStaleAuthTokens();
  const token = generateToken();
  await db.insert(authTokens).values({
    email: normalizeEmail(email),
    tokenHash: hashToken(token),
    purpose: "google_signup",
    provider: "google",
    subject,
    expiresAt: new Date(Date.now() + LOGIN_TOKEN_TTL_MS),
  });
  return token;
}

export interface ConsumedToken {
  email: string;
  participantId: number | null;
  /** The Google account behind a `google_signup` token; null for emailed links. */
  googleSubject: string | null;
}

export interface PeekedToken {
  email: string;
  participantId: number | null;
  hasAccount: boolean;
}

/** Matches an unused, unexpired token issued for one of `purposes`. */
function usableToken(token: string, purposes: readonly AuthTokenPurpose[]) {
  return and(
    eq(authTokens.tokenHash, hashToken(token)),
    inArray(authTokens.purpose, purposes),
    isNull(authTokens.usedAt),
    gt(authTokens.expiresAt, new Date()),
  );
}

/** Validate without consuming — lets the verify step decide where to go. */
export async function peekLoginToken(
  token: string,
  purposes: readonly AuthTokenPurpose[] = EMAILED_TOKEN_PURPOSES,
): Promise<PeekedToken | null> {
  const [row] = await db
    .select({ email: authTokens.email, participantId: authTokens.participantId })
    .from(authTokens)
    .where(usableToken(token, purposes));
  if (!row) return null;
  const user = await findUserByEmail(row.email);
  return { email: row.email, participantId: row.participantId, hasAccount: user != null };
}

/** Single-use consumption: expired, already-used, or wrong-purpose tokens return null. */
export async function consumeLoginToken(
  token: string,
  purposes: readonly AuthTokenPurpose[] = EMAILED_TOKEN_PURPOSES,
): Promise<ConsumedToken | null> {
  const [row] = await db
    .update(authTokens)
    .set({ usedAt: new Date() })
    .where(usableToken(token, purposes))
    .returning();
  if (!row) return null;
  return { email: row.email, participantId: row.participantId, googleSubject: row.subject };
}

/** Stash the login token for signup completion, keeping it out of the URL. */
export async function setSignupToken(token: string): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SIGNUP_TOKEN_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: SIGNUP_TOKEN_COOKIE_PATH,
    maxAge: LOGIN_TOKEN_TTL_MS / 1000,
  });
}

export async function readSignupToken(): Promise<string | null> {
  const cookieStore = await cookies();
  return cookieStore.get(SIGNUP_TOKEN_COOKIE)?.value ?? null;
}

export async function clearSignupToken(): Promise<void> {
  const cookieStore = await cookies();
  cookieStore.set(SIGNUP_TOKEN_COOKIE, "", { path: SIGNUP_TOKEN_COOKIE_PATH, maxAge: 0 });
}

export async function createSession(userId: number): Promise<void> {
  const token = generateToken();
  await db.insert(sessions).values({
    userId,
    tokenHash: hashToken(token),
    expiresAt: new Date(Date.now() + SESSION_TTL_MS),
  });
  const cookieStore = await cookies();
  cookieStore.set(SESSION_COOKIE, token, sessionCookieOptions());
  // Every way of signing in ends here. Linking must never stop someone signing in.
  await linkInvitesByEmail(userId).catch((e) => console.error("[auth] linking invites failed", e));
}

export interface SessionUser {
  id: number;
  email: string;
  username: string;
  displayName: string;
  /** Stored picture choice; resolve it with `resolveAvatar`. */
  avatar: string | null;
  /** Default currency for new tabs (ISO code; see `src/lib/currency.ts`). */
  currency: string;
}

export const getSessionUser = cache(async function getSessionUser(): Promise<SessionUser | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (!token) return null;

  const [row] = await db
    .select({
      sessionId: sessions.id,
      expiresAt: sessions.expiresAt,
      id: users.id,
      email: users.email,
      username: users.username,
      displayName: users.displayName,
      avatar: users.avatar,
      currency: users.currency,
    })
    .from(sessions)
    .innerJoin(users, eq(sessions.userId, users.id))
    .where(and(eq(sessions.tokenHash, hashToken(token)), gt(sessions.expiresAt, new Date())));
  if (!row) return null;

  const remaining = row.expiresAt.getTime() - Date.now();
  // `src/proxy.ts` renews the browser's cookie.
  if (remaining < SESSION_TTL_MS - SESSION_RENEW_INTERVAL_MS) {
    await db
      .update(sessions)
      .set({ expiresAt: new Date(Date.now() + SESSION_TTL_MS) })
      .where(eq(sessions.id, row.sessionId));
  }

  return {
    id: row.id,
    email: row.email,
    username: row.username,
    displayName: row.displayName,
    avatar: row.avatar,
    currency: row.currency,
  };
});

/** Hash of this request's session token, or null when there's no session cookie. */
export async function currentSessionTokenHash(): Promise<string | null> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  return token ? hashToken(token) : null;
}

export async function requireSession(nextPath?: string): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    redirect(signInPath(nextPath));
  }
  return user;
}

export async function destroySession(): Promise<void> {
  const cookieStore = await cookies();
  const token = cookieStore.get(SESSION_COOKIE)?.value;
  if (token) {
    await db.delete(sessions).where(eq(sessions.tokenHash, hashToken(token)));
  }
  cookieStore.delete(SESSION_COOKIE);
}

export async function findUserByEmail(email: string) {
  const [row] = await db
    .select()
    .from(users)
    .where(eq(users.email, normalizeEmail(email)));
  return row ?? null;
}

async function purgeStaleAuthTokens(): Promise<void> {
  await db
    .delete(authTokens)
    .where(or(lt(authTokens.expiresAt, new Date()), sql`${authTokens.usedAt} is not null`));
}
