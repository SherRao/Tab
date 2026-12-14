import { redirect } from "next/navigation";
import { getSessionUser, safeNextPath } from "@/lib/auth";
import { googleEnabled } from "@/lib/google-oauth";
import { SignInForm } from "@/components/auth/sign-in-form";
import { delayStyle } from "@/lib/motion";
import type { Metadata } from "next";
import { meta } from "@/content/en/meta";
import { auth } from "@/content/en/auth";

export const metadata: Metadata = meta.signIn;

export default async function SignInPage({
  searchParams,
}: {
  searchParams: Promise<{ sent?: string; error?: string; next?: string }>;
}) {
  const { sent, error, next } = await searchParams;
  const user = await getSessionUser();
  if (user && !error) redirect(safeNextPath(next) ?? "/tabs");

  const google = googleEnabled();

  return (
    <main className="mx-auto flex w-full max-w-md flex-1 flex-col items-center px-6 pt-12 pb-20 sm:pt-16">
      <h1 className="display rise-in text-center text-5xl" style={delayStyle(60)}>
        {auth.signIn.page.heading}
      </h1>
      <p
        className="rise-in mt-4 max-w-sm text-center text-lg leading-relaxed text-stone-600"
        style={delayStyle(120)}
      >
        {google ? auth.signIn.page.bodyWithGoogle : auth.signIn.page.body}
      </p>

      <SignInForm sent={sent} error={error} next={next} googleEnabled={google} />
    </main>
  );
}
