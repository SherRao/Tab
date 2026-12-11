"use client";

import { useState, type ReactNode } from "react";
import { formatCents } from "@/lib/format";
import { fill } from "@/content/format";
import { event } from "@/content/en/event";
import { splitModeLabel } from "@/components/expense/split-mode-label";
import type { SplitMode } from "@/lib/ledger";

const copy = event.breakdown;

export interface BreakdownItemView {
  expenseId: number;
  expenseDescription: string | undefined;
  splitMode: SplitMode;
  customWeights: boolean;
  /** Line-item name, or null for a share of the whole receipt. */
  itemName: string | null;
  itemAmountCents: number;
  shareCents: number;
}

export interface ParticipantBreakdownView {
  items: BreakdownItemView[];
  taxShareCents: number;
  tipShareCents: number;
  otherExtrasShareCents: number;
  totalConsumedCents: number;
  totalPaidCents: number;
  netCents: number;
}

function AmountRow({
  label,
  cents,
  currency,
  strong = false,
}: {
  label: string;
  cents: number;
  currency: string;
  strong?: boolean;
}) {
  return (
    <div
      className={`flex justify-between gap-2 ${
        strong ? "font-medium text-stone-800" : "text-sm text-stone-600"
      }`}
    >
      <span>{label}</span>
      <span
        className={`shrink-0 font-mono tabular-nums ${strong ? "font-semibold" : "text-stone-700"}`}
      >
        {formatCents(cents, currency)}
      </span>
    </div>
  );
}

