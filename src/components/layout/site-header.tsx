import type { FrameWidth } from "@/components/layout/app-frame";
import Link from "next/link";
import { getSessionUser } from "@/lib/auth";
import { signOutAction } from "@/lib/auth-actions";
import { SubmitButton } from "@/components/ui/submit-button";
import { common } from "@/content/en/common";

export default async function SiteHeader({ width }: { width: FrameWidth }) {
  const viewer = await getSessionUser();
  return (
    <header className={`mx-auto flex w-full ${width} items-center justify-between px-6 py-6`}>
      <Link href="/" className="font-mono text-lg font-bold tracking-tight">
        {common.brand.wordmark}
      </Link>
      <nav className="flex items-center gap-5">
        {viewer ? (
          <>
            <Link
              href="/tabs"
              className="label-mono text-stone-500 transition hover:text-foreground"
            >
              {common.nav.myTabs}
            </Link>
            <form action={signOutAction}>
              <SubmitButton
                className="label-mono text-stone-400 transition hover:text-red-600"
                pendingText={common.pending.ellipsis}
              >
                {common.nav.signOut}
              </SubmitButton>
            </form>
          </>
        ) : (
          <Link href="/signin" className="label-mono text-accent-strong transition hover:underline">
            {common.nav.signIn}
          </Link>
        )}
      </nav>
    </header>
  );
}
