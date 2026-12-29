import { createHash, timingSafeEqual } from "node:crypto";

/** Compares two secrets in constant time, on equal-length digests. */
function sameSecret(given: string, expected: string): boolean {
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(given), digest(expected));
}

/**
 * Why a machine call may not run, or null when it may: 404 with no secret
 * configured, 403 on a preview, 401 unless the secret came as a bearer token.
 */
export function refuseMachineCall(request: Request, secret: string | undefined): Response | null {
  if (!secret) return new Response(null, { status: 404 });
  if (process.env.VERCEL_ENV === "preview") {
    return Response.json({ error: "preview" }, { status: 403 });
  }
  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length) : "";
  if (!token || !sameSecret(token, secret)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }
  return null;
}
