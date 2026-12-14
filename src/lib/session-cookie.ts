/**
 * The session cookie, shared by `auth.ts` and `src/proxy.ts`. Kept apart from
 * `auth.ts` so the proxy doesn't load the database.
 */

export const SESSION_COOKIE = "tab_session";
/** How long a session lasts without use, in the browser and in the database. */
export const SESSION_TTL_MS = 30 * 24 * 60 * 60 * 1000;

export function sessionCookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: SESSION_TTL_MS / 1000,
  } as const;
}
