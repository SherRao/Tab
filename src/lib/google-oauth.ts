/**
 * The Google side of "Continue with Google": the redirect there, the cookie
 * that remembers it, and the checked claims that come back. Which Tab account
 * those claims reach is decided in `oauth.ts`. `arctic` is deprecated, so this
 * is the only file that imports it.
 */
import { decodeIdToken, generateCodeVerifier, generateState, Google } from "arctic";
import { cookies } from "next/headers";
import { appBaseUrl, safeNextPath } from "./auth";

const CALLBACK_PATH = "/auth/oauth/google/callback";
const OAUTH_COOKIE = "tab_oauth";
const OAUTH_COOKIE_PATH = "/auth/oauth";
const OAUTH_COOKIE_MAX_AGE_S = 10 * 60;
const GOOGLE_ISSUERS = ["https://accounts.google.com", "accounts.google.com"];

/** Why the person went to Google, and what the callback needs to finish it. */
export type GoogleIntent =
  | { kind: "signin"; next: string | null }
  /** `userId` is the session user who pressed Connect; nobody else may finish it. */
  | { kind: "connect"; userId: number };

export interface GoogleRequest {
  state: string;
  verifier: string;
  intent: GoogleIntent;
}

/** The parts of a checked Google ID token that Tab uses. */
export interface GoogleClaims {
  /** Google's permanent account id (`sub`). */
  subject: string;
  email: string;
  emailVerified: boolean;
}

function credentials(): { id: string; secret: string } | null {
  const id = process.env.GOOGLE_CLIENT_ID;
  const secret = process.env.GOOGLE_CLIENT_SECRET;
  return id && secret ? { id, secret } : null;
}

/** Whether this deployment offers Google sign-in. */
export function googleEnabled(): boolean {
  return credentials() != null;
}

function googleClient() {
  const creds = credentials();
  if (!creds) throw new Error("Google sign-in is not configured");
  return {
    clientId: creds.id,
    google: new Google(creds.id, creds.secret, `${appBaseUrl()}${CALLBACK_PATH}`),
  };
}

/** Remember a new request in this browser and return the Google URL to send it to. */
export async function startGoogleRequest(intent: GoogleIntent): Promise<string> {
  const { google } = googleClient();
  const request: GoogleRequest = {
    state: generateState(),
    verifier: generateCodeVerifier(),
    intent,
  };
  const url = google.createAuthorizationURL(request.state, request.verifier, ["openid", "email"]);
  // Otherwise Google reuses a browser's only Google session without asking,
  // and someone refused with one account could never pick another.
  url.searchParams.set("prompt", "select_account");

  const cookieStore = await cookies();
  cookieStore.set(OAUTH_COOKIE, JSON.stringify(request), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: OAUTH_COOKIE_PATH,
    maxAge: OAUTH_COOKIE_MAX_AGE_S,
  });
  return url.toString();
}

/** Read and clear this browser's pending request, so it can be used once. */
export async function takeGoogleRequest(): Promise<GoogleRequest | null> {
  const cookieStore = await cookies();
  const value = cookieStore.get(OAUTH_COOKIE)?.value;
  if (!value) return null;
  cookieStore.set(OAUTH_COOKIE, "", { path: OAUTH_COOKIE_PATH, maxAge: 0 });
  return parseGoogleRequest(value);
}

/** The cookie comes from the browser, so nothing about its shape is assumed. */
export function parseGoogleRequest(value: string): GoogleRequest | null {
  let data: unknown;
  try {
    data = JSON.parse(value);
  } catch {
    return null;
  }
  const { state, verifier, intent } = (data ?? {}) as Record<string, unknown>;
  if (typeof state !== "string" || !state || typeof verifier !== "string" || !verifier) return null;
  const { kind, next, userId } = (intent ?? {}) as Record<string, unknown>;
  if (kind === "signin") {
    const path = typeof next === "string" ? safeNextPath(next) : null;
    return { state, verifier, intent: { kind, next: path } };
  }
  if (kind === "connect" && typeof userId === "number") {
    return { state, verifier, intent: { kind, userId } };
  }
  return null;
}

/** Exchange the callback's code for the person's checked claims. Throws if anything is off. */
export async function fetchGoogleClaims(code: string, verifier: string): Promise<GoogleClaims> {
  const { google, clientId } = googleClient();
  const tokens = await google.validateAuthorizationCode(code, verifier);
  return checkClaims(decodeIdToken(tokens.idToken()), clientId);
}

/**
 * Check an ID token's claims. The signature isn't checked because the token
 * came straight from Google over TLS (OIDC Core 3.1.3.7); never pass one that
 * arrived any other way.
 */
export function checkClaims(payload: object, clientId: string, now = Date.now()): GoogleClaims {
  const { iss, aud, exp, sub, email, email_verified } = payload as Record<string, unknown>;
  if (typeof iss !== "string" || !GOOGLE_ISSUERS.includes(iss)) {
    throw new Error("ID token was not issued by Google");
  }
  if (aud !== clientId) throw new Error("ID token was issued for another app");
  if (typeof exp !== "number" || exp * 1000 <= now) throw new Error("ID token has expired");
  if (typeof sub !== "string" || !sub || typeof email !== "string" || !email) {
    throw new Error("ID token has no account id or email");
  }
  return { subject: sub, email, emailVerified: email_verified === true };
}
