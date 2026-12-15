import type { Metadata } from "next";
import { requireSession, safeNextPath, SIGNUP_PICTURE_PATH } from "@/lib/auth";
import { resolveAvatar } from "@/lib/avatars";
import { SignUpPictureForm } from "@/components/auth/sign-up-picture-form";
import { meta } from "@/content/en/meta";
import { auth } from "@/content/en/auth";

export const metadata: Metadata = meta.signUpPicture;

const copy = auth.signUp.picture;

/** The optional picture step a new account sees right after it is created. */
export default async function SignUpPicturePage({
  searchParams,
}: {
  searchParams: Promise<{ error?: string; next?: string }>;
}) {
  const user = await requireSession(SIGNUP_PICTURE_PATH);
  const { error, next } = await searchParams;

  return (
    <main className="mx-auto w-full max-w-sm flex-1 px-6 pt-8 pb-20">
      <h1 className="display text-4xl">{copy.page.heading}</h1>
      <p className="mt-3 leading-relaxed text-stone-600">{copy.page.body}</p>

      <SignUpPictureForm
        error={error}
        next={safeNextPath(next) ?? "/tabs"}
        generated={resolveAvatar({ userId: user.id, avatar: null, name: user.displayName })}
      />
    </main>
  );
}
