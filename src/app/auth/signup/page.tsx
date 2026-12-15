import { redirect } from "next/navigation";
import { peekLoginToken, readSignupToken, SIGNUP_TOKEN_PURPOSES } from "@/lib/auth";
import { SignUpForm } from "@/components/auth/sign-up-form";
import type { Metadata } from "next";
import { meta } from "@/content/en/meta";
import { Fill } from "@/components/ui/fill";
import { auth } from "@/content/en/auth";
import { resolveAvatar } from "@/lib/avatars";

export const metadata: Metadata = meta.signUp;

export default async function SignUpPage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const { error, next } = await searchParams;
  const token = await readSignupToken();
  const peeked = token ? await peekLoginToken(token, SIGNUP_TOKEN_PURPOSES) : null;
  if (!peeked) redirect("/signin?error=expired");

  return (
    <main className="mx-auto w-full max-w-sm flex-1 px-6 pt-8 pb-20">
      <h1 className="display text-4xl">{auth.signUp.page.heading}</h1>
      <p className="mt-3 leading-relaxed text-stone-600">
        <Fill
          template={auth.signUp.page.signingUpAs}
          values={{ email: <span className="font-mono text-sm break-words">{peeked.email}</span> }}
        />
      </p>

      <SignUpForm
        error={error}
        next={next}
        // No account (and so no id to draw from) exists yet, so the generated
        // choice previews as an initial.
        generated={resolveAvatar({ userId: null, avatar: null, name: peeked.email })}
      />
    </main>
  );
}
