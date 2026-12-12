import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createSession, getSessionUser, setSignupToken, withNext } from "@/lib/auth";
import {
  fetchGoogleClaims,
  googleEnabled,
  takeGoogleRequest,
  type GoogleClaims,
  type GoogleIntent,
} from "@/lib/google-oauth";
import { resolveGoogleSignIn } from "@/lib/oauth";

/** Where the person started, with an error to show there. */
function errorUrl(intent: GoogleIntent | undefined, code: string): string {
  if (intent?.kind === "connect") return `/account?error=${code}`;
  return withNext(`/signin?error=${code}`, intent?.next ?? null);
}

export async function GET(request: Request): Promise<Response> {
  const params = new URL(request.url).searchParams;
  const pending = await takeGoogleRequest();
  const intent = pending?.intent;

  // Only a callback this browser asked for counts, including a cancel.
  if (!googleEnabled() || !pending || !intent || params.get("state") !== pending.state) {
    redirect(errorUrl(intent, "google_failed"));
  }
  if (params.get("error") === "access_denied") {
    redirect(intent.kind === "connect" ? "/account" : withNext("/signin", intent.next));
  }

  if (intent.kind === "connect") {
    const user = await getSessionUser();
    // `/account` would send a signed-out visitor here anyway, without the error.
    if (!user) redirect(withNext("/signin?error=google_failed", "/account"));
    if (user.id !== intent.userId) redirect(errorUrl(intent, "google_failed"));
  }

  const code = params.get("code");
  let claims: GoogleClaims | null = null;
  try {
    if (code) claims = await fetchGoogleClaims(code, pending.verifier);
  } catch (err) {
    // The message only: the error's other fields can hold Google's response.
    console.error(
      `[auth] google sign-in failed: ${err instanceof Error ? err.message : "unknown error"}`,
    );
  }
  if (!claims) redirect(errorUrl(intent, "google_failed"));

  const outcome = await resolveGoogleSignIn(claims, intent);
  switch (outcome.kind) {
    case "error":
      redirect(errorUrl(intent, outcome.code));
    case "connected":
      redirect("/account?saved=google_connected");
  }

  const next = intent.kind === "signin" ? intent.next : null;
  if (outcome.kind === "signUp") {
    await setSignupToken(outcome.token);
    redirect(withNext("/auth/signup", next));
  }
  await createSession(outcome.userId);
  revalidatePath("/", "layout");
  redirect(next ?? "/tabs");
}
