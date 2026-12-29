import Link from "next/link";
import { dashboardPath, type DashboardFilter, type DashboardView } from "@/lib/dashboard-filter";
import { ErrorNote } from "@/components/ui/error-note";
import { dashboard } from "@/content/en/dashboard";

const copy = dashboard.filter;

const CHOICES: { filter: DashboardFilter; label: string }[] = [
  { filter: { kind: "last", count: 5 }, label: copy.last5 },
  { filter: { kind: "last", count: 10 }, label: copy.last10 },
  { filter: { kind: "all" }, label: copy.all },
];

const ERROR_ID = "dashboard-range-error";

function DateField({
  name,
  label,
  day,
  describedBy,
}: {
  name: string;
  label: string;
  day: string | null;
  describedBy: string | undefined;
}) {
  return (
    <label className="block min-w-0">
      <span className="label-mono text-stone-500">{label}</span>
      <input
        type="date"
        name={name}
        defaultValue={day ?? ""}
        aria-describedby={describedBy}
        className="input-ink mt-1.5"
      />
    </label>
  );
}

/**
 * What the sections below cover: recent tabs as links, or a date range as a
 * plain GET form, so the address holds the choice and no JavaScript is needed.
 */
export function FilterControls({ filter, splitByTab }: DashboardView) {
  const { from, to } =
    filter.kind === "range" || filter.kind === "invalid" ? filter : { from: null, to: null };
  const errorId = filter.kind === "invalid" ? ERROR_ID : undefined;
  const current = dashboardPath({ filter, splitByTab });

  return (
    <div className="mt-10">
      <nav aria-label={copy.tabsLabel} className="flex flex-wrap gap-2">
        {CHOICES.map((choice) => {
          const href = dashboardPath({ filter: choice.filter, splitByTab });
          const selected = href === current;
          return (
            <Link
              key={href}
              href={href}
              scroll={false}
              prefetch={false}
              aria-current={selected ? "true" : undefined}
              className={`label-mono rounded-md border px-3 py-2 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                selected
                  ? "border-accent-strong bg-accent/10 font-semibold text-accent-strong"
                  : "border-foreground/20 hover:border-accent hover:text-accent-strong"
              }`}
            >
              {choice.label}
            </Link>
          );
        })}
      </nav>
      {/* The inputs hold their own text, so a new filter needs a new form to
          clear dates that were applied, or typed and never applied. */}
      <form key={dashboardPath({ filter, splitByTab: false })} action="/dashboard" className="mt-5">
        <fieldset>
          <legend className="label-mono text-stone-600">{copy.range.legend}</legend>
          <div className="mt-2 grid grid-cols-2 items-end gap-3 sm:grid-cols-[1fr_1fr_auto]">
            <DateField name="from" label={copy.range.from} day={from} describedBy={errorId} />
            <DateField name="to" label={copy.range.to} day={to} describedBy={errorId} />
            {splitByTab && <input type="hidden" name="split" value="tab" />}
            <button type="submit" className="btn-ghost col-span-2 sm:col-span-1">
              {copy.range.apply}
            </button>
          </div>
        </fieldset>
      </form>
      {filter.kind === "invalid" && (
        <div id={errorId} role="alert">
          <ErrorNote variant="form" className="mt-3">
            {copy.errors[filter.reason]}
          </ErrorNote>
        </div>
      )}
    </div>
  );
}
