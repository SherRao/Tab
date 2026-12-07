import { ReleaseTag } from "@/components/ui/release-tag";
import { common } from "@/content/en/common";
import { landing } from "@/content/en/landing";

export function LandingFooter() {
  return (
    <footer className="border-t border-foreground/10">
      <div className="mx-auto flex w-full max-w-6xl flex-wrap items-center justify-between gap-2 px-6 py-8">
        <span className="font-mono text-sm font-bold tracking-tight">{common.brand.wordmark}</span>
        <div className="flex items-center gap-3">
          <p className="label-mono text-stone-400">{landing.footer.tagline}</p>
          <ReleaseTag />
        </div>
      </div>
    </footer>
  );
}
