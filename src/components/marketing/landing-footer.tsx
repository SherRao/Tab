import Image from "next/image";
import { PrivacyLink } from "@/components/ui/privacy-link";
import { FeedbackLinks } from "@/components/ui/feedback-links";
import { ReleaseTag } from "@/components/ui/release-tag";
import { common } from "@/content/en/common";
import { landing } from "@/content/en/landing";

export function LandingFooter() {
  return (
    <footer className="border-t border-foreground/10">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-x-6 gap-y-4 px-6 py-8">
        {/* The same mark and wordmark as the header; decorative, the wordmark names it. */}
        <span className="flex items-center gap-2 font-mono text-sm font-semibold">
          <Image src="/icon.svg" alt="" width={20} height={20} unoptimized />
          {common.brand.wordmark}
        </span>
        <div className="flex flex-wrap items-center gap-x-6 gap-y-3">
          <FeedbackLinks />
          <PrivacyLink />
          <p className="label-mono text-stone-500">{landing.footer.tagline}</p>
          <ReleaseTag />
        </div>
      </div>
    </footer>
  );
}
