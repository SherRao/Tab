import Link from "next/link";
import { delayStyle } from "@/lib/motion";
import { signInPath } from "@/lib/sign-in-path";
import { common } from "@/content/en/common";
import { landing } from "@/content/en/landing";

const { hero } = landing;

export function HeroSection({ viewerSignedIn }: { viewerSignedIn: boolean }) {
  return (
    <div className="lg:col-span-7">
      <p className="label-mono rise-in text-stone-500" style={delayStyle(0)}>
        {hero.eyebrow}
      </p>
      <h1 className="display rise-in mt-5 text-6xl sm:text-7xl lg:text-8xl" style={delayStyle(50)}>
        {hero.headline.line1}
        <br />
        {hero.headline.line2}
        <span className="text-accent">{hero.headline.accent}</span>
      </h1>
      <p
        className="rise-in mt-6 max-w-md text-lg leading-relaxed text-stone-600"
        style={delayStyle(100)}
      >
        {hero.body}
      </p>

      {/* create-event CTA */}
      <HeroAction viewerSignedIn={viewerSignedIn} />
    </div>
  );
}

function HeroAction({ viewerSignedIn }: { viewerSignedIn: boolean }) {
  return (
    <div className="rise-in mt-10" id="start" style={delayStyle(150)}>
      {viewerSignedIn ? (
        <Link href="/create" className="btn-ink">
          {common.nav.startNewTab}
        </Link>
      ) : (
        <>
          <Link href={signInPath("/create")} className="btn-ink">
            {hero.cta.signIn}
          </Link>
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-stone-500">
            {hero.cta.signedOutNote}
          </p>
        </>
      )}
    </div>
  );
}