function BreakdownPanel({
  breakdown,
  currency,
}: {
  breakdown: ParticipantBreakdownView;
  currency: string;
}) {
  const groups = new Map<number, BreakdownItemView[]>();
  for (const item of breakdown.items) {
    const arr = groups.get(item.expenseId);
    if (arr) arr.push(item);
    else groups.set(item.expenseId, [item]);
  }
  const groupEntries = Array.from(groups.entries());
  const hasExtras =
    breakdown.taxShareCents > 0 ||
    breakdown.tipShareCents > 0 ||
    breakdown.otherExtrasShareCents > 0;

  return (
    <div className="space-y-4 text-sm">
      {groupEntries.length > 0 && (
        <div className="space-y-3">
          <div className="label-mono text-stone-500">{copy.byReceipt}</div>
          {groupEntries.map(([eid, items]) => {
            const receipt = items[0]?.expenseDescription;
            return (
              <div key={eid}>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-xs font-medium text-stone-800">
                    {receipt || copy.receiptFallback}
                  </span>
                  <span className="shrink-0 font-mono text-xs text-stone-500">
                    {items[0] && splitModeLabel(items[0].splitMode, items[0].customWeights)}
                  </span>
                </div>
                <ul className="mt-1 space-y-1">
                  {items.map((item, i) => (
                    <li key={i} className="flex items-baseline justify-between gap-2 text-sm">
                      <span className="truncate text-stone-700">
                        {item.itemName ?? (receipt ? copy.itemShare : copy.wholeReceiptItem)}
                        {item.itemAmountCents > item.shareCents && (
                          <span className="ml-1.5 text-xs text-stone-500">{copy.splitMarker}</span>
                        )}
                      </span>
                      <span className="shrink-0 font-mono tabular-nums text-stone-700">
                        {formatCents(item.shareCents, currency)}
                        {item.itemAmountCents > item.shareCents && (
                          <span className="ml-1 text-xs text-stone-500">
                            {fill(copy.ofAmount, {
                              amount: formatCents(item.itemAmountCents, currency),
                            })}
                          </span>
                        )}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      )}

      {hasExtras && (
        <div className="space-y-1">
          <div className="label-mono text-stone-500">{copy.extrasHeading}</div>
          {breakdown.taxShareCents > 0 && (
            <AmountRow label={copy.tax} currency={currency} cents={breakdown.taxShareCents} />
          )}
          {breakdown.tipShareCents > 0 && (
            <AmountRow label={copy.tip} currency={currency} cents={breakdown.tipShareCents} />
          )}
          {breakdown.otherExtrasShareCents > 0 && (
            <AmountRow
              label={copy.other}
              currency={currency}
              cents={breakdown.otherExtrasShareCents}
            />
          )}
        </div>
      )}

      <div className="space-y-1 border-t border-dashed border-foreground/15 pt-3">
        <AmountRow
          label={copy.totalConsumed}
          currency={currency}
          cents={breakdown.totalConsumedCents}
          strong
        />
        <AmountRow label={copy.paid} currency={currency} cents={breakdown.totalPaidCents} />
        <div
          className={`mt-1 flex justify-between gap-2 border-t border-dashed border-foreground/15 pt-2 ${
            breakdown.netCents > 0
              ? "text-accent-strong"
              : breakdown.netCents < 0
                ? "text-debit"
                : "text-stone-700"
          }`}
        >
          <span className="font-medium">
            {breakdown.netCents > 0
              ? copy.getsBack
              : breakdown.netCents < 0
                ? copy.owes
                : copy.settled}
          </span>
          <span className="shrink-0 font-mono font-semibold tabular-nums">
            {formatCents(Math.abs(breakdown.netCents), currency)}
          </span>
        </div>
      </div>
    </div>
  );
}

/** Full-bleed balance row: -mx-2 + px-2 lets the hover tint extend past the text. */
const ROW = "-mx-2 block w-[calc(100%+1rem)] rounded-md px-2 py-2.5 text-left";

function Chevron({ open }: { open: boolean }) {
  return (
    <span
      aria-hidden="true"
      className={`flex size-6 shrink-0 items-center justify-center rounded-full border border-foreground/15 text-stone-500 transition group-hover/row:border-accent/50 group-hover/row:text-accent-strong ${
        open ? "rotate-180 border-accent/50 text-accent-strong" : ""
      }`}
    >
      <svg
        viewBox="0 0 12 12"
        className="size-3"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        <path d="M2.5 4.5 6 8l3.5-3.5" />
      </svg>
    </span>
  );
}

/**
 * Renders the whole balance row (via `left`/`right`, with an optional `bar`
 * under it) plus, when open, the itemized breakdown panel *below* the row so
 * the amount/arrow never reflow. Receives fully serializable data; all money
 * math happens on the server.
 */
export function BalanceBreakdown({
  participantId,
  netCents,
  currency,
  breakdown,
  left,
  right,
  bar,
}: {
  participantId: number;
  netCents: number;
  currency: string;
  breakdown: ParticipantBreakdownView;
  left: ReactNode;
  right: ReactNode;
  /** Drawn under the row, between the name column and the amount's end. */
  bar?: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const expandable = netCents !== 0;

  const rowContent = (
    <>
      <span className="flex items-center justify-between gap-3">
        <span className="flex min-w-0 items-center gap-3">{left}</span>
        <span className="flex shrink-0 items-center gap-3">
          {right}
          {/* A settled row keeps the chevron's width so amounts line up. */}
          {expandable ? <Chevron open={open} /> : <span aria-hidden="true" className="size-6" />}
        </span>
      </span>
      {bar && <span className="mt-2 block px-9">{bar}</span>}
    </>
  );

  return (
    <>
      {expandable ? (
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className={`group/row ${ROW} cursor-pointer transition-colors hover:bg-foreground/[0.045] ${
            open ? "bg-foreground/[0.045]" : ""
          }`}
          aria-expanded={open}
          aria-controls={`breakdown-${participantId}`}
        >
          {rowContent}
        </button>
      ) : (
        <div className={ROW}>{rowContent}</div>
      )}
      {open && (
        <div
          id={`breakdown-${participantId}`}
          className="mt-1 mb-2 ml-9 rounded-md border border-dashed border-foreground/20 bg-background/70 px-4 py-3"
        >
          <BreakdownPanel breakdown={breakdown} currency={currency} />
        </div>
      )}
    </>
  );
}
