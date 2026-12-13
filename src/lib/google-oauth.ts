/**
 * The Google side of "Continue with Google": the redirect there, the cookie
 * that remembers it, and the checked claims that come back. Which Tab account
 * those claims reach is decided in `oauth.ts`. This is the only file that
 * imports `openid-client`, so the library stays replaceable.
 */
import { cookies } from "next/headers";
import * as oidc from "openid-client";
import { appBaseUrl, safeNextPath } from "./auth";

const CALLBACK_PATH = "/auth/oauth/google/callback";
const OAUTH_COOKIE = "tab_oauth";
const OAUTH_COOKIE_PATH = "/auth/oauth";
const OAUTH_COOKIE_MAX_AGE_S = 10 * 60;

/**
 * Copied from https://accounts.google.com/.well-known/openid-configuration
 * rather than fetched, so pressing the button never waits on a request.
 */
const GOOGLE_SERVER: oidc.ServerMetadata = {
  issuer: "https://accounts.google.com",
  authorization_endpoint: "https://accounts.google.com/o/oauth2/v2/auth",
  token_endpoint: "https://oauth2.googleapis.com/token",
};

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

function googleClient(): oidc.Configuration {
  const creds = credentials();
  if (!creds) throw new Error("Google sign-in is not configured");
  return new oidc.Configuration(GOOGLE_SERVER, creds.id, {
    client_secret: creds.secret,
    // The default accepts a token up to 30 seconds after it expired.
    [oidc.clockTolerance]: 0,
  });
}

/** Where Google sends people back. Both requests to Google must name the same URL. */
function callbackUrl(): URL {
  return new URL(`${appBaseUrl()}${CALLBACK_PATH}`);
}

/**
 * Remember a new request in this browser and return the Google URL to send it
 * to, or null if this deployment can't start one.
 */
export async function startGoogleRequest(intent: GoogleIntent): Promise<string | null> {
  if (!googleEnabled()) return null;
  const request: GoogleRequest = {
    state: oidc.randomState(),
    verifier: oidc.randomPKCECodeVerifier(),
    intent,
  };
  let url: URL;
  try {
    url = oidc.buildAuthorizationUrl(googleClient(), {
      redirect_uri: callbackUrl().href,
      scope: "openid email",
      state: request.state,
      code_challenge: await oidc.calculatePKCECodeChallenge(request.verifier),
      code_challenge_method: "S256",
      // Otherwise Google reuses a browser's only Google session without asking,
      // and someone refused with one account could never pick another.
      prompt: "select_account",
    });
  } catch (err) {
    // e.g. NEXT_APP_URL missing in production.
    console.error(`[auth] google sign-in could not start: ${describeGoogleError(err)}`);
    return null;
  }

  const cookieStore = await cookies();
  cookieStore.set(OAUTH_COOKIE, JSON.stringify(request), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: OAUTH_COOKIE_PATH,
    maxAge: OAUTH_COOKIE_MAX_AGE_S,
  });
  return url.href;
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

/**
 * Exchange the callback's code for the person's checked claims. Throws if
 * anything is off; log that with `describeGoogleError`, never as it is.
 *
 * `openid-client` checks the state again, and the ID token's `iss`, `aud`, and
 * `exp`. It doesn't check the signature, because the token comes straight from
 * Google over TLS (OIDC Core 3.1.3.7).
 */
export async function fetchGoogleClaims(
  params: URLSearchParams,
  { state, verifier }: GoogleRequest,
): Promise<GoogleClaims> {
  const client = googleClient();
  // The library takes the redirect URI from this URL. The incoming request's
  // own host can differ from the one Google was given, behind a proxy or alias.
  const url = callbackUrl();
  url.search = params.toString();
  const tokens = await oidc.authorizationCodeGrant(client, url, {
    expectedState: state,
    pkceCodeVerifier: verifier,
    idTokenExpected: true,
  });
  const claims = tokens.claims();
  // The library allows a token shared with other apps; Google never sends one.
  if (claims?.aud !== client.clientMetadata().client_id) {
    throw new Error("ID token was issued for another app");
  }
  const { sub, email, email_verified } = claims;
  if (!sub || typeof email !== "string" || !email) {
    throw new Error("ID token has no account id or email");
  }
  return { subject: sub, email, emailVerified: email_verified === true };
}

/**
 * A failure as one log-safe line. The library's messages are fixed text, but
 * an error's `cause` can hold Google's response, the code, or the claims.
 */
export function describeGoogleError(err: unknown): string {
  if (!(err instanceof Error)) return "unknown error";
  const { error, code } = err as { error?: unknown; code?: unknown };
  // Google's own error code, e.g. `invalid_client`, says more than the library's.
  const detail = typeof error === "string" && /^[a-z_]+$/.test(error) ? error : code;
  return typeof detail === "string" ? `${err.message} (${detail})` : err.message;
}
