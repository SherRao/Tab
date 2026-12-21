import { ComparisonScroller } from "@/components/marketing/comparison-scroller";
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

// On phones the capability column is pinned beside the scrolling columns, and
// is narrower so a column and a half still fits. From lg the table fits whole.
const ROW = "grid gap-4 grid-cols-[9rem_repeat(4,1fr)] lg:grid-cols-[1.7fr_repeat(4,1fr)]";
// The pinned cell reaches back over the scroll box's side padding and forward
// over the gap, so scrolled columns never show beside it.
const PINNED =
  "max-lg:sticky max-lg:-left-6 max-lg:z-10 max-lg:-ml-6 max-lg:-mr-4 max-lg:bg-background max-lg:pr-4 max-lg:pl-6";

export function Comparison() {
  return (
    <section id="compare" className="border-t border-foreground/10">
      <div className="mx-auto w-full max-w-6xl px-6 py-20">
        <Reveal>
          <p className="label-mono text-stone-500">{comparison.eyebrow}</p>
          <h2 className="display mt-4 max-w-2xl text-4xl sm:text-5xl">{comparison.heading}</h2>
          <p className="mt-5 max-w-xl leading-relaxed text-stone-600">{comparison.body}</p>
        </Reveal>

        <ComparisonScroller nextLabel={comparison.nextColumn}>
          {/* column heads */}
          <Reveal>
            <div className={`${ROW} items-end border-b border-foreground/15 pb-3`}>
              <span className={`label-mono text-stone-500 ${PINNED}`}>
                {comparison.capabilityHeading}
              </span>
              {comparison.columns.map((name, i) => (
                <span
                  key={name}
                  data-column
                  className={`label-mono snap-start text-center ${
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
                <div className={`${ROW} items-stretch`}>
                  <div className={`py-5 ${PINNED}`}>
                    <p className="font-medium">{row.label}</p>
                    {/* The pinned column is too narrow for notes; screen readers still get them. */}
                    <p className="mt-1 text-sm leading-relaxed text-stone-500 max-lg:sr-only">
                      {row.note}
                    </p>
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
        </ComparisonScroller>

        <Reveal delay={200}>
          <p className="label-mono mt-6 text-stone-500">{comparison.footnote}</p>
        </Reveal>
      </div>
    </section>
  );
}
