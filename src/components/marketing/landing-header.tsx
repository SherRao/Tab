import Link from "next/link";
import { common } from "@/content/en/common";
import { landing } from "@/content/en/landing";

export function LandingHeader({ viewerSignedIn }: { viewerSignedIn: boolean }) {
  return (
    <header className="mx-auto flex w-full max-w-6xl items-center justify-between px-6 py-6">
      <Link href="/" className="flex items-baseline gap-2">
        <span className="font-mono text-lg font-semibold">{common.brand.wordmark}</span>
        <span className="label-mono hidden text-stone-400 sm:inline">{landing.header.tagline}</span>
      </Link>
      <nav className="flex items-center gap-5">
        <a
          href="#how"
          className="label-mono text-stone-500 transition-colors hover:text-foreground"
        >
          {landing.header.howItWorks}
        </a>
        {viewerSignedIn ? (
          <Link
            href="/tabs"
            className="label-mono text-foreground underline-offset-4 transition-colors hover:underline"
          >
            {common.nav.myTabs}
          </Link>
        ) : (
          <Link
            href="/signin"
            className="label-mono text-foreground underline-offset-4 transition-colors hover:underline"
          >
            {common.nav.signIn}
          </Link>
        )}
      </nav>
    </header>
  );
}
