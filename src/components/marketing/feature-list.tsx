import { Reveal } from "@/components/ui/reveal";
import { landing } from "@/content/en/landing";

function FeatureRow({ num, title, copy }: { num: string; title: string; copy: string }) {
  return (
    <div className="group grid gap-3 py-8 sm:grid-cols-12 sm:items-baseline">
      <span className="label-mono text-stone-400 transition group-hover:text-accent sm:col-span-1">
        {num}
      </span>
      <h3 className="text-2xl font-semibold tracking-tight sm:col-span-4">{title}</h3>
      <p className="max-w-md leading-relaxed text-stone-600 sm:col-span-7">{copy}</p>
    </div>
  );
}

export function FeatureList() {
  return (
    <section className="border-t border-foreground/10 bg-paper/60">
      <div className="mx-auto w-full max-w-6xl px-6 py-20">
        <Reveal>
          <h2 className="display text-4xl sm:text-5xl">{landing.features.heading}</h2>
        </Reveal>
        <ul className="mt-12 divide-y divide-foreground/10 border-y border-foreground/10">
          {landing.features.items.map((feature, i) => (
            <Reveal key={feature.num} as="li" delay={i * 120}>
              <FeatureRow num={feature.num} title={feature.title} copy={feature.copy} />
            </Reveal>
          ))}
        </ul>
      </div>
    </section>
  );
}
