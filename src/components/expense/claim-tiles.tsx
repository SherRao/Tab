"use client";

import { Avatar } from "@/components/ui/avatar";
import { expense } from "@/content/en/expense";
import { formatCents } from "@/lib/format";
import { IDENTICON_PALETTE } from "@/lib/identicon";
import type { TabPerson } from "@/lib/tab-people";

const copy = expense.claim;

/** Who is claiming: one tile per person, with their share so far. */
export function ClaimTiles({
  people,
  claimerId,
  onPick,
  sharesCents,
  currency,
}: {
  people: TabPerson[];
  claimerId: number;
  onPick: (id: number) => void;
  sharesCents: Map<number, number> | undefined;
  currency: string;
}) {
  return (
    <div>
      <p className="text-sm text-stone-500">{copy.hint}</p>
      <div
        role="group"
        aria-label={copy.people}
        className="mt-2 grid grid-cols-[repeat(auto-fill,minmax(5.5rem,1fr))] gap-2"
      >
        {people.map((p) => {
          const on = p.id === claimerId;
          const tone = p.color == null ? undefined : IDENTICON_PALETTE[p.color];
          return (
            <button
              key={p.id}
              type="button"
              aria-pressed={on}
              onClick={() => onPick(p.id)}
              className={`flex min-w-0 flex-col items-center gap-1 rounded-lg border px-1.5 py-2.5 transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-accent ${
                on
                  ? "border-current ring-1 ring-current"
                  : "border-foreground/15 bg-paper hover:border-foreground/45"
              }`}
              style={on && tone ? { background: tone.bg, color: tone.text } : undefined}
            >
              <Avatar source={p.avatar} size="md" />
              <span className="max-w-full truncate text-sm font-medium">{p.name}</span>
              <span className={`font-mono text-xs tabular-nums ${on ? "" : "text-stone-500"}`}>
                {sharesCents
                  ? formatCents(sharesCents.get(p.id) ?? 0, currency)
                  : expense.summary.unknown}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
