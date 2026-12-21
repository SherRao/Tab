import { Reveal } from "@/components/ui/reveal";
import { fill } from "@/content/format";
import { landing } from "@/content/en/landing";
import type { ComparisonMark } from "@/content/types";

const { comparison } = landing;

const GLYPH: Record<ComparisonMark, string> = { yes: "✓", partial: "~", no: "—" };
const TONE: Record<ComparisonMark, string> = {
  yes: "text-accent-strong",
  partial: "text-stone-400",
  no: "text-stone-300",
};

export function Comparison() {
  return (
    <section id="compare" className="border-t border-foreground/10">
      <div className="mx-auto w-full max-w-6xl px-6 py-20">
        <Reveal>
          <p className="label-mono text-stone-500">{comparison.eyebrow}</p>
          <h2 className="display mt-4 max-w-2xl text-4xl sm:text-5xl">{comparison.heading}</h2>
          <p className="mt-5 max-w-xl leading-relaxed text-stone-600">{comparison.body}</p>
        </Reveal>

        <Reveal>
          <p className="label-mono mt-10 hidden text-stone-500 max-lg:block">
            {comparison.swipeHint}
          </p>
        </Reveal>

        {/* On narrow screens the table bleeds to the viewport edge, so a column
            scrolling off is cut by the screen, not by the section's padding.
            Narrow screens scroll the table sideways; the swipe hint above says so,
            so the bar itself stays hidden (it flashes in on macOS while scrolling). */}
        <div className="-mx-6 mt-4 overflow-x-auto px-6 [scrollbar-width:none] lg:mx-0 lg:mt-12 lg:px-0 [&::-webkit-scrollbar]:hidden">
          <div className="min-w-[46rem]">
            {/* column heads */}
            <Reveal>
              <div className="grid grid-cols-[1.7fr_repeat(4,1fr)] items-end gap-4 border-b border-foreground/15 pb-3">
                <span className="label-mono text-stone-500">{comparison.capabilityHeading}</span>
                {comparison.columns.map((name, i) => (
                  <span
                    key={name}
                    className={`label-mono text-center ${
                      i === 0 ? "text-accent-strong" : "text-stone-500"
                    }`}
                  >
                    {name}
                  </span>
                ))}
              </div>
            </Reveal>

            <ul className="divide-y divide-foreground/10">
              {comparison.rows.map((row, i) => (
                <Reveal key={row.label} as="li" delay={i * 70}>
                  <div className="grid grid-cols-[1.7fr_repeat(4,1fr)] items-stretch gap-4">
                    <div className="py-5">
                      <p className="font-medium">{row.label}</p>
                      <p className="mt-1 text-sm leading-relaxed text-stone-500">{row.note}</p>
                    </div>
                    {row.marks.map((mark, col) => (
                      <span
                        key={comparison.columns[col]}
                        // Tab's cells stretch the full row so its column reads
                        // as one continuous stripe rather than stacked blocks.
                        className={`flex items-center justify-center font-mono text-xl ${
                          TONE[mark]
                        } ${col === 0 ? "bg-accent/5" : ""}`}
                      >
                        <span aria-hidden="true">{GLYPH[mark]}</span>
                        <span className="sr-only">
                          {fill(comparison.cellLabel, {
                            column: comparison.columns[col],
                            mark: comparison.markLabels[mark],
                          })}
                        </span>
                      </span>
                    ))}
                  </div>
                </Reveal>
              ))}
            </ul>
          </div>
        </div>

        <Reveal delay={200}>
          <p className="label-mono mt-6 text-stone-500">{comparison.footnote}</p>
        </Reveal>
      </div>
    </section>
  );
}
