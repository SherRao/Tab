import Link from "next/link";
import { Reveal } from "@/components/ui/reveal";
import { landing } from "@/content/en/landing";

const { howItWorks } = landing;

export function HowItWorks() {
  return (
    <section id="how" className="band mx-auto w-full max-w-6xl px-6 py-20">
      <Reveal>
        <h2 className="display text-4xl sm:text-5xl">{howItWorks.heading}</h2>
      </Reveal>
      <ol className="mt-12 grid gap-10 md:grid-cols-3">
        {howItWorks.steps.map(({ title, copy }, i) => (
          <Reveal
            key={title}
            as="li"
            delay={i * 120}
            className="border-t border-foreground/15 pt-4"
          >
            <p className="label-mono tabular-nums text-stone-500">
              {String(i + 1).padStart(2, "0")}
            </p>
            <h3 className="mt-6 text-xl font-medium">{title}</h3>
            <p className="mt-2 leading-relaxed text-stone-600">{copy}</p>
          </Reveal>
        ))}
      </ol>
      {/* No scroll reveal here: this sits at the page bottom, where the scroll
          can run out before a reveal finishes and leave the button faded. */}
      <div className="mt-12">
        <Link href="/create" className="btn-ink">
          {howItWorks.cta}
        </Link>
      </div>
    </section>
  );
}
