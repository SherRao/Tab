import { createHash, timingSafeEqual } from "node:crypto";
import { appBaseUrl } from "@/lib/auth";
import { whatsNewPath } from "@/lib/notifications";
import { release } from "@/lib/release";
import { announceRelease } from "@/lib/release-announcements";
import { SEMVER } from "@/lib/release-note-rules";
import { releaseEmail } from "@/content/en/email";
import { releaseNotes } from "@/content/en/releases";

/** Compares two secrets in constant time, on equal-length digests. */
function sameSecret(given: string, expected: string): boolean {
  const digest = (value: string) => createHash("sha256").update(value).digest();
  return timingSafeEqual(digest(given), digest(expected));
}

/**
 * A machine call from the release workflow: announce the release this
 * deployment was built from. It needs the shared secret as a bearer token,
 * refuses previews, and takes only a version; the notes, the audience, and
 * the email come from the deployed code. Responses carry a status, the
 * deployed version, and counts, never names or addresses.
 */
export async function POST(request: Request): Promise<Response> {
  const secret = process.env.RELEASE_ANNOUNCE_SECRET;
  if (!secret) return new Response(null, { status: 404 });
  if (process.env.VERCEL_ENV === "preview") {
    return Response.json({ error: "preview" }, { status: 403 });
  }

  const header = request.headers.get("authorization") ?? "";
  const token = header.startsWith("Bearer ") ? header.slice("Bearer ".length) : "";
  if (!token || !sameSecret(token, secret)) {
    return Response.json({ error: "unauthorized" }, { status: 401 });
  }

  let version: unknown;
  try {
    version = ((await request.json()) as { version?: unknown } | null)?.version;
  } catch {
    version = undefined;
  }
  if (typeof version !== "string" || !SEMVER.test(version)) {
    return Response.json({ error: "bad_version" }, { status: 400 });
  }
  if (version !== release.version) {
    return Response.json({ deployed: release.version }, { status: 409 });
  }

  const note = releaseNotes[version];
  if (!note) return Response.json({ status: "nothing_to_announce" });

  const base = appBaseUrl();
  const result = await announceRelease(version, {
    email: releaseEmail(note, {
      whatsNewUrl: base + whatsNewPath(version),
      settingsUrl: `${base}/account#notifications`,
    }),
  });
  return Response.json(result, { status: result.status === "email_failed" ? 502 : 200 });
}
