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

function BreakdownPanel({ breakdown }: { breakdown: ParticipantBreakdownView }) {
  const groups = new Map<number, BreakdownItemView[]>();
  for (const item of breakdown.items) {
    const arr = groups.get(item.expenseId);
    if (arr) arr.push(item);
    else groups.set(item.expenseId, [item]);
  }
  const groupEntries = Array.from(groups.entries());

  return (
    <div className="mt-2 ml-[18px] border-l border-dashed border-foreground/10 pl-4 space-y-4 text-sm">
      {groupEntries.length > 0 && (
        <div className="space-y-3">
          <div className="label-mono text-stone-400">{copy.byReceipt}</div>
          {groupEntries.map(([eid, items]) => {
            const receipt = items[0]?.expenseDescription;
            return (
              <div key={eid}>
                <div className="flex items-baseline justify-between gap-2">
                  <span className="truncate text-xs font-semibold text-stone-600">
                    {receipt || copy.receiptFallback}
                  </span>
                  <span className="shrink-0 font-mono text-[10px] tracking-wide text-stone-400 uppercase">
                    {items[0] && splitModeLabel(items[0].splitMode, items[0].customWeights)}
                  </span>
                </div>
                <ul className="mt-1 space-y-1">
                  {items.map((item, i) => (
                    <li key={i} className="flex items-baseline justify-between gap-2 text-[13px]">
                      <span className="truncate italic text-stone-600">
                        {item.itemName ?? (receipt ? copy.yourShare : copy.wholeReceiptItem)}
                        <span className="not-italic">
                          {item.itemAmountCents > item.shareCents && (
                            <span className="ml-1.5 text-[10px] uppercase text-stone-400">
                              {copy.splitMarker}
                            </span>
                          )}
                        </span>
                      </span>
                      <span className="font-mono tabular-nums text-stone-500 shrink-0">
                        {formatCents(item.shareCents)}
                        {item.itemAmountCents > item.shareCents && (
                          <span className="ml-1 text-[11px] text-stone-400">
                            {fill(copy.ofAmount, { amount: formatCents(item.itemAmountCents) })}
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
      {(breakdown.taxShareCents > 0 ||
        breakdown.tipShareCents > 0 ||
        breakdown.otherExtrasShareCents > 0) && (
        <div className="label-mono text-stone-400">{copy.extrasHeading}</div>
      )}
      {breakdown.taxShareCents > 0 && (
        <div className="flex justify-between gap-2 text-[13px]">
          <span>{copy.tax}</span>
          <span className="font-mono tabular-nums text-stone-500 shrink-0">
            {formatCents(breakdown.taxShareCents)}
          </span>
        </div>
      )}
      {breakdown.tipShareCents > 0 && (
        <div className="flex justify-between gap-2 text-[13px]">
          <span>{copy.tip}</span>
          <span className="font-mono tabular-nums text-stone-500 shrink-0">
            {formatCents(breakdown.tipShareCents)}
          </span>
        </div>
      )}
      {breakdown.otherExtrasShareCents > 0 && (
        <div className="flex justify-between gap-2 text-[13px]">
          <span>{copy.other}</span>
          <span className="font-mono tabular-nums text-stone-500 shrink-0">
            {formatCents(breakdown.otherExtrasShareCents)}
          </span>
        </div>
      )}
      <div className="border-t border-dashed border-foreground/10 pt-2 flex justify-between gap-2">
        <span className="font-medium">{copy.totalConsumed}</span>
        <span className="font-mono tabular-nums font-semibold text-stone-700 shrink-0">
          {formatCents(breakdown.totalConsumedCents)}
        </span>
      </div>
      <div className="flex justify-between gap-2 text-[13px]">
        <span>{copy.paid}</span>
        <span className="font-mono tabular-nums text-stone-500 shrink-0">
          {formatCents(breakdown.totalPaidCents)}
        </span>
      </div>
      <div
        className={`border-t border-dashed border-foreground/10 pt-2 flex justify-between gap-2 ${
          breakdown.netCents > 0
            ? "text-accent-strong"
            : breakdown.netCents < 0
              ? "text-orange-600"
              : ""
        }`}
      >
        <span className="font-medium">
          {breakdown.netCents > 0
            ? copy.getsBack
            : breakdown.netCents < 0
              ? copy.owes
              : copy.settled}
        </span>
        <span className="font-mono tabular-nums font-semibold shrink-0">
          {formatCents(Math.abs(breakdown.netCents))}
        </span>
      </div>
    </div>
  );
}

/**
 * Renders the whole balance row (via `left`/`right`) plus, when open, the
 * itemized breakdown panel *below* the row so the amount/arrow never reflow.
 * Receives fully serializable data; all money math happens on the server.
 */
export function BalanceBreakdown({
  participantId,
  netCents,
  breakdown,
  left,
  right,
}: {
  participantId: number;
  netCents: number;
  breakdown: ParticipantBreakdownView;
  left: ReactNode;
  right: ReactNode;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        onClick={netCents !== 0 ? () => setOpen((v) => !v) : undefined}
        className="group/row flex w-full items-center justify-between text-left"
        aria-expanded={netCents !== 0 ? open : undefined}
        aria-controls={netCents !== 0 ? `breakdown-${participantId}` : undefined}
      >
        <span className="flex min-w-0 items-center gap-1">
          {left}
          {netCents !== 0 && (
            <span className="text-[10px] text-stone-300 opacity-0 transition group-hover/row:opacity-100">
              {open ? "▲" : "▼"}
            </span>
          )}
        </span>
        {right}
      </button>
      {open && (
        <div id={`breakdown-${participantId}`} className="mt-2">
          <BreakdownPanel breakdown={breakdown} />
        </div>
      )}
    </>
  );
}
