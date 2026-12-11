import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import {
  consumeLoginToken,
  createSession,
  findUserByEmail,
  peekLoginToken,
  safeNextPath,
  setSignupToken,
} from "@/lib/auth";
import { claimInvite, invitedEventPath } from "@/lib/invite-claim";

export async function GET(request: Request): Promise<Response> {
  const url = new URL(request.url);
  const token = url.searchParams.get("token") ?? "";
  const next = safeNextPath(url.searchParams.get("next"));

  const peeked = token ? await peekLoginToken(token) : null;
  if (!peeked) {
    redirect("/signin?error=expired");
  }

  const target =
    next ||
    (peeked.participantId != null ? await invitedEventPath(peeked.participantId) : null) ||
    "/tabs";

  if (peeked.hasAccount) {
    const consumed = await consumeLoginToken(token);
    if (!consumed) redirect("/signin?error=expired");
    const user = await findUserByEmail(consumed.email);
    if (!user) redirect("/signin?error=expired");
    await createSession(user.id);
    const notLinked =
      consumed.participantId != null
        ? await claimInvite(consumed.participantId, user.id, next)
        : null;
    revalidatePath("/", "layout");
    redirect(notLinked ?? target);
  }

  // No account yet: send to signup completion. The token stays unconsumed so
  // the form submission can consume it atomically, and it rides in a
  // short-lived httpOnly cookie rather than the URL — so it never leaks (with
  // the email) via browser history or a Referer header (S10).
  await setSignupToken(token);
  const signupUrl = new URL("/auth/signup", url.origin);
  if (next) signupUrl.searchParams.set("next", next);
  redirect(signupUrl.toString());
}
