import { NextResponse, type NextRequest } from "next/server";
import { SESSION_COOKIE, sessionCookieOptions } from "@/lib/session-cookie";

/**
 * Restart the session cookie's 30 days on every page load, since pages can't
 * set cookies while rendering. This grants nothing: `getSessionUser` still
 * checks the token against the database, which has its own expiry.
 *
 * Only GETs, so it never competes with an action that signs someone in or out.
 */
export function proxy(request: NextRequest) {
  const response = NextResponse.next();
  const token = request.cookies.get(SESSION_COOKIE)?.value;
  if (request.method === "GET" && token) {
    response.cookies.set(SESSION_COOKIE, token, sessionCookieOptions());
  }
  return response;
}

export const config = {
  // Pages only. `/auth` is left out because its routes set a new session on a GET.
  matcher: "/((?!api/|auth/|_next/|_vercel/|.*\\.).*)",
};
